#!/bin/sh
# Konteyner ishga tushishi: qo'ng'iroqchi xizmat (TG_SESSION bo'lsa) + bot.
# Xizmat yiqilsa — 10 s dan keyin qayta yonadi; bot ishlashda davom etadi (📞 o'sha paytda "xato" deydi).
set -u

# Python: Docker'da /opt/venv, Render Node servisida .venv (scripts/build.sh)
PY=/opt/venv/bin/python
[ -x "$PY" ] || PY=.venv/bin/python

if [ -n "${TG_SESSION:-}" ] && [ -x "$PY" ]; then
  (
    while true; do
      "$PY" qongiroq/xizmat.py
      echo "[qongiroq] xizmat to'xtadi (kod $?) — 10 s dan keyin qayta"
      sleep 10
    done
  ) &
  export QONGIROQ_URL="http://127.0.0.1:${QONGIROQ_PORT:-8081}"
else
  echo "[qongiroq] TG_SESSION yoki Python yo'q — qo'ng'iroq o'chiq, bot o'zi ishlaydi"
fi

exec node src/bot.mjs
