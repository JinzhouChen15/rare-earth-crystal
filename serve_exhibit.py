"""Loopback-only server for the built exhibit.

Besides the exhibit files it keeps the on-site configuration (the Ctrl+Alt+D dialog):
GET / POST / DELETE /api/config read, save and remove config/exhibit-config.json.
"""

import argparse
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import shutil
import sys
import threading
from urllib.parse import unquote, urlsplit
import webbrowser

APP = Path(__file__).resolve().parent
FILES = {'/index.html': 'index.html', '/exhibit.css': 'exhibit.css', '/dist/app.js': 'dist/app.js'}
ASSET_DIRS = ('assets/content', 'assets/fonts')
CONFIG_ROUTE = '/api/config'
CONFIG_FILE = APP / 'config' / 'exhibit-config.json'
MAX_CONFIG_BYTES = 200 * 1024 * 1024  # pictures are embedded as data URLs
TYPES = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
    '.woff2': 'font/woff2',
}
POLICY = ("default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
          "object-src 'none'; frame-ancestors 'none'; base-uri 'none'")


def resolve(route):
    """Map a URL path to a file the exhibit ships, or raise KeyError."""
    if route in ('/', ''):
        route = '/index.html'
    if route in FILES:
        return APP / FILES[route]
    if route == '/assets/background.png':
        return APP / 'assets' / 'background.png'
    folder, _, name = route.lstrip('/').rpartition('/')
    if folder in ASSET_DIRS and name and not name.startswith('.') and '\\' not in name:
        return APP / folder / name
    raise KeyError(route)


class ExhibitHandler(BaseHTTPRequestHandler):
    def send_file_headers(self, status, mime, size):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(size))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy', POLICY)
        self.end_headers()

    def send_body(self, status, payload):
        self.send_file_headers(status, 'text/plain; charset=utf-8', len(payload))
        if self.command != 'HEAD':
            self.wfile.write(payload)

    def local_request(self):
        """Only this machine's own pages may talk to the server."""
        port = self.server.server_port
        hosts = {f'localhost:{port}', f'127.0.0.1:{port}'}
        if self.headers.get('Host', '').lower() not in hosts:
            return False
        origin = self.headers.get('Origin')
        return origin is None or origin.lower() in {f'http://{host}' for host in hosts}

    def route(self):
        try:
            return unquote(urlsplit(self.path).path, errors='strict')
        except ValueError:
            return '/invalid'

    def send_json(self, status, payload):
        self.send_file_headers(status, 'application/json; charset=utf-8', len(payload))
        if self.command != 'HEAD':
            self.wfile.write(payload)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        if not self.local_request():
            return self.send_body(403, b'Forbidden')
        try:
            if self.route() == CONFIG_ROUTE:
                if not CONFIG_FILE.is_file():  # nothing saved yet: an empty answer, not an error
                    return self.send_json(200, b'null')
                return self.send_json(200, CONFIG_FILE.read_bytes())
            path = resolve(self.route())
            mime = TYPES[path.suffix.lower()]
            with path.open('rb') as stream:
                self.send_file_headers(200, mime, os.fstat(stream.fileno()).st_size)
                if self.command != 'HEAD':
                    shutil.copyfileobj(stream, self.wfile)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except (KeyError, OSError, ValueError):
            self.send_body(404, b'Not found')

    def do_POST(self):
        if not self.local_request():
            return self.send_body(403, b'Forbidden')
        if self.route() != CONFIG_ROUTE:
            return self.send_body(404, b'Not found')
        try:
            length = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            length = -1
        if not 0 < length <= MAX_CONFIG_BYTES:
            return self.send_body(413, b'Configuration too large')
        if not self.headers.get('Content-Type', '').startswith('application/json'):
            return self.send_body(415, b'Expected JSON')
        try:
            payload = self.rfile.read(length)
            config = json.loads(payload)
            if not isinstance(config, dict) or not isinstance(config.get('themes'), list):
                raise ValueError('not an exhibit configuration')
            CONFIG_FILE.parent.mkdir(exist_ok=True)
            temporary = CONFIG_FILE.with_suffix('.tmp')
            temporary.write_bytes(payload)
            os.replace(temporary, CONFIG_FILE)  # never leave a half-written file behind
        except (ValueError, UnicodeDecodeError):
            return self.send_body(400, b'Invalid configuration')
        except OSError:
            return self.send_body(500, b'Could not write the configuration')
        self.send_json(200, b'{"ok":true}')

    def do_DELETE(self):
        if not self.local_request():
            return self.send_body(403, b'Forbidden')
        if self.route() != CONFIG_ROUTE:
            return self.send_body(404, b'Not found')
        try:
            CONFIG_FILE.unlink(missing_ok=True)
        except OSError:
            return self.send_body(500, b'Could not remove the configuration')
        self.send_json(200, b'{"ok":true}')

    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser(description='启动本地展项')
    parser.add_argument('--port', type=int, default=4187)
    parser.add_argument('--open', action='store_true', help='启动后打开浏览器')
    args = parser.parse_args()
    sys.stdout.reconfigure(errors='replace')  # a redirected console may not accept Chinese
    with ThreadingHTTPServer(('127.0.0.1', args.port), ExhibitHandler) as server:
        address = f'http://localhost:{server.server_port}/'
        print(f'本地展项：{address}', flush=True)
        if args.open:
            opener = threading.Timer(.2, webbrowser.open, [address])
            opener.daemon = True
            opener.start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
