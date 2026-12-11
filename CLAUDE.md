# A-B nuqta bot

## A. LOYIHA VARAQASI

| Maydon | Qiymat |
|---|---|
| **Xato bo'lsa nima yo'qoladi** | eslatma kelmaydi yoki noto'g'ri odam belgilanadi (obro', ish tartibi) |
| **Hajmi** | kichik — bitta bot, 7 kishi, tashqi kutubxonasiz |
| **Tekshiruv buyrug'i** | to'liq va tez — `npm run verify` (~2 s) |
| **Ichida nima bor** | `node --test` (bot) + `scripts/pytest.mjs` → Python unittest (`qongiroq/test_*.py`); `.venv` yo'q bo'lsa — qizil |
| **Tekshiruv qayerda avtomat yuguradi** | aniqlanmagan — git va hooklar hali yo'q (HOLAT → ochiq savol) |
| **Runtime tekshiruvi qanday** | botda Start → `/hozir` → ulanganlarga eslatma, egaga nazorat xabari; tugma bosilsa ✅ |
| **Holat fayli** | `HOLAT.md`; saboqlar — `HOLAT.md` ichida |
| **Qamrov jadvali** | `HOLAT.md` dagi ro'yxat |
| **Chala ishlar** | `HOLAT.md` ichida |
| **Dizayn namunasi** | interfeys yo'q — xabar matni `src/core.mjs` → `xabarMatni` |
| **Xavfli amallar** | 6 kishiga xabar yuborish (jonli sinov), tokenni oshkor qilish |
| **Xavfsizlik — muhim qismlar** | faqat ega belgilaydi (`egami`: username yoki saqlangan id) |
| **Kutubxona auditi** | kerak emas — tashqi kutubxona yo'q |
| **Jonli serverlar** | Render bepul web servis `ab-reminder-bot` (frankfurt); repo github.com/sadullayevf766-hash/A-B-reminder; uyg'otish — cron-job.org (`*/10 5-23 * * *`, Asia/Tashkent), zaxira — `ping.yml` |
| **Kuzatuv va kim javob beradi** | konsol jurnali (`[xato] ...`); javob — Fayzulla |
| **Beqaror testlar** | yo'q |
| **Deploy qachon** | `main` ga push → Render o'zi deploy qiladi (autoDeploy); push — egasi ruxsati bilan |
| **Commit sarlavhasi** | `F<n> · Faza-…` |
| **Oxirgi yashil sana** | 2026-12-11 — `npm run verify` → 70 pass + Python 4 OK |

## C. QOIDALAR
- Token faqat `.env` da (`BOT-TOKEN`), kodga yozilmaydi; `.env` va `data.json` — `.gitignore` da.
- Vaqt — doim `Asia/Tashkent` (`src/core.mjs` → `MINTAQA`), server mintaqasiga bog'liq emas.
- Ro'yxat, soatlar, ega — faqat `src/core.mjs` boshida.
- Bepul reja (egasi qarori, 2026-12-09): fayl saqlanmaydi — xotira egasi chatidagi 📌 xabarda (`XOTIRA=telegram`), belgilar nazorat xabarining tugmalaridan tiklanadi. Kunduzi (05:30–23:30) o'zini o'zi uyg'otadi, ertalab — cron-job.org (GitHub jadvaliga ishonilmaydi: 2026-12-10 ishlamagan); kechasi uxlaydi: workspace'da 7 ta boshqa bepul servis bor, 750 soat umumiy.
- Bot faqat BITTA joyda yuradi: ikki nusxa bir tokenda `getUpdates` qilsa, Telegram 409 beradi. Serverga o'tganda noutbukdagi to'xtatiladi.
- Guruh rejimi (egasi, 2026-12-10): bot guruhga yozmaydi, A-B'ni o'qib ✅ qo'yadi; xato — shaxsan; H:15 da tashlamaganlarga avtomatik qo'ng'iroq (ega ham), oxirgisi 22:15 — 23:15 da yo'q (egasi, 2026-12-11). Bo'shliq ham xato.
- Qo'ng'iroq: 📞 bosilganda yoki guruh rejimida H:15 da; `TG_SESSION` bir vaqtda bitta joyda; har odam bilan o'zaro kontakt.
- Eslatma — har kishiga shaxsan, egaga — nazorat xabari (2026-12-09); har kishi botga bir marta Start bosadi. Guruhga bot yozmaydi (2026-12-10).
- Samaradorlik hisoboti (egasi, 2026-12-11): 20:00–23:00 har 30 daq tashlamaganlarga (ega ham) 📊 eslatma; guruhdan «KPI»/«Samaradorlik» bilan taniladi, tekshirilmaydi; egaga nazorat + 23:00 da kim tashlamagani; qo'ng'iroq yo'q.
- A-B soati: H:00 dan keyin tashlangani — shu soatga; H:45 dan keyin va oxirgi ishi (H+1):00 gacha yozilgani — keyingi soatga ham; 22:00 dagi «…-23:00» — 23:00 ga vaqtidan qat'i nazar; oldindan ✅ bo'lganga eslatma yo'q (egasi, 2026-12-10).
