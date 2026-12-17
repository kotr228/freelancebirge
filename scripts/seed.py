"""Наповнює біржу демо-даними через API шлюзу.

Запуск (коли `docker compose up` вже працює):
    python scripts/seed.py
Повторний запуск безпечний: існуючі користувачі не дублюються, задачі не створюються вдруге.
Лише стандартна бібліотека Python — нічого встановлювати не треба.
"""

import json
import os
import sys
import urllib.error
import urllib.request

API = os.getenv("API_URL", "http://localhost:8080/api/v1")
PASSWORD = "demo12345"

USERS = [
    ("olena_shop", "olena@example.com", "Власниця кав’ярні у Львові. Шукаю дизайнерів і розробників під невеликі задачі."),
    ("max_dev", "max@example.com", "Full-stack розробник: React, FastAPI, PostgreSQL. Беру лендинги, боти та інтеграції."),
    ("iryna_design", "iryna@example.com", "Продуктова дизайнерка. Figma, айдентика, UI для мобільних застосунків."),
]

TASKS = {
    "olena_shop": [
        ("Зверстати лендинг для кав’ярні", "Одна сторінка: меню, адреса з картою, форма бронювання столика. Макет у Figma вже є.", 4500, 7),
        ("Telegram-бот для попередніх замовлень", "Клієнт обирає напій, час і отримує номер замовлення. Адмінка — простий список у Google Sheets.", 6000, 14),
        ("Налаштувати Google Business профіль", "Заповнити картку, додати фото та меню, відповісти на перші відгуки.", 800, 3),
        ("Пости для Instagram на тиждень", "7 постів зі сторіз: тексти й прості макети у фірмових кольорах.", 1500, 5),
    ],
    "iryna_design": [
        ("Адаптивна верстка портфоліо", "Перенести портфоліо з Figma на HTML/CSS, без CMS. 4 сторінки.", 3000, 10),
        ("Інтеграція форми з Notion", "Заявки з сайту мають потрапляти в базу Notion через API.", 2000, None),
    ],
}


def call(method, path, token=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(f"{API}{path}", data=data, method=method)
    request.add_header("Content-Type", "application/json")
    if token:
        request.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            raw = response.read()
            return response.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"null")


def login_or_register(username, email, bio):
    status, _ = call("POST", "/auth/register", body={"username": username, "email": email, "password": PASSWORD})
    if status not in (201, 409):
        sys.exit(f"Не вдалося зареєструвати {username}: HTTP {status}")
    status, body = call("POST", "/auth/login", body={"username": username, "password": PASSWORD})
    if status != 200:
        sys.exit(f"Не вдалося увійти як {username}: HTTP {status}")
    token = body["access_token"]
    call("PATCH", "/users/me", token, {"bio": bio})
    _, me = call("GET", "/users/me", token)
    return token, me["id"]


def main():
    # Консоль Windows за замовчуванням не в UTF-8 — інакше замість кирилиці «кракозябри»
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    try:
        urllib.request.urlopen(API.rsplit("/api", 1)[0] + "/health", timeout=5)
    except OSError:
        sys.exit("Шлюз недоступний. Спочатку запустіть: docker compose up -d")

    people = {u: login_or_register(u, e, b) for u, e, b in USERS}
    olena, max_dev = people["olena_shop"], people["max_dev"]

    _, existing = call("GET", "/tasks/my?role=employer", olena[0])
    if existing:
        print("Демо-задачі вже є — пропускаю створення.")
        return

    from datetime import datetime, timedelta, timezone

    created = {}
    for owner, tasks in TASKS.items():
        token = people[owner][0]
        for title, description, price, days in tasks:
            deadline = (datetime.now(timezone.utc) + timedelta(days=days)).isoformat() if days else None
            status, task = call("POST", "/tasks", token, {
                "title": title, "description": description, "price": price, "deadline": deadline,
            })
            if status != 201:
                sys.exit(f"Не вдалося створити задачу «{title}»: HTTP {status} {task}")
            created[title] = task["id"]

    # Показуємо всі стани життєвого циклу задачі
    landing = created["Зверстати лендинг для кав’ярні"]
    bot = created["Telegram-бот для попередніх замовлень"]
    google = created["Налаштувати Google Business профіль"]
    call("POST", f"/tasks/{landing}/take", max_dev[0])                       # в роботі
    call("POST", f"/tasks/{bot}/take", max_dev[0])
    call("POST", f"/tasks/{bot}/submit", max_dev[0])                         # на перевірці
    call("POST", f"/tasks/{google}/take", max_dev[0])
    call("POST", f"/tasks/{google}/submit", max_dev[0])
    call("POST", f"/tasks/{google}/approve", olena[0])                       # виконана

    _, room = call("POST", "/chat/rooms", max_dev[0], {
        "peer_id": olena[1], "task_id": landing, "title": "Зверстати лендинг для кав’ярні",
    })
    dialog = [
        (max_dev, "Добрий день! Взяв лендинг у роботу. Скиньте, будь ласка, посилання на макет у Figma."),
        (olena, "Вітаю! Ось воно, доступ на перегляд уже відкрила. Форма бронювання — найважливіше."),
        (max_dev, "Зрозумів. Першу версію покажу за 3 дні, форму підключу до вашої пошти."),
    ]
    for (token, _), text in dialog:
        call("POST", f"/chat/rooms/{room['id']}/messages", token, {"text": text})

    print("Готово! Демо-акаунти (пароль для всіх: demo12345):")
    for username, *_ in USERS:
        print(f"  • {username}")


if __name__ == "__main__":
    main()
