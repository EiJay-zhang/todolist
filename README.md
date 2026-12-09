# ToDoList

Personal self-hosted todo list. Stack: **Next.js** (App Router) + **TypeScript** + **Tailwind**, **Postgres**, deploy via **Docker Compose** on a Linux server.

This repo currently ships the **v1 scaffold** (app boots + Compose). Auth.js login and todo CRUD come next.

## Requirements

- Node.js 22+ and npm
- Docker + Docker Compose (for containerized run / deploy)
- Postgres (provided by Compose, or your own instance)

## Environment

Copy the example env file and edit secrets before production use:

```bash
cp .env.example .env
```

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string for Prisma / the app |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | Credentials for the Compose `db` service |
| `WEB_PORT` | Host port mapped to the Next.js container (default `3000`) |
| `AUTH_SECRET` / `NEXTAUTH_SECRET` | Auth.js secret placeholders (unused until auth task) |
| `AUTH_URL` / `NEXTAUTH_URL` | Public app URL placeholders |

For local `npm run dev`, point `DATABASE_URL` at `localhost`. Inside Compose, the `web` service uses hostname `db`.

## Local development

```bash
cp .env.example .env
npm install
npx prisma generate
# optional: start only Postgres
docker compose up -d db
npx prisma migrate dev   # after you add migrations in a later task
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The home page shows app status and a best-effort database connectivity check.

## Docker Compose

部署步骤在 [docs/部署.md](docs/部署.md)。配置好 `.env` 后：

```bash
docker compose up --build -d
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Next.js dev server |
| `npm run build` | Production build (standalone output for Docker) |
| `npm start` | Run production build locally |
| `npm run lint` | ESLint |
| `npx prisma generate` | Generate Prisma Client |

## Out of scope (next tasks)

- Auth.js credentials login UI / sessions
- Todo list / add / edit / complete / delete UI
- First-user bootstrap for self-hosting
