# ToDoList

[中文](README.md)

Personal self-hosted notebook for todos, memos, casual notes, saved logins, a diary, trip notes, and dates. The UI is **Next.js** (App Router) + **TypeScript** + **Tailwind**. The API is **FastAPI**. Data is in **Postgres**. Deploy with **Docker Compose**.

The browser only talks to Next.js. `/api` is proxied to FastAPI. Sign in with email and password. Each account keeps its own data.

## Features

| Page | Path | What it keeps |
| --- | --- | --- |
| Todos | `/` | The list, plus a month calendar and a timer on the same page. Todos have a due date, time, urgency, and an optional daily, weekly, or monthly repeat. The list also shows today's anniversaries, diary, and spending. `/calendar` and `/timer` redirect here |
| Memos | `/memo` | Notes with a title and body, and trip notes with places, dates, and stops. `/guides` redirects to the trip notes |
| Notes | `/notes` | Casual notes. Pictures can be uploaded. The title is optional, and newer ones come first. Links in the body can be opened |
| Vault | `/vault` | Logins for sites and apps. Passwords are encrypted and hidden until revealed |
| Diary | `/diary` | Entries with a mood and body. Several can share a day. `/mood` redirects here |
| Ledger | `/ledger` | Income and expenses, a monthly balance, category budgets, and CSV import and export |
| Days | `/days` | Anniversaries, one-day countdowns, and date spans. Switch with `?section=`. `/anniversary`, `/countdown`, and `/span` redirect here |

The header searches todos, memos, casual notes, diary entries, guides, saved login names or accounts, the ledger, and days. The account page can export everything and import that JSON back. The file includes saved logins and leaves out the login password. A recovery code resets a forgotten login password. Email, password, and theme color are stored on the account. Directory layout and API routes are in [docs/目录结构.md](docs/目录结构.md). Each deploy is recorded in [docs/更新日志.md](docs/更新日志.md). Both are in Chinese.

The desktop app lives in `src-tauri/`. It opens the same pages, then talks to the website URL you enter. Setup is in [docs/桌面端.md](docs/桌面端.md), and packaging is in [docs/桌面端打包.md](docs/桌面端打包.md). Both are in Chinese.

## Requirements

- Node.js 22+ and npm
- Python 3.9+ (for local API development)
- Docker + Docker Compose (for containerized run / deploy)
- Postgres (provided by Compose, or your own instance)
- Rust and the current platform's Tauri dependencies, when packaging the desktop app

## Environment

```bash
cp .env.example .env
openssl rand -base64 32
```

Put the generated string in `AUTH_SECRET` (at least 32 characters). `DATABASE_URL` in `.env` is for running FastAPI on the host. Inside Compose, the `api` service connects to the `db` container.

## Local development

How to prepare `.env`, run the stack with Docker, and start the website, API, desktop app, and miniprogram is in [docs/运行.md](docs/运行.md), in Chinese. To bring the stack up first:

```bash
cp .env.example .env
docker compose up --build -d
```

Open [http://localhost:3000](http://localhost:3000). When changing pages or the API, follow that guide and run `npm run dev:api` and `npm run dev`.

## Docker Compose

Server setup is in [docs/部署.md](docs/部署.md). Automatic deploys are in [docs/自动部署.md](docs/自动部署.md). Day-to-day server commands are in [docs/服务器操作.md](docs/服务器操作.md). These guides are in Chinese. After `.env` is ready:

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
| `npm run tauri:dev` | Desktop development window |
| `npm run tauri:build` | Package the desktop app for this computer |
