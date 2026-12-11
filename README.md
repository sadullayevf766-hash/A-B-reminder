# A-B nuqta eslatuvchi bot — @abreminder_bot

Guruh yo'q. Bot har soat **06:00 dan 23:00 gacha** (Toshkent vaqti, kuniga 18 marta):
- ro'yxatdagi 6 kishiga **shaxsan** yozadi: «⏰ 07:00 · A-B nuqtani tashlang»;
- Fayzullaga **nazorat xabari** yuboradi: kim hali tashlamagan + 7 ta tugma. Tugma bosilsa ✅, odam ro'yxatdan chiqadi.
  Qolganlarga o'zingiz eslatasiz (ism ustiga bossangiz — o'sha odamga yozish ochiladi).

## Bir martalik ulanish (Telegram cheklovi)

Telegram bot odamga birinchi bo'lib yoza olmaydi. Har bir kishi **bir marta** botni ochib **Start** bosishi kerak:

👉 https://t.me/abreminder_bot

Kim ulansa, Fayzullaga «✅ <ism> botga ulandi» keladi. Ulanmaganlar nazorat xabarida «⚠️ Eslatma yetmadi» qatorida ko'rinadi.

## Ishga tushirish

1. Node.js 18+; `.env` da `BOT-TOKEN=...`.
2. ```powershell
   npm start
   ```
3. Fayzulla botda **Start** bosadi.

## Buyruqlar (faqat Fayzulla)

| Buyruq | Nima qiladi |
|---|---|
| `/royxat` | kim botga ulangan |
| `/hozir` | eslatmani darhol yuboradi (sinash uchun) |

## Muhim

- Bot faqat kompyuter (yoki server) yoniq va `npm start` ishlab turganda eslatadi.
- Soat boshidan 30 daqiqa ichida qayta yonsa — o'sha soat eslatmasini baribir yuboradi.
- Holat `data.json` da (kim ulangan, belgilar). O'chirilsa — hamma qayta Start bosishi kerak.
- Ro'yxat va soatlar — `src/core.mjs` boshida. Tekshiruv: `npm run verify`.

## Server (Render, bepul)

- Render bepul web servis `ab-reminder-bot` — `main` ga har push'da o'zi qayta deploy qiladi.
- Bepul servis 15 daqiqa jim tursa uxlaydi: kunduzi (05:30–23:15 Toshkent) bot o'z manziliga har 10 daqiqada
  so'rov yuborib uyg'oq turadi. Kechasi uxlaydi — Render'ning oyiga 750 soatlik bepul limiti boshqa servislarga
  ham qolishi uchun. Ertalab uni **cron-job.org** uyg'otadi: `*/10 5-23 * * *`, Asia/Tashkent → `/health` (Fayzulla hisobida).
  GitHub Actions (`.github/workflows/ping.yml`) — faqat zaxira: 2026-12-10 ertalab umuman ishlamagan.
- Server fayllari saqlanmaydi: kim ulangani va oxirgi eslatma — Fayzulla chatidagi qadalgan **📌 Bot xotirasi**
  xabarida. **Uni o'chirmang** (o'chsa — `BOSH_CHATLAR` dagilar qoladi, keyin ulanganlar qayta Start bosadi).
- Render sozlamalari: `BOT_TOKEN` (tokenni egasi o'zi kiritadi), `BOSH_CHATLAR` (birinchi ishga tushishdagi
  ulanganlar), `XOTIRA=telegram`.
- Uyg'onish kechiksa ham, soat boshidan 30 daqiqagacha shu soat eslatmasi yuboriladi.
- Bot bir vaqtda faqat bitta joyda ishlashi kerak — serverda yoqilganda noutbukdagini to'xtating.

## 📞 Qo'ng'iroq (Telegram hisobidan)

- Nazorat xabarida har belgilanmagan odam yonida **📞** tugmasi — Fayzulla bossa, qo'ng'iroqchi hisob o'sha odamga
  Telegram orqali qo'ng'iroq qiladi va ovozni eshittiradi; natija («✅ javob berdi», «❌ javob bermadi», «⏳ band»…)
  alohida xabar bo'lib keladi. Qo'ng'iroq — faqat bosilganda, avtomatik emas.
