#!/usr/bin/env bash
set -euo pipefail
[[ $(id -u) -eq 0 ]] || { printf 'Run with sudo on the server\n' >&2; exit 1; }
[[ -f /etc/systemd/system/teza-ngrok.service ]] || { printf 'Install the web deployment first\n' >&2; exit 1; }
printf 'Copy only the Authtoken value from https://dashboard.ngrok.com/get-started/your-authtoken\nDo not copy the command or an API key. Input is hidden.\n' > /dev/tty
read -r -s -p 'ngrok authtoken: ' token < /dev/tty
printf '\n' > /dev/tty
[[ $token =~ ^[A-Za-z0-9_-]{20,300}$ ]] || { printf 'Unexpected token format; nothing changed\n' >&2; exit 1; }
umask 077
temp=$(mktemp /etc/teza/ngrok.XXXXXX)
trap 'rm -f -- "$temp"' EXIT
printf 'version: 3\nagent:\n  authtoken: %s\n  web_addr: false\n  update_check: false\n' "$token" > "$temp"
unset token
# config check may report invalid secret text: never forward its output.
/usr/local/bin/ngrok config check --config="$temp" > /dev/null 2>&1 || { printf 'Invalid agent configuration\n' >&2; exit 1; }
chown root:root "$temp"
chmod 600 "$temp"
mv -f -- "$temp" /etc/teza/ngrok.yml
systemctl restart teza-ngrok.service
printf 'Credential replaced and tunnel restarted. External HTTPS still needs verification.\n'
