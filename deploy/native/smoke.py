"""Authenticated synthetic smoke; run on the server with sudo, never print secrets."""
import http.cookiejar
import json
from pathlib import Path
import sys
import urllib.error
import urllib.parse
import urllib.request

base = sys.argv[1].rstrip('/')
if not (base.startswith('https://') or base == 'http://127.0.0.1:8090'):
    raise SystemExit('Use HTTPS or the private loopback web listener')
config_path = Path(sys.argv[2]) if len(sys.argv) > 2 else Path('/etc/teza/backend.env')
config = dict(line.split('=', 1) for line in config_path.read_text().splitlines() if '=' in line and not line.startswith('#'))
jar = http.cookiejar.CookieJar()
client = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))


def request(path, method='GET', body=None, csrf=None, expected=200, form=False):
    headers = {'Accept': 'application/json', 'ngrok-skip-browser-warning': '1'}
    if csrf:
        headers[csrf['headerName']] = csrf['token']
    if body is not None:
        headers['Content-Type'] = 'application/x-www-form-urlencoded' if form else 'application/json'
        body = (urllib.parse.urlencode(body) if form else json.dumps(body)).encode()
    req = urllib.request.Request(base + path, data=body, headers=headers, method=method)
    try:
        response = client.open(req, timeout=20)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        if response.code != expected:
            raise RuntimeError(f'{method} {path}: expected {expected}, got {response.code}')
        data = response.read()
        return json.loads(data) if data and 'json' in response.headers.get('Content-Type', '') else None


request('/')
for path in ['/swagger-ui/index.html', '/v3/api-docs', '/actuator/health', '/.env']:
    request(path, expected=404)
request('/api/v1/questions', expected=401)
token = request('/api/v1/auth/csrf')
assert any(cookie.name == 'JSESSIONID' and cookie.secure == base.startswith('https://') for cookie in jar), 'Unexpected session cookie flags'
request('/api/v1/auth/login', 'POST', {'username': config.get('EDITOR_USERNAME', 'editor'), 'password': config['EDITOR_PASSWORD']}, token, expected=204, form=True)
assert request('/api/v1/auth/me')['username'] == config.get('EDITOR_USERNAME', 'editor')
token = request('/api/v1/auth/csrf')
question = request('/api/v1/questions', 'POST', {
    'title': 'Синтетическая проверка веб-стенда', 'description': 'Технические тестовые данные, не исследовательский материал.', 'type': 'practical'
}, token, expected=201)
path = '/api/v1/questions/' + question['id']
updated = request(path, 'PATCH', {'title': 'Синтетическая проверка веб-стенда — успешно', 'version': question['version']}, token)
request(path, 'PATCH', {'title': 'Не должно перезаписаться', 'version': question['version']}, token, expected=409)
request(path, 'PATCH', {'title': 'Без CSRF', 'version': updated['version']}, expected=403)
assert request(path)['title'] == updated['title']
request('/api/v1/auth/logout', 'POST', csrf=token, expected=204)
request('/api/v1/auth/me', expected=401)
print('PASS: frontend, private routes, secure cookie, CSRF, login, create/read/edit, conflict, logout')
print('Synthetic question:', question['id'])