- Qo'ng'iroqchi: `qongiroq/xizmat.py` (Python, py-tgcalls + Telethon), faqat `127.0.0.1:8081` da; bot unga
  `QONGIROQ_URL` orqali murojaat qiladi. Serverda ikkalasi bitta Docker konteynerda (`Dockerfile`, `scripts/start.sh`).
- Sirlar: `TG_API_ID`, `TG_API_HASH` (my.telegram.org), `TG_SESSION` (`qongiroq/kirish.py` yozadi) — faqat `.env` /
  Render sozlamalarida. `TG_SESSION` bir vaqtda faqat BITTA joyda ishlatiladi (aks holda Telegram sessiyani o'chiradi).
- Qo'ng'iroqchi hisob cheklangan: har bir odam bilan **o'zaro kontakt** bo'lishi shart.
- Ovoz: `qongiroq/ovoz.pcm` — xom PCM s16le 48 kHz mono. Yangi ovozdan tayyorlash:
  `ffmpeg -i ovoz.ogg -f s16le -ar 48000 -ac 1 qongiroq/ovoz.pcm`
- Python muhiti (noutbukda): `py -m venv .venv` → `.venv\Scripts\pip install -r qongiroq/requirements.txt`.

## 👥 Guruh rejimi (A-B guruhdan o'qiladi)

- Ulash: botni guruhga qo'shib **admin** qiling (aks holda oddiy xabarlarni ko'rmaydi), keyin guruhda Fayzulla
  `/guruh` yozadi → egaga «✅ Guruh ulandi». Boshqa guruhga o'tish — o'sha guruhda yana `/guruh`.
- Bot guruhga **hech narsa yozmaydi**. Shaxsiy eslatmalar va nazorat xabari avvalgidek.
- Xabar A-B hisoblanadi: sana + kamida bitta vaqt oralig'i (yoki sanasiz 3+ vaqt qatori). H:00 dan keyin tashlangan
  A-B shu soat nazoratida o'zi ✅ bo'ladi. **H:45 dan keyin** tashlangan va oxirgi ishi keyingi soatgacha yozilgan A-B
  keyingi soatga ham hisoblanadi (12:50 da «…-13:00» — 12:00 ga ham, 13:00 ga ham). **23:00 istisno:** 22:00 dan keyin
  tashlangan A-B 23:00 gacha yozilgan bo'lsa — vaqtidan qat'i nazar 23:00 ga ham. Oldindan ✅ bo'lganga eslatma bormaydi. Tahrir — qayta tekshiriladi, soat esa
  birinchi tashlangan payt bo'yicha.
- Xato (sana, buzilgan vaqt, bo'shliq, ustma-ust, teskari oraliq, joriy soatgacha yozilmagan, ism yo'q) — o'sha odamga
  shaxsan; tuzatsa «✅ tuzatildi». Xatoli A-B ham «tashladi» hisoblanadi. Tekshiruv — `src/ab.mjs`.
- **H:15** da shu soat A-B tashlamaganlarga (ega ham) avtomatik qo'ng'iroq, soatiga bir marta; natija egaga bitta xabar.
  Oxirgisi **22:15** — 23:15 da avtomatik qo'ng'iroq yo'q (📞 tugmasi baribir ishlaydi).

## 📊 Samaradorlik hisoboti (kechqurun)

- **20:00, 20:30 … 23:00** — har yarim soatda guruhga hisobot tashlamaganlarga (Fayzulla ham) shaxsan:
  «📊 SAMARADORLIK HISOBOTI / 🌙 21:30 · guruhga tashlang» — A-B eslatmasidan (⏰) bir qarashda farq qiladi.
- Guruhdagi xabar hisobot hisoblanadi: ichida «KPI» yoki «Samaradorlik» (xato yozilgani — «Samadorlik» — ham) va A-B emas.
  Hisobot tekshirilmaydi — faqat «tashladi». 20:00 dan oldin tashlagan bo'lsa — eslatma umuman bormaydi.
- Egaga kuniga bitta nazorat xabari (20:00) — ✅/⬜ tugmalari bilan, guruhdan hisobot kelganda o'zi yangilanadi.
  **23:00** da egaga: «Hisobot tashlamagan: …» — keyin ega o'zi qo'ng'iroq qiladi. Bot hisobot uchun qo'ng'iroq qilmaydi.
