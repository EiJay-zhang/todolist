FROM python:3.12-slim-bookworm

WORKDIR /app
ENV PYTHONUNBUFFERED=1
ENV LANG=zh_CN.UTF-8
ENV MIGRATIONS_DIR=/app/migrations

RUN apt-get update \
  && apt-get install -y --no-install-recommends locales tzdata \
  && sed -i 's/# zh_CN.UTF-8 UTF-8/zh_CN.UTF-8 UTF-8/' /etc/locale.gen \
  && locale-gen \
  && rm -rf /var/lib/apt/lists/*

COPY api/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -i https://mirrors.aliyun.com/pypi/simple/ -r requirements.txt

COPY api/app ./app
COPY prisma/migrations ./migrations

RUN useradd --system --uid 1001 --create-home api \
  && chown -R api:api /app
USER api

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
