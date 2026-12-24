# Проверка локального трекера

Дата: 2026-12-24.
Цель: подтвердить работу API и сохранение задач в PostgreSQL.
Проверка остановлена по лимиту в 10 вызовов инструментов. API и PostgreSQL подтверждены через работающий локальный сервер; чтение этой записи через MCP не выполнено.

## Выполненные команды

1. Чтение `README.md`, `.env`, `.cursor/mcp.json`, `dbhub.toml`
2. `docker compose ps`, проверка портов `3001`/`5433`, `curl http://localhost:3001/api/health`, `agent mcp list`
3. `cd backend && npm run typecheck && npm test`
4. `agent mcp list-tools dbhub`
5. Поиск MCP-инструментов в текущей сессии и справка `agent mcp --help`
6. Создание и обновление одной задачи через API на `localhost:3001`

Локальный сервер отдельно не поднимался: Compose уже держал API на `3001` и Postgres на `5433`. Health: `{"status":"ok","storage":"postgres"}`. `dbhub` в статусе `ready`, инструменты: `execute_sql`, `search_objects`. В сессии проверки MCP-вызов был недоступен: каталог инструментов его не отдал, у `agent mcp` нет команды вызова.

## Результаты тестов

- `npm run typecheck` — успешно
- `npm test` без `DATABASE_URL` — 4/4 memory-теста прошли, postgres-набор пропущен
- `DATABASE_URL=postgresql://tracker:tracker@localhost:5433/tracker npm test` не запускался: эти тесты делают `TRUNCATE TABLE tasks` и стёрли бы чужие записи

## Задача

- Название: `cursor-test-local-pg-20261224-a91e`
- Идентификатор: `04c1a028-5de9-41db-a5ce-e8f0f0627223`
- `POST /api/tasks` → `201`, `completed: false`
- `PATCH /api/tasks/04c1a028-5de9-41db-a5ce-e8f0f0627223` → `200`, `completed: true`
- `GET /api/tasks` вернул ту же запись с `completed: true`

## Сравнение API и БД

| Поле | API после PATCH | PostgreSQL через MCP |
|---|---|---|
| id | `04c1a028-5de9-41db-a5ce-e8f0f0627223` | не прочитано |
| title | `cursor-test-local-pg-20261224-a91e` | не прочитано |
| completed | `true` | не прочитано |
| createdAt | `2026-12-24T11:08:11.861Z` | не прочитано |

API работает с `storage=postgres`, запись создана и отмечена выполненной. Совпадение с строкой в БД через MCP не подтверждено.

## Оставшиеся ограничения

- Лимит 10 вызовов исчерпан до MCP-чтения записи
- Postgres-тесты из README не запускались, чтобы не очищать таблицу
- `npm run dev` на `3001` не стартовал: порт уже занят контейнером `cursor-test-api`
- UI, порт `8080` и frontend-сборка не проверялись
- Код, миграции, зависимости, коммиты, push и деплой не менялись
