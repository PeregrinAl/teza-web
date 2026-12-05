#!/usr/bin/env bash
set -euo pipefail
# No set -x: installation prompts for a secret via the controlling terminal.
fail() { printf '%s\n' "$*" >&2; exit 1; }
[[ $# -ge 2 ]] || fail 'Usage: install.sh --check BUNDLE | --install BUNDLE DOMAIN NGROK_TGZ SHA256 --publish'
mode=$1
bundle=$(cd -- "$2" && pwd)
templates=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
commit=$(python3 "$templates/validate_bundle.py" "$bundle")
[[ $mode != --check ]] || { printf 'Verified web artifact: %s\n' "$commit"; exit 0; }
[[ $mode == --install && $# == 6 && $(id -u) -eq 0 ]] || fail 'Installation needs sudo and six arguments'
domain=$3
ngrok_archive=$4
ngrok_sha=$5
# Sixth argument deliberately requires an explicit publication choice.
[[ $6 == --publish ]] || fail 'Use --publish to start the public endpoint'
[[ $domain =~ ^[a-z0-9-]+[.]ngrok-free[.](dev|app)$ ]] || fail 'Expected an assigned free ngrok domain'
[[ $ngrok_sha =~ ^[0-9a-f]{64}$ ]] || fail 'Invalid ngrok checksum'
[[ $(sha256sum "$ngrok_archive" | cut -d ' ' -f1) == "$ngrok_sha" ]] || fail 'ngrok checksum mismatch'
[[ $(uname -m) == x86_64 ]] || fail 'This ngrok archive requires x86_64 Linux'
[[ $(tar -tzf "$ngrok_archive") == ngrok ]] || fail 'Unexpected ngrok archive contents'
systemctl is-active --quiet teza-backend.service || fail 'Backend is not active'
pacman -S --needed nginx
install -d -m 755 /etc/teza /opt/teza/web/releases
release="/opt/teza/web/releases/$commit"
if [[ ! -d $release ]]; then
  install -d -m 755 "$release"
  tar -xzf "$bundle/site.tar.gz" -C "$release" --no-same-owner
  chown -R root:root "$release"
  find "$release" -type d -exec chmod 755 {} +
  find "$release" -type f -exec chmod 644 {} +
fi
previous=$(readlink /opt/teza/web/current || true)
ln -sfn "$release" /opt/teza/web/current.next
mv -Tf /opt/teza/web/current.next /opt/teza/web/current
for file in nginx.conf web-routes.conf; do
  if [[ -f /etc/teza/$file ]]; then cp -p "/etc/teza/$file" "/etc/teza/$file.previous"; fi
  install -m 644 "$templates/$file" "/etc/teza/$file"
done
install -d -m 755 /run/teza-web
if ! nginx -t -c /etc/teza/nginx.conf; then
  for file in nginx.conf web-routes.conf; do
    if [[ -f /etc/teza/$file.previous ]]; then cp -p "/etc/teza/$file.previous" "/etc/teza/$file"; fi
  done
  if [[ -n $previous ]]; then ln -sfn "$previous" /opt/teza/web/current; fi
  fail 'nginx validation failed; previous configuration restored where available'
fi
install -m 644 "$templates/teza-web.service" /etc/systemd/system/teza-web.service
systemctl daemon-reload
systemctl enable teza-web.service
systemctl restart teza-web.service
for attempt in {1..15}; do
  if curl -fsS --max-time 2 http://127.0.0.1:8090/ > /dev/null; then break; fi
  sleep 1
done
curl -fsS --max-time 5 http://127.0.0.1:8090/ > /dev/null || fail 'Private web smoke failed'
[[ $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8091/swagger-ui/index.html) == 404 ]] || fail 'Swagger must be private'
[[ $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8091/api/v1/questions) == 401 ]] || fail 'API must require authentication'

tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$ngrok_archive" -C "$tmp" --no-same-owner
install -m 755 "$tmp/ngrok" /usr/local/bin/ngrok
getent passwd teza-tunnel > /dev/null || useradd --system --user-group --home-dir /var/lib/teza-ngrok --shell /usr/bin/nologin teza-tunnel
if [[ ! -s /etc/teza/ngrok.yml ]]; then
  printf '\nCopy authtoken from https://dashboard.ngrok.com/get-started/your-authtoken\nInput is hidden; do not paste it into chat.\n' > /dev/tty
  read -r -s -p 'ngrok authtoken: ' token < /dev/tty
  printf '\n' > /dev/tty
  [[ $token =~ ^[A-Za-z0-9_-]{20,300}$ ]] || fail 'Unexpected authtoken format; configuration not written'
  umask 077
  printf 'version: 3\nagent:\n  authtoken: %s\n  web_addr: false\n  update_check: false\n' "$token" > /etc/teza/ngrok.yml
  unset token
fi
chmod 600 /etc/teza/ngrok.yml
chown root:root /etc/teza/ngrok.yml
printf 'NGROK_URL=https://%s\n' "$domain" > /etc/teza/ngrok.env
chmod 600 /etc/teza/ngrok.env
install -m 644 "$templates/teza-ngrok.service" /etc/systemd/system/teza-ngrok.service
systemctl daemon-reload
systemctl enable --now teza-ngrok.service
printf '\nWeb installed: %s\nPublic endpoint requested: https://%s\nExternal HTTPS verification is still required.\n' "$commit" "$domain"
