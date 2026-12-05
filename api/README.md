# Контракт backend

`openapi.json` экспортируется тестом `SecurityIntegrationTest` в `teza-backend`
и выдаётся CI после проверок с PostgreSQL 16 и 18. `COMMIT` фиксирует исходную
версию backend, `openapi.json.sha256` проверяет целостность снимка.

Обновление: скачать `teza-openapi-<commit>` из успешного backend workflow,
проверить SHA-256 архива из метаданных GitHub, распаковать сюда, проверить
manifest из этой папки. Затем `npm run generate:api`, проверки и коммит
снимка вместе с `src/generated/api.d.ts`. Схема и типы вручную не редактируются.

URL окружения удаляется при экспорте: UI использует относительный `/api/v1`.
