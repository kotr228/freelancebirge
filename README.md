# Freelance Birge

Біржа фриланс-задач: замовник публікує задачу з бюджетом і дедлайном, фрілансер бере її в роботу, здає на перевірку, сторони спілкуються в чаті в реальному часі.

Бекенд — **мікросервіси на Python/FastAPI** за API-шлюзом, клієнт — **мобільний застосунок на React Native (Expo)**, який також працює в браузері.

## Можливості

- Реєстрація та вхід (JWT), профіль з аватаром і описом
- Біржа відкритих задач з пошуком
- Повний життєвий цикл задачі: `відкрита → в роботі → на перевірці → виконана`, повернення на доопрацювання, скасування
- Чат між замовником і виконавцем по задачі: історія в MongoDB, нові повідомлення через WebSocket
- Сповіщення про події задач і нові повідомлення (історія в застосунку, email через SMTP, push — заглушка)
- Завантаження файлів у S3-сумісне сховище (MinIO)

## Архітектура

```mermaid
flowchart LR
    app["📱 Expo / React Native<br/>(Android, iOS, Web)"] -->|REST + WebSocket| gw

    subgraph docker [Docker Compose]
        gw["API Gateway<br/>FastAPI · JWT"]
        gw --> users["user_service"] --> udb[(PostgreSQL)]
        gw --> tasks["task_manager_service"] --> tdb[(PostgreSQL)]
        gw --> chat["chat_service"] --> mongo[(MongoDB)]
        gw --> storage["storage_service"] --> sdb[(PostgreSQL)]
        storage --> minio[(MinIO / S3)]
        gw --> notify["notification_service"] --> ndb[(PostgreSQL)]
        tasks -. події .-> notify
        chat -. події .-> notify
    end
```

| Сервіс | Відповідальність | Сховище |
|---|---|---|
| `backend_parser` (gateway) | Єдина точка входу: перевіряє JWT, передає сервісам `X-User-ID`, проксіює WebSocket, агрегує задачу з профілями учасників | — |
| `user_service` | Реєстрація, вхід, видача JWT, профілі | PostgreSQL |
| `task_manager_service` | Задачі та переходи між статусами з перевіркою прав | PostgreSQL |
| `chat_service` | Кімнати, історія, розсилка через WebSocket (Observer) | MongoDB |
| `storage_service` | Завантаження файлів, метадані | MinIO + PostgreSQL |
| `notification_service` | Історія сповіщень, налаштування каналів, email/push у фоні | PostgreSQL |

**Безпека.** Назовні відкриті лише шлюз і MinIO. Шлюз вирізає `X-User-ID` із вхідних запитів і ставить його сам після перевірки токена, тому сервіси довіряють тільки йому. Права на дії (взяти/здати/прийняти задачу, читати чат) перевіряють самі сервіси.

## Стек

**Бекенд:** Python 3.11, FastAPI, SQLAlchemy 2 (async) + asyncpg, Motor (MongoDB), PyJWT, bcrypt, httpx, websockets, MinIO SDK, Docker Compose
**Клієнт:** Expo SDK 54, React Native 0.81, React 19, TypeScript, Expo Router, axios, expo-secure-store, expo-image-picker

## Запуск

Потрібні Docker і Node.js 20+.

```bash
# 1. Секрети
cp .env.example .env        # і замініть значення change-me

# 2. Бекенд (перший запуск збирає образи кілька хвилин)
docker compose up -d --build

# 3. Демо-дані: 3 користувачі, задачі в усіх статусах, чат
python scripts/seed.py

# 4. Клієнт
cd mobile_app
npm install
npm run web                 # у браузері, або: npm run android
```

Демо-акаунти (пароль `demo12345`): `olena_shop` — замовниця, `max_dev` — фрілансер, `iryna_design`. На екрані входу є кнопки для швидкого заповнення.

Адреса API за замовчуванням — `http://localhost:8080` (для Android-емулятора — `http://10.0.2.2:8080`). Для телефона в тій самій Wi-Fi мережі:

```bash
EXPO_PUBLIC_API_URL=http://<IP комп'ютера>:8080 npx expo start
```

Документація API шлюзу (Swagger): http://localhost:8080/docs · консоль MinIO: http://localhost:9001

> Таблиці створюються автоматично при старті сервісів. Після зміни моделей перезапустіть з чистими томами: `docker compose down -v && docker compose up -d`.
> Офіційний образ `minio/minio` більше не публікується на Docker Hub, тому використовується `bitnamilegacy/minio`.

## API (основне)

Усі шляхи — від `http://localhost:8080/api/v1`, усе крім `/auth/*` вимагає `Authorization: Bearer <token>`.

| Метод | Шлях | Опис |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | Реєстрація, отримання JWT |
| GET/PATCH | `/users/me` | Мій профіль |
| GET | `/users?ids=a,b` | Публічні профілі (пакетом) |
| GET | `/tasks/feed?q=` | Відкриті задачі інших замовників |
| GET | `/tasks/my?role=employer\|freelancer` | Мої задачі |
| POST | `/tasks` | Створити задачу |
| GET | `/tasks/{id}` | Задача з профілями учасників (агрегація у шлюзі) |
| POST | `/tasks/{id}/take\|submit\|approve\|reject\|cancel` | Переходи між статусами |
| GET/POST | `/chat/rooms` | Мої чати / відкрити чат по задачі |
| GET/POST | `/chat/rooms/{id}/messages` | Історія / надіслати |
| WS | `/chat/ws/{room_id}?token=` | Нові повідомлення в реальному часі |
| POST | `/storage` | Завантажити файл (multipart) |
| GET | `/notify/my` | Мої сповіщення |

## Структура

```
backend_parser/          API-шлюз
user_service/            користувачі та JWT
task_manager_service/    задачі
chat_service/            чати + WebSocket
storage_service/         файли
notification_service/    сповіщення
mobile_app/              Expo-застосунок
  app/                   екрани (Expo Router): вхід, біржа, мої задачі, чати, профіль
  components/            UI-компоненти
  lib/                   API-клієнт, авторизація, форматування
scripts/seed.py          демо-дані
```
