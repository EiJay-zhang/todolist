class ApiError(Exception):
    def __init__(self, message: str, status: int) -> None:
        super().__init__(message)
        self.message = message
        self.status = status


DB_DOWN = "暂时连不上数据库。先启动 Postgres，并确认 DATABASE_URL。"
