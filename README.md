# teza-web

Простой русскоязычный интерфейс teza: вход редактора, список вопросов,
создание и редактирование. React, TypeScript и Vite, без внешних шрифтов,
аналитики и библиотеки компонентов. У вопроса можно создать и повторно открыть
закрытый разбор с подготовленным текстом. Граф и AI пока не реализованы.

Разборы видит только создавший их редактор. При создании указываются тип
материала и происхождение/разрешённое использование. Принятый текст хранится
30 дней и в этом этапе не перезаписывается; ошибки и повторный вход сохраняют
несохранённый текст в форме. После закрытия страницы несохранённый текст исчезает.

Общие требования: [teza](https://github.com/PeregrinAl/teza),
[WEB-01](https://github.com/PeregrinAl/teza/blob/codex/sdd-onboarding/docs/specs/002-web-foundation.md).
API: [teza-backend](https://github.com/PeregrinAl/teza-backend).

## Разработка

Нужен Node.js 24 LTS. Backend запускается отдельно, в том числе на удалённом
сервере через SSH. На production-сервере Node.js не требуется.

macOS/Linux:

```sh
cp .env.example .env
npm ci
npm run dev
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```

Открыть адрес из Vite, обычно `http://127.0.0.1:5173`.
`TEZA_BACKEND_URL` в `.env` задаёт цель локального proxy, по умолчанию
`http://127.0.0.1:8080`. Браузер всегда использует относительные API URL.
LLM-ключи и ngrok authtoken относятся к серверу и не попадают в frontend.
Любая переменная `VITE_*` доступна пользователю браузера: секреты туда не помещать.

## Проверки и сборка

```sh
npm run generate:api
npm run check
npm test
npm run build
npx playwright install chromium
npm run test:e2e
python3 -m unittest discover -s deploy/native -p 'test_*.py'
```

Для Python в Windows вместо `python3` можно использовать `py`.
Сборка — `dist/`. Контракт и его обновление описаны в [api/README.md](api/README.md).
CI проверяет типы, генерацию, тесты и production build, затем публикует
артефакт `teza-web-<commit>` с SHA-256 и идентификатором коммита.
Также CI упаковывает проверенную статику с nginx в образ и сохраняет
`teza-web-image-<commit>`: ZIP содержит `COMMIT`, `image.tar.gz` и SHA-256.
Совместный запуск web/backend/PostgreSQL на VPS описан в
[Docker Compose](https://github.com/PeregrinAl/teza/tree/codex/sdd-onboarding/deploy/vps).
Браузерные fixtures проверяют UI; отдельная проверка реального стенда
подтверждает интеграцию с backend.

## Linux-стенд без Docker

[Установка и эксплуатация](deploy/native/README.md). Статику отдаёт nginx,
API проксируется на loopback backend. Публичный HTTPS обеспечивает ngrok.
Посетителям доступны главная и вход; вопросы требуют сессии редактора.
Пароли, cookie и CSRF-токены не сохраняются в localStorage.

При конфликте правок введённый текст остаётся в форме, актуальная серверная
версия показывается отдельно. При истечении сессии можно войти снова и
сохранить текст. Несохранённый текст хранится только в памяти страницы;
перед её закрытием браузер предупреждает о потере правок.
