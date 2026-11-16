#!/bin/zsh
cd "$(dirname "$0")" || exit 1
if curl --silent --fail http://127.0.0.1:4175/ >/dev/null; then
  open http://localhost:4175/
else
  python3 - <<'PY'
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import webbrowser
server = ThreadingHTTPServer(('127.0.0.1', 4175), SimpleHTTPRequestHandler)
webbrowser.open('http://localhost:4175/')
print('创新驱动 · 晶格空间 R02: http://localhost:4175/ — 关闭此窗口可停止服务')
server.serve_forever()
PY
fi
