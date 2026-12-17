from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    USER_SERVICE_URL: str = "http://user_service:8000"
    STORAGE_SERVICE_URL: str = "http://storage_service:8000"
    CHAT_SERVICE_URL: str = "http://chat_service:8000"
    TASK_SERVICE_URL: str = "http://task_manager_service:8000"
    NOTIFY_SERVICE_URL: str = "http://notification_service:8000"

    # Секрет спільний з user_service, береться тільки з оточення (.env)
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"


settings = Settings()
