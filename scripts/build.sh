#!/bin/sh
# Render Node servisida qurish (Docker'siz): Python muhiti .venv ga, qo'ng'iroqchi kutubxonalari bilan.
# Render: Build Command → sh scripts/build.sh ; Start Command → sh scripts/start.sh
set -eu
node --version
PY="$(command -v python3 || command -v python)"
"$PY" --version
"$PY" -m venv .venv
.venv/bin/pip install --no-cache-dir -r qongiroq/requirements.txt
.venv/bin/python -c "import pytgcalls, telethon, aiohttp; print('[build] python kutubxonalari tayyor')"
