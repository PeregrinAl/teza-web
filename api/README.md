# Контракт backend

`openapi.json` экспортируется тестом `SecurityIntegrationTest` в `teza-backend`
и выдаётся CI после проверок с PostgreSQL 16 и 18. `COMMIT` фиксирует исходную
версию backend, `openapi.json.sha256` проверяет целостность снимка.

Обновление: скачать `teza-openapi-<commit>` из успешного backend workflow,
проверить SHA-256 архива из метаданных GitHub, распаковать сюда, проверить
manifest из этой папки. Затем `npm run generate:api`, проверки и коммит
снимка вместе с `src/generated/api.d.ts`. Схема и типы вручную не редактируются.

URL окружения удаляется при экспорте: UI использует относительный `/api/v1`.

Текущий снимок: backend `6a173b147ca91da75fb7625d7f6aed67e65a74b6`,
[успешный CI](https://github.com/PeregrinAl/teza-backend/actions/runs/47670521596).
SHA-256 ZIP: `c0a64955d995bafd83fb96ac0fdd1924613ab1235ffe53f523eaa2bd0f5e0fa8`.
Доменный интерфейс и реальный адаптер используют сгенерированные DTO, включая AI-задания и similar_to.
