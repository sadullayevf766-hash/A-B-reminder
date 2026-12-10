# A-B nuqta bot + qo'ng'iroqchi xizmat — bitta konteynerda (bepul 750 soat ikki servisga yetmaydi).
# Node 24 (bot) + Python 3.11 (qongiroq/xizmat.py, py-tgcalls). ffmpeg kerak emas: ovoz — tayyor xom PCM.
FROM node:24-bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Python kutubxonalari alohida qatlamda — kod o'zgarsa qayta o'rnatilmaydi
COPY qongiroq/requirements.txt qongiroq/requirements.txt
RUN python3 -m venv /opt/venv \
 && /opt/venv/bin/pip install --no-cache-dir -r qongiroq/requirements.txt

COPY . .

CMD ["sh", "scripts/start.sh"]
