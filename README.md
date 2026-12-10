# ToDoList

Personal self-hosted todo list. The UI is **Next.js** (App Router) + **TypeScript** + **Tailwind**. The API is **FastAPI**. Data is in **Postgres**. Deploy with **Docker Compose**.

The browser only talks to Next.js. `/api` is proxied to FastAPI.

## Requirements

- Node.js 22+ and npm
- Python 3.9+ (for local API development)
- Docker + Docker Compose (for containerized run / deploy)
- Postgres (provided by Compose, or your own instance)

## Environment

```bash
cp .env.example .env
openssl rand -base64 32
```

Put the generated string in `AUTH_SECRET` (at least 32 characters). `DATABASE_URL` in `.env` is for running FastAPI on the host. Inside Compose, the `api` service connects to the `db` container.

## Local development

```bash
cp .env.example .env
npm install
python3 -m venv api/.venv
api/.venv/bin/pip install -r api/requirements.txt
docker compose up -d db
npm run dev:api
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). `npm run dev:api` listens on port 8000. Next.js proxies `/api` to it.

## Docker Compose

服务器部署在 [docs/部署.md](docs/部署.md)，自动部署的搭建在 [docs/自动部署.md](docs/自动部署.md)。配置好 `.env` 后：

```bash
docker compose up --build -d
```

Compose starts `db`, `api` (FastAPI), and `web` (Next.js). Only the web port is published.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Next.js dev server |
| `npm run dev:api` | FastAPI on port 8000 |
| `npm run build` | Production build (standalone output for Docker) |
| `npm start` | Run production build locally |
| `npm run lint` | ESLint |
