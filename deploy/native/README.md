# Статика и HTTPS на Manjaro

Нужен работающий native `teza-backend` на `127.0.0.1:8080`, Python 3,
curl, systemd и доступ sudo. Установка добавляет nginx из системного
репозитория и отдельные службы `teza-web`/`teza-ngrok`.
Системный `nginx.service` не включается. Node.js и Docker не нужны.

1. Скачать `teza-web-<commit>` из успешного workflow, проверить digest ZIP
   в GitHub и распаковать в каталог артефакта.
2. Скачать Linux amd64 ngrok с [официальной страницы](https://ngrok.com/download/linux)
   по HTTPS, зафиксировать SHA-256 архива.
3. Скопировать каталог `deploy/native` из того же frontend-коммита на сервер.
4. Проверить и установить (заменить пути, домен и SHA-256):

```sh
bash deploy/native/install.sh --check /path/to/artifact
sudo bash deploy/native/install.sh --install /path/to/artifact assigned.ngrok-free.dev /path/to/ngrok.tgz SHA256 --publish
```

ngrok authtoken вводится в скрытом запросе терминала. Не вставлять его в
команду, Git, чат или журнал. Конфигурация `/etc/teza/ngrok.yml` имеет права
root:root 600, передаётся непривилегированной службе через systemd credentials.
Локальный инспектор ngrok и захват запросов агентом отключены.
Параметры: [ngrok agent](https://ngrok.com/docs/gateway/agent/config/v3).

Для замены ошибочно введённого или отозванного токена:
`sudo bash deploy/native/configure-ngrok.sh`. Нужен именно Authtoken из
dashboard, без команды `ngrok config add-authtoken` и без API key.
Сценарий не печатает токен или содержимое конфигурации. При ошибке
авторизации ngrok может включать неверное значение в собственный журнал:
не пересылать полный журнал без очистки секретов.

Публичный адрес обслуживается nginx на `127.0.0.1:8091` с принудительным
Secure/HttpOnly/SameSite=Lax для cookie сессии. `127.0.0.1:8090` — отдельный
HTTP-путь для разработки по SSH, `127.0.0.1:8080` — backend и Swagger.
Backend не доверяет присланным извне proxy-заголовкам: nginx очищает их,
UI использует API без редиректов. Прямые порты не открываются на LAN/интернет.

Оба web-listener отдают только `/`, favicon, assets и `/api/v1/`.
Swagger, actuator и остальные маршруты возвращают 404. Запросы API без
сессии возвращают 401. На входе действует ограничение частоты попыток;
за туннелем оно общее для посетителей стенда. При 429 подождать минуту.
Не включать access log с телами запросов или паролями.

## Проверка и управление

```sh
systemctl is-active teza-backend teza-web teza-ngrok
systemctl is-enabled teza-web teza-ngrok
curl -I http://127.0.0.1:8090/
curl -I https://assigned.ngrok-free.dev/
sudo journalctl -u teza-web -u teza-ngrok -n 50
```

Проверить публично: вход/выход, создание/чтение/правку вопроса, обновление
страницы и закрытый Swagger; проверить Secure cookie в браузере. После
перезагрузки проверить службы и HTTPS повторно. Сам факт `enabled` не
доказывает успешную проверку после перезагрузки.

Для приватного интерфейса с Mac/Linux или PowerShell:

```sh
ssh -L 127.0.0.1:8090:127.0.0.1:8090 USER@SERVER
```

Открыть `http://127.0.0.1:8090`. Swagger сохраняет отдельный tunnel к 8080.
Публичный доступ работает без основного компьютера, пока сервер включён,
не спит и имеет интернет. Бесплатный ngrok ограничен тарифными квотами
и может показывать посетителям предупредительную страницу сервиса.

Остановка публичного доступа: `sudo systemctl disable --now teza-ngrok`.
Релизы сохраняются в `/opt/teza/web/releases/<commit>`, текущий — symlink
`/opt/teza/web/current`. Для отката указать прошлый проверенный каталог
и перезапустить `teza-web`; БД при обновлении frontend не меняется.
