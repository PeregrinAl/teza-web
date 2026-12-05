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
