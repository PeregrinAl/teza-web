# Разработка teza-web

- Требования и критерии: `../teza/docs/specs/002-web-foundation.md` (WEB-01).
  Порядок SDD: требования → план → реализация → проверки.
- React/TypeScript/Vite, минимальные зависимости, русскоязычный интерфейс.
  Не изображать работающими функции, которых нет в backend.
- Коммиты: `type: description`. Использовать текущий checkout, без worktree.
- Backend владеет OpenAPI. Снимок в `api` получен из проверенного CI-экспорта;
  типы генерируются, вручную схему и `src/generated` не редактировать.
- Cookie-сессии и CSRF обязательны; токены только в памяти. Не помещать
  пароли, LLM/ngrok-ключи в frontend, Git, логи или браузерное хранилище.
- Проверки: `npm run check`, `npm test`, `npm run build`, `npm run test:e2e`.
  Сквозная проверка реального backend обязательна отдельно от тестовых fixtures.
- Статика собирается в CI. Manjaro: nginx loopback + ngrok/systemd;
  публичный listener отдаёт только UI/API, Swagger доступен отдельно по SSH.
- Документация по-русски; операционные заметки хранить здесь, не в README.
- KNOW-02: основной UI — KnowledgeApp; отдельные realStore/demoStore используют
  backend-generated DTO. #/workspace сохраняет доступ к вопросам и исходникам
  CASE-01. Демо синтетическое, не сохраняется между перезагрузками; похожесть
  и AI не включать в realStore без проверенного контракта/провайдера.
  Backend API-контракт экспортирован CI f32bf5a, код API тот же в 2d9e0b3.

## KNOW-03: реальные AI-сценарии

KnowledgeApp/realStore подключены к AI jobs и публичной похожести backend.
Запуск и polling сохраняют статус после reload; демо остаётся синтетическим.
Генерация/извлечение и 7 сохранённых доводов проверены настоящим HTTPS и
Chromium reload; обновление похожести повторно использует cache. UI на VPS —
f3662da; main 36907f8 дополнительно синхронизирует только типы/снимок HTTP 202
из CI backend a467900, API тот же в backend 9328054. 18 unit/14 e2e прошли CI.
Секретов в frontend нет; текущий деплой и ограничения — ../teza/AGENTS.md.
