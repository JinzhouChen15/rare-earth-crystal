"""Loopback-only server for the built exhibit and its local content folder."""

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
import threading
from urllib.parse import unquote, urlsplit
import webbrowser

from folder_content import FolderContent

APP = Path(__file__).resolve().parent
STATIC = {
    '/': ('index.html', 'text/html; charset=utf-8'),
    '/index.html': ('index.html', 'text/html; charset=utf-8'),
    '/dist/app.js': ('dist/app.js', 'text/javascript; charset=utf-8'),
    **{f'/{name}.css': (f'{name}.css', 'text/css; charset=utf-8')
       for name in ('styles', 'crystal', 'exhibit-blue', 'exhibit-85', 'detail-85')},
    '/assets/exhibit-85-background.png': ('assets/exhibit-85-background.png', 'image/png'),
    '/assets/科技蓝-展台背景.png': ('assets/科技蓝-展台背景.png', 'image/png'),
    '/assets/crystal-architecture.svg': ('assets/crystal-architecture.svg', 'image/svg+xml'),
    '/assets/crystal-floor-grid.svg': ('assets/crystal-floor-grid.svg', 'image/svg+xml'),
}
POLICY = ("default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
          "object-src 'none'; frame-ancestors 'none'; base-uri 'none'")


class ExhibitHandler(BaseHTTPRequestHandler):
    def send_file_headers(self, status, mime, size):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(size))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy', POLICY)
        self.end_headers()

    def send_body(self, status, mime, payload):
        self.send_file_headers(status, mime, len(payload))
        if self.command != 'HEAD':
            self.wfile.write(payload)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        port = self.server.server_port
        allowed_hosts = {f'localhost:{port}', f'127.0.0.1:{port}'}
        if self.headers.get('Host', '').lower() not in allowed_hosts:
            return self.send_body(403, 'text/plain; charset=utf-8', '请使用本机展项地址。'.encode())
        try:
            route = unquote(urlsplit(self.path).path, errors='strict')
            if route == '/api/exhibit-content':
                data = FolderContent(self.server.content_root).load()
                payload = json.dumps(data, ensure_ascii=False).encode('utf-8')
                return self.send_body(200, 'application/json; charset=utf-8', payload)
            if route.startswith('/media/'):
                path, mime = FolderContent(self.server.content_root).open_image(route[7:].split('/'))
            else:
                relative, mime = STATIC[route]
                path = APP / relative
            with path.open('rb') as stream:
                size = os.fstat(stream.fileno()).st_size
                self.send_file_headers(200, mime, size)
                if self.command != 'HEAD':
                    shutil.copyfileobj(stream, self.wfile)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except (KeyError, OSError, ValueError):
            self.send_body(404, 'text/plain; charset=utf-8', '找不到此展项页面或素材。'.encode())


def main():
    parser = argparse.ArgumentParser(description='启动本地展项')
    parser.add_argument('--port', type=int, default=4186)
    parser.add_argument('--content-root', type=Path, default=APP / '展项资料')
    parser.add_argument('--open', action='store_true', help='启动后打开浏览器')
    args = parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1', args.port), ExhibitHandler) as server:
        server.content_root = args.content_root
        address = f'http://localhost:{server.server_port}/'
        print(f'本地展项：{address}', flush=True)
        print(f'展项资料：{args.content_root.resolve()}', flush=True)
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
