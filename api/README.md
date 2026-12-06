# Контракт backend

`openapi.json` экспортируется тестом `SecurityIntegrationTest` в `teza-backend`
и выдаётся CI после проверок с PostgreSQL 16 и 18. `COMMIT` фиксирует исходную
версию backend, `openapi.json.sha256` проверяет целостность снимка.

Обновление: скачать `teza-openapi-<commit>` из успешного backend workflow,
проверить SHA-256 архива из метаданных GitHub, распаковать сюда, проверить
manifest из этой папки. Затем `npm run generate:api`, проверки и коммит
снимка вместе с `src/generated/api.d.ts`. Схема и типы вручную не редактируются.

URL окружения удаляется при экспорте: UI использует относительный `/api/v1`.

Текущий снимок: backend `a46790099122c2c5f062ad0496e22947d84041b0`,
[успешный CI](https://github.com/PeregrinAl/teza-backend/actions/runs/47673328112).
SHA-256 ZIP: `cd3509f6cac10cf5280936654fefadf241c0af7384b0b1426b1ba882bae55ba8`.
Доменный интерфейс и реальный адаптер используют сгенерированные DTO, включая AI-задания и similar_to.
