# Учебный трекер задач

План реализации веб-интерфейса и серверного API. Сейчас выполнен этап 0: запускаемый каркас `backend/` и `frontend/`.

## Запуск

Требования: Node.js 26+, npm. Команды ниже запускаются из корня репозитория. PostgreSQL и Docker Compose на текущем этапе не нужны.

### Backend

```bash
cd backend
npm install
npm run dev
```

Сервер: [http://localhost:3001](http://localhost:3001)

Дополнительно:

```bash
cd backend
npm run typecheck
npm run build
npm start
```

### Frontend

Во втором терминале:

```bash
cd frontend
npm install
npm run dev
```

Интерфейс: [http://localhost:5173](http://localhost:5173)

Дополнительно:

```bash
cd frontend
npm run typecheck
npm run build
npm run preview
```

### Проверка

```bash
node -v
docker compose version
curl http://localhost:3001/
curl http://localhost:5173/
```

Скопируйте `.env.example` в `.env`, когда понадобятся переменные окружения. Чужие контейнеры PostgreSQL на портах `8701` и `8901` не используются.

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
