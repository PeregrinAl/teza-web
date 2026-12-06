# Контракт backend

`openapi.json` экспортируется тестом `SecurityIntegrationTest` в `teza-backend`
и выдаётся CI после проверок с PostgreSQL 16 и 18. `COMMIT` фиксирует исходную
версию backend, `openapi.json.sha256` проверяет целостность снимка.

Обновление: скачать `teza-openapi-<commit>` из успешного backend workflow,
проверить SHA-256 архива из метаданных GitHub, распаковать сюда, проверить
manifest из этой папки. Затем `npm run generate:api`, проверки и коммит
снимка вместе с `src/generated/api.d.ts`. Схема и типы вручную не редактируются.

URL окружения удаляется при экспорте: UI использует относительный `/api/v1`.

Текущий снимок: backend `f32bf5a5cd3d29d4415c68210cbdb8295546b6f8`,
[успешный CI](https://github.com/PeregrinAl/teza-backend/actions/runs/47663608421).
SHA-256 ZIP: `7f39a887f51506ffadf9b2de075151b5e01d8f6356bedb0a2e806d38d918f7b4`.
Доменный интерфейс прототипа и реальный адаптер используют сгенерированные DTO.
