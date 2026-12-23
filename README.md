# ToDoList

[English](README.en.md)

自托管的个人记事本，用来记待办、备忘录、随记、账号密码、日记、攻略和日子。界面是 **Next.js**（App Router）+ **TypeScript** + **Tailwind**。接口是 **FastAPI**。数据在 **Postgres**。用 **Docker Compose** 部署。

浏览器只访问 Next.js。`/api` 会转发到 FastAPI。用邮箱和密码登录，每个账号只看到自己的数据。

## 功能

| 页面 | 路径 | 记下什么 |
| --- | --- | --- |
| 待办 | `/` | 待办列表，也可以在这一页看月历和计时。待办可以写日期、时间、紧急程度，也可以每天、每周或每月重复。列表带上今天的纪念日、日记和收支。`/calendar`、`/timer` 会转到这里 |
| 备忘录 | `/memo` | 备忘录是标题和正文。同一页还可以写攻略，包含地点、日期和动线。`/guides` 会转到攻略 |
| 随记 | `/notes` | 随手写下的内容，也可以上传图片。标题可以空着，按写下的时间排。正文里的网址可以点开 |
| 账号密码 | `/vault` | 多个网站或应用的账号和密码。密码加密保存，默认不显示明文 |
| 日记 | `/diary` | 选一个心情，再写正文。同一天可以写多篇。`/mood` 会转到这里 |
| 记账 | `/ledger` | 收入和支出，按月份看结余和分类预算，并用 CSV 导入导出 |
| 日子 | `/days` | 纪念日、倒计时和跨度，用 `?section=` 切换。`/anniversary`、`/countdown`、`/span` 会转到这里 |

顶栏可以搜索待办、备忘录、随记、日记、攻略、账号密码、记账和日子。账号页可以导出全部内容，也可以把这份 JSON 导回来；导出文件里包含记下的账号密码，不含登录密码。忘记登录密码时，用恢复码重设。邮箱、密码和主题颜色记在账号上。目录和接口见 [docs/目录结构.md](docs/目录结构.md)。每次发版记在 [docs/更新日志.md](docs/更新日志.md)。

微信小程序在 `miniprogram/`。个人主体的申请、备案和提审见 [docs/小程序.md](docs/小程序.md)。小程序不做账号密码，其余记录与网站共用同一账号。

桌面端在 `src-tauri/`。它打开同一套页面，填写网站地址后用原来的账号登录。安装和登录见 [docs/桌面端.md](docs/桌面端.md)，打包见 [docs/桌面端打包.md](docs/桌面端打包.md)。

## 环境要求

- Node.js 22+ 和 npm
- Python 3.9+（本地开发接口时用）
- Docker 和 Docker Compose（容器运行或部署）
- Postgres（Compose 会带上，也可以用自己的实例）
- 打包桌面端时还需要 Rust，以及当前系统的 Tauri 依赖

## 环境变量

```bash
cp .env.example .env
openssl rand -base64 32
```

把生成的字符串填进 `AUTH_SECRET`（至少 32 个字符）。`.env` 里的 `DATABASE_URL` 给宿主机上的 FastAPI 用。Compose 里的 `api` 服务连的是 `db` 容器。

## 本地开发

本机怎么准备配置、用 Docker 整套跑起来、开发运行网站和接口、桌面端和小程序，见 [docs/运行.md](docs/运行.md)。先确认整套服务时：

```bash
cp .env.example .env
openssl rand -base64 32
```

把生成的字符串填进 `.env` 的 `AUTH_SECRET`，然后：

```bash
docker compose up --build -d
```

打开 [http://localhost:3000](http://localhost:3000)。改页面或接口时，按运行文档启动 `npm run dev:api` 和 `npm run dev`。

## Docker Compose

服务器部署在 [docs/部署.md](docs/部署.md)，自动部署的搭建在 [docs/自动部署.md](docs/自动部署.md)，跑起来之后的常用命令在 [docs/服务器操作.md](docs/服务器操作.md)。配置好 `.env` 后：

```bash
docker compose up --build -d
```

Compose 会启动 `db`、`api`（FastAPI）和 `web`（Next.js）。只有 web 的端口会映射出来。

## 脚本

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | Next.js 开发服务器 |
| `npm run dev:api` | FastAPI，端口 8000 |
| `npm run build` | 生产构建（Docker 用的 standalone 输出） |
| `npm start` | 在本地跑生产构建 |
| `npm run lint` | ESLint |
| `npm run tauri:dev` | 桌面端开发窗口 |
| `npm run tauri:build` | 打包当前系统的桌面端 |
