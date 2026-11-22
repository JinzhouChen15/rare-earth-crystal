#!/bin/sh
cd -- "$(dirname -- "$0")" || exit 1
exec python3 -B serve_exhibit.py --open
