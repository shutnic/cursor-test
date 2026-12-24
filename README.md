# Учебный трекер задач

MVP: создание задачи, список и отметка выполнения. API и UI работают с хранилищем в памяти или в PostgreSQL без изменения контракта.

## Запуск

Требования: Node.js 26+, npm. Для PostgreSQL и Docker-деплоя нужен Docker Compose. Команды ниже запускаются из корня репозитория.

Скопируйте пример окружения:

```bash
cp .env.example .env
```

Чужие контейнеры PostgreSQL на портах `8701` и `8901` не используются. База этого проекта слушает `localhost:5433`.

### Режим в памяти

По умолчанию backend стартует с `STORAGE=memory`, если `.env` не задаёт другое значение.

```bash
cd backend
npm install
npm run dev
```

Сервер: [http://localhost:3001](http://localhost:3001)

Во втором терминале:

```bash
cd frontend
npm install
npm run dev
```

Интерфейс: [http://localhost:5173](http://localhost:5173)

### Режим PostgreSQL

```bash
docker compose up -d db
```

В `.env` укажите:

```bash
STORAGE=postgres
DATABASE_URL=postgresql://tracker:tracker@localhost:5433/tracker
```

Затем снова:

```bash
cd backend
npm run dev
```

и frontend, как выше.

### Docker Compose

Полный стек `db` + `api` + `web`:

```bash
docker compose up --build
```

Интерфейс: [http://localhost:8080](http://localhost:8080)

Остановка только этого проекта:

```bash
docker compose down
```

### Тесты и сборка

```bash
cd backend
npm run typecheck
npm test
DATABASE_URL=postgresql://tracker:tracker@localhost:5433/tracker npm test
npm run build
npm start

cd ../frontend
npm run typecheck
npm run build
npm run preview
```

### Проверка

```bash
curl http://localhost:3001/api/health
curl http://localhost:3001/api/tasks
curl http://localhost:8080/api/health
```

### MCP

Для read-only проверки БД скопируйте [`.cursor/mcp.json.example`](.cursor/mcp.json.example) в `.cursor/mcp.json` и подставьте локальный пароль роли `tracker_ro`. Файл `.cursor/mcp.json` в git не попадает. Конфиг указывает только на `localhost:5433`.

Перед проверкой поднимите базу:

```bash
docker compose up -d db
```

В Cursor CLI сервер нужно одобрить один раз:

```bash
agent mcp enable dbhub
agent mcp list
agent mcp list-tools dbhub
```

Ожидаемые инструменты: `execute_sql` и `search_objects`. `INSERT`/`UPDATE`/`DELETE` должны отклоняться.

## Деплой на Vercel

Инструкция сверена с официальной документацией Vercel. Публикация, вход в аккаунт и создание платных ресурсов выполняются только после явного согласования.

Репозиторий подготовлен к одному Vercel-проекту с Services: Vite отдаёт UI, Express работает как одна Function, запросы `/api/` идут в backend. Публичный деплой, вход в аккаунт и создание Neon ещё не выполнялись. Docker Compose и локальный Postgres на `5433` на Vercel не используются.

Официальные источники:
- [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)
- [Express on Vercel](https://vercel.com/docs/frameworks/backend/express)
- [Vercel Services](https://vercel.com/docs/services) и [routing](https://vercel.com/docs/services/routing)
- [Environment variables](https://vercel.com/docs/environment-variables)
- [Marketplace Storage / Neon](https://vercel.com/docs/marketplace-storage), [Postgres on Vercel](https://vercel.com/docs/postgres)
- [Instant Rollback](https://vercel.com/docs/instant-rollback)
- [CLI login](https://vercel.com/docs/cli/login), [CLI deploy](https://vercel.com/docs/cli/deploy)
- [Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
- [Hobby plan](https://vercel.com/docs/plans/hobby)

### Конфигурация в репозитории

1. Корневой [`vercel.json`](vercel.json) описывает сервисы `frontend` и `backend`. Правило `/api/` стоит раньше catch-all. Префикс `/api` сохраняется, маршруты API: `/api/health`, `/api/tasks`. Интерфейс открывается с `/`.

2. Точка входа API: [`backend/src/index.ts`](backend/src/index.ts) импортирует `express` и экспортирует приложение. Фабрика маршрутов лежит в [`backend/src/create-app.ts`](backend/src/create-app.ts): Vercel иначе принимает `src/app.ts` за точку входа. `app.listen()` вызывается только вне Vercel, поэтому локальный `npm run dev`, `npm start` и Docker Compose продолжают слушать порт.

3. На Vercel API использует PostgreSQL. Если `STORAGE` не задан, на Vercel берётся `postgres`. `STORAGE=memory` на Vercel отклоняется: память Function не общая и пропадает при масштабировании.

4. Node.js: локально `v26.13.0`. В `package.json` обоих сервисов задано `"engines": { "node": "26.x" }`.

5. Миграция схемы выполняется через `DATABASE_URL_UNPOOLED`, если переменная есть, иначе через `DATABASE_URL`. Запросы приложения идут в `DATABASE_URL`. На Vercel пул `pg` ограничен одним соединением.

### Локальная проверка и сборка

Из корня репозитория:

```bash
# API
cd backend
npm install
npm run typecheck
npm test
DATABASE_URL=postgresql://tracker:tracker@localhost:5433/tracker npm test
npm run build

# UI
cd ../frontend
npm install
npm run typecheck
npm run build
```

Сборка UI: `tsc -b && vite build`, каталог результата `frontend/dist`.
Сборка API: `tsc -p tsconfig.json`. На Vercel Express отдельный output directory не требует.

Локальная проверка сервисов без логина:

```bash
npx vercel@latest dev --local
```

`vercel dev --local` читает `.env` в корне, если файл есть. Для Postgres сначала поднимите `docker compose up -d db`.

### Переменные окружения сервера

Задаются в Vercel: Project → Settings → Environment Variables. Для Production и Preview нужны оба набора, затем новый деплой: уже созданные деплои старые значения не подхватывают.

| Переменная | Значение | Зачем |
|---|---|---|
| `STORAGE` | `postgres` | API читает её в [`backend/src/storage.ts`](backend/src/storage.ts); на Vercel это значение по умолчанию |
| `DATABASE_URL` | pooled-строка Neon | запросы приложения |
| `DATABASE_URL_UNPOOLED` | прямая строка Neon | `CREATE TABLE IF NOT EXISTS` при старте |

`DATABASE_URL` и `DATABASE_URL_UNPOOLED` появляются после подключения Marketplace-базы. Не задавайте секреты с префиксом `VITE_`: Vite вшивает такие значения в браузерный бандл.

`PORT` на Vercel не нужен: Function принимает HTTP сама. `MCP_DATABASE_URL` нужен только для локальной проверки через MCP.

Проверка без печати секрета:

```bash
npx vercel@latest env ls
```

### Миграции

Отдельного migrate-скрипта нет. При `STORAGE=postgres` API на старте выполняет:

```sql
CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY,
  title text NOT NULL,
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL
)
```

Это `migrate()` в [`backend/src/postgres-repository.ts`](backend/src/postgres-repository.ts). На Neon миграция идёт по `DATABASE_URL_UNPOOLED`, потому что pooled-соединение рассчитано на короткие запросы приложения.

`db/init.sql` относится к локальному Docker: роль `tracker_ro` и гранты. На Neon его автоматически не применяют. Для работы приложения достаточно `CREATE TABLE IF NOT EXISTS` из API. Если нужен read-only пользователь для MCP, роль создаётся отдельно в кабинете базы.

Проверка схемы после первого запроса к API: в dashboard базы выполнить `SELECT to_regclass('public.tasks');`.

Откат деплоя схему БД не откатывает. Instant Rollback возвращает код, данные и таблица остаются.

### Порядок деплоя

Сначала preview, production — только после явного подтверждения. Первый деплой нового проекта Vercel всё равно считает production.

Команды ниже создают ресурсы в аккаунте. Их запускайте сами.

```bash
npx vercel@latest login
npx vercel@latest link
npx vercel@latest install neon --name cursor-test-db --billing-plan free -e production -e preview
```

В Settings проверьте, что появились `DATABASE_URL` и `DATABASE_URL_UNPOOLED`, и добавьте `STORAGE=postgres`.

Preview:

```bash
npx vercel@latest deploy
```

Проверка preview-URL:

```bash
curl https://<preview-host>/api/health
curl https://<preview-host>/api/tasks
```

Ожидается `{"status":"ok","storage":"postgres"}`. Затем в браузере: создать задачу, отметить выполнение, обновить страницу.

Production после проверки:

```bash
npx vercel@latest deploy --prod
```

Либо Git: подключить `https://github.com/shutnic/cursor-test`, production branch обычно `main`. Перед Git-деплоем выберите, какая ветка будет production.

Локальная сборка с последующей загрузкой, если нужна:

```bash
npx vercel@latest pull --yes --environment=preview
npx vercel@latest build
npx vercel@latest deploy --prebuilt
```

Для production: `--environment=production`, `vercel build --prod`, `vercel deploy --prebuilt --prod`.

### Возврат к предыдущей версии

Официальный способ: Instant Rollback.

1. Dashboard → проект → Production Deployment → Instant Rollback.
2. Выбрать предыдущий production-деплой.
3. Подтвердить.

Hobby откатывает только на непосредственно предыдущий production-деплой. Pro/Enterprise — на любой ранее публиковавшийся production-деплой.

После отката Vercel перестаёт автоматически назначать production-домен новым пушам. Вернуть обычное поведение: Manage → Promote, либо:

```bash
npx vercel@latest promote <deployment-id-or-url>
```

Откат не пересобирает проект и не меняет переменные окружения: остаётся сборка выбранного деплоя.

### Действия, требующие входа в аккаунт или подтверждения расходов

- `vercel login` / `vercel signup` и доступ к аккаунту Vercel
- импорт GitHub-репозитория в Vercel
- `vercel install neon` и выбор `--billing-plan`
- любой не-free план Neon или другого Postgres из Marketplace
- первый `vercel deploy`: для нового проекта это production
- `vercel deploy --prod`
- Instant Rollback и Promote в production
- переход Hobby → Pro: карта, $20 за developer seat
- свой домен, Deployment Protection, spend limits на Pro

Hobby бесплатный в пределах лимитов; при превышении функции останавливаются, отдельного spend management на Hobby нет. Pro считает Functions сверх кредита. Хранилище Marketplace может тарифицироваться отдельно, даже если само приложение на Hobby.

## Что уже выяснено

Репозиторий пустой: только этот README. Ветка `main` совпадает с `origin/main` (`https://github.com/shutnic/cursor-test.git`), рабочее дерево чистое, доступ `git ls-remote` к GitHub проходит.

Окружение:
- macOS 26.6.2, Apple Silicon
- Node.js v26.13.0, npm 11.20.0, pnpm 11.9.0
- Docker 29.1.3 и Compose v2.40.3 уже работают
- Локального `psql` нет; PostgreSQL есть только у чужих стеков (`pim-postgres` на `8701`, `supplier-hub-postgres` на `8901`) — их не трогаем
- CLI `gh`, `psql`, облачные деплой-утилиты не установлены
- MCP для PostgreSQL в проекте не настроен
- Свободны порты `3001`, `5173`, `8080`, `5433`

Согласованный стек: **Node.js + TypeScript**, API на Express, UI на Vite + React. Деплой: **локальный Docker Compose** (API + PostgreSQL + веб).

## Целевая архитектура

```mermaid
flowchart LR
  Browser[React_UI] --> Api[Express_API]
  Api --> Repo[TaskRepository]
  Repo --> Memory[MemoryStore]
  Repo --> Pg[PostgresStore]
  Pg --> Db[(PostgreSQL)]
  Mcp[DBHub_MCP] --> Db
```

Контракт API фиксируется на первом этапе и дальше не меняется:

- `GET /api/tasks` — список задач, новые сверху
- `POST /api/tasks` — тело `{ "title": "..." }`; пустое или пробельное название даёт `400`
- `PATCH /api/tasks/:id` — тело `{ "completed": true | false }`; неизвестный id даёт `404`
- `GET /api/health` — живость процесса и, после PostgreSQL, соединения с БД

Модель задачи:
- `id`: UUID
- `title`: непустая строка после trim
- `completed`: boolean, по умолчанию `false`
- `createdAt`: ISO-8601 UTC

Хранилище спрятано за интерфейсом `TaskRepository`. На первом этапе реализация в памяти, затем `PostgresStore` с той же семантикой. Выбор реализации — через `STORAGE=memory|postgres`.

Структура после реализации:
- [`backend/`](backend/) — Express + TypeScript, тесты API
- [`frontend/`](frontend/) — Vite + React, прокси `/api` на backend в dev
- [`docker-compose.yml`](docker-compose.yml) — сервисы `db`, `api`, `web`
- [`.cursor/mcp.json`](.cursor/mcp.json) — read-only MCP к БД проекта
- [`.env.example`](.env.example) — порты и строка подключения без секретов в git

Порты проекта, чтобы не пересечься с уже занятыми контейнерами:
- API: `3001`
- UI в dev: `5173`
- UI в Docker: `8080`
- PostgreSQL: `5433` → `5432` внутри контейнера

## Этап 0. Зафиксировать каркас и окружение

Результат: пустой, но запускаемый каркас `backend/` и `frontend/`, `.gitignore`, `.env.example`, обновлённый README с командами запуска. Чужие контейнеры и порты `8701`/`8901` не используются.

Проверка:
- `node -v`, `docker compose version`
- `npm install` в `backend/` и `frontend/` завершается без ошибок
- `git status` показывает только файлы этого проекта

## Этап 1. API и хранение в памяти

Результат: Express API с `MemoryTaskRepository`. Создание, список и отметка выполнения работают. Данные живут до перезапуска процесса.

Проверка:
- автотесты API: создание, список, toggle, `400` на пустой title, `404` на неизвестный id
- вручную: `curl` на `http://localhost:3001/api/tasks`
- после рестарта API список пустой — это ожидаемое поведение памяти

## Этап 2. Веб-интерфейс MVP

Результат: страница со списком задач, формой создания и чекбоксом выполнения. UI ходит только в зафиксированный API.

Проверка в браузере:
- создать задачу с непустым названием — она появляется в списке
- пустое название не создаёт задачу и показывает ошибку
- отметить выполнение и снять отметку — состояние совпадает с ответом API
- обновить страницу при работающем API — список сохраняется, пока жив процесс backend

## Этап 3. PostgreSQL без изменения поведения API

Результат: отдельный контейнер `postgres:16-alpine` на порту `5433`, таблица `tasks` (`id uuid`, `title text not null`, `completed boolean not null`, `created_at timestamptz not null`), `PostgresTaskRepository`. Контракт API и UI остаются прежними. `STORAGE=postgres`.

Проверка:
- те же API-тесты проходят на PostgreSQL
- сценарии UI из этапа 2 повторяются без правок клиента
- после `docker compose restart api` задачи остаются в списке
- сравнение ответов memory и postgres: одинаковые коды, поля и правила валидации

## Этап 4. Проверка БД через MCP

Результат: read-only доступ Cursor к БД проекта. Официальный `@modelcontextprotocol/server-postgres` архивирован и помечен как небезопасный, поэтому в плане — поддерживаемый `@bytebase/dbhub` с read-only конфигом и отдельной ролью `tracker_ro` только на `SELECT`. Пароль не коммитится: локальный [`.cursor/mcp.json`](.cursor/mcp.json) в `.gitignore`, в репозитории — пример без секрета.

Проверка:
- в Cursor MCP сервер `dbhub` в статусе connected
- MCP видит таблицу `tasks` и строки, созданные через UI/API
- MCP-запрос на `INSERT`/`UPDATE`/`DELETE` отклоняется
- чужие БД на `8701` и `8901` в конфиг не попадают

## Этап 5. Публикация в GitHub

Результат: код в уже существующем `https://github.com/shutnic/cursor-test`. `gh` сейчас нет, поэтому публикация через `git push`. Коммит и push — только после явной просьбы. В репозиторий не попадают `.env`, пароли и локальный MCP-конфиг с DSN.

Проверка:
- `git status` чистый после коммита
- `git ls-remote origin` показывает новый коммит на отправленной ветке
- на GitHub видны `backend/`, `frontend/`, `docker-compose.yml`, README

## Этап 6. Деплой в Docker Compose

Результат: `docker compose up --build` поднимает `db`, `api` и `web`. UI на `http://localhost:8080` проксирует `/api` на backend. API использует PostgreSQL внутри сети compose.

Проверка:
- `docker compose ps` — все сервисы healthy/running
- `curl http://localhost:8080/api/health` и `curl http://localhost:3001/api/health`
- в браузере на `:8080` повторить создание, список и отметку выполнения
- `docker compose restart api` не теряет задачи
- `docker compose down` останавливает только стек этого проекта

## Вне MVP

Редактирование названия, удаление, фильтры, авторизация, облачный хостинг. Их можно добавить отдельным планом после локального деплоя.
