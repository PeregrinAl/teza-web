"""Exercise real nginx headers/routes with an isolated synthetic upstream."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request


def free_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


class Upstream(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        self.send_response(401)
        self.send_header('Set-Cookie', 'JSESSIONID=synthetic; Path=/; HttpOnly; SameSite=Lax')
        self.send_header('X-Test-Forwarded', self.headers.get('Forwarded', 'cleared'))
        self.end_headers()


@unittest.skipUnless(shutil.which('nginx'), 'nginx not installed on this development machine')
class ProxyTest(unittest.TestCase):
    def test_private_and_public_boundary(self):
        backend = ThreadingHTTPServer(('127.0.0.1', 0), Upstream)
        self.addCleanup(backend.server_close)
        self.addCleanup(backend.shutdown)
        threading.Thread(target=backend.serve_forever, daemon=True).start()
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder); root.chmod(0o755)
            (root / 'site').mkdir(); (root / 'site/index.html').write_text('synthetic frontend')
            private, public = free_port(), free_port()
            source = Path(__file__).parent
            config = (source / 'nginx.conf').read_text().replace('user http;', '')
            config = config.replace('/etc/teza/', str(root) + '/').replace('/run/teza-web', str(root))
            config = config.replace('8090', str(private)).replace('8091', str(public))
            routes = (source / 'web-routes.conf').read_text().replace('/opt/teza/web/current', str(root / 'site'))
            routes = routes.replace('127.0.0.1:8080', f'127.0.0.1:{backend.server_port}')
            (root / 'web-routes.conf').write_text(routes)
            (root / 'nginx.conf').write_text(config)
            process = subprocess.Popen([shutil.which('nginx'), '-c', str(root / 'nginx.conf'), '-g', 'daemon off;'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                for _ in range(50):
                    try:
                        urllib.request.urlopen(f'http://127.0.0.1:{private}/', timeout=.2).close()
                        break
                    except OSError:
                        time.sleep(.1)
                for port, secure in [(private, False), (public, True)]:
                    base = f'http://127.0.0.1:{port}'
                    with urllib.request.urlopen(base + '/') as response:
                        self.assertIn("frame-ancestors 'none'", response.headers['Content-Security-Policy'])
                        self.assertEqual(response.headers['X-Content-Type-Options'], 'nosniff')
                    for path in ['/swagger-ui/index.html', '/actuator/health', '/v3/api-docs', '/.env']:
                        with self.assertRaises(urllib.error.HTTPError) as error:
                            urllib.request.urlopen(base + path)
                        self.assertEqual(error.exception.code, 404)
                    request = urllib.request.Request(base + '/api/v1/questions', headers={'Forwarded': 'proto=https;host=untrusted'})
                    with self.assertRaises(urllib.error.HTTPError) as error:
                        urllib.request.urlopen(request)
                    self.assertEqual(error.exception.code, 401)
                    self.assertEqual('secure' in error.exception.headers['Set-Cookie'].lower(), secure)
                    self.assertEqual(error.exception.headers['X-Test-Forwarded'], 'cleared')
            finally:
                process.terminate()
                process.wait(timeout=10)
