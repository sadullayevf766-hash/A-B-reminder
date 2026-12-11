# Holat
> **2026-12-10** · Bot Render bepul serverida; 10-dekabr 06:00 eslatmasi ketmadi (uyg'otish ishlamadi) → cron-job.org qo'shildi. Varaqa — `CLAUDE.md`.

## Hozir
- Server: https://ab-reminder-bot.onrender.com (Render `srv-dcchl5nlot8c73cv1m40`, frankfurt, free), deploy `dep-dcchm7k9v7es73crr9gg` → live.
- Xotira — egasi chatidagi «📌 Bot xotirasi» (`XOTIRA=telegram`); noutbuk `data.json` dan ko'chirildi: o'qib tekshirildi → oxirgi `2026-12-09 14`, 4/7 ulangan.
- Uyg'oq turish: kunduzi o'zi (`RENDER_EXTERNAL_URL/health` har 10 daq, 05:30–23:15), ertalab — cron-job.org `*/10 5-23 * * *` (Asia/Tashkent, 2026-12-10 07:15 da qo'shildi); zaxira — `ping.yml`.
- Faza-1: `npm run verify` → 21 pass, 0 fail. Mutatsiya: 8 ta himoya — har biri test bilan ushlangan.
- Faza-2 (server, 09:11 UTC): jurnal — `[holat] botga ulangan: 4/7 · xotira: 📌 Telegram`, `[uyg'oq] ...`; `/health` → 200 `{"ok":true,...}`.
  Noutbuk to'xtaguncha 3 ta `409 Conflict` (09:11:28–09:11:51), keyin xato yo'q.
- Noutbukdagi Faza-2 (13:39–13:45): /start, /hozir, tugma, bloklangan foydalanuvchi — ishladi.

## Saboqlar
- 2026-12-11 06:27 — bot ertalab uyg'onmadi (Render jurnali: 2026-12-10 19:58Z dan 01:27Z gacha bo'sh — cron-job.org so'rovi
  kelmagan, sababi cron-job.org tarixida ko'rilishi kerak); /health bilan qo'lda uyg'otildi → 06:00 eslatmasi 06:27 da ketdi,
  lekin shu soniyada 7 ta qo'ng'iroq «fetch failed» (xizmat hali yonmagan). Tuzatildi: qo'ng'iroq eslatmadan ≥15 daq va
  ishga tushgandan ≥1 daq keyin. Qoida: «vaqt keldimi» bilan birga «odamga vaqt berildimi» ham tekshiriladi.
- 2026-12-11 — jurnal: Muyassar 2026-12-10 20:00 dan botni bloklagan («bot was blocked by the user») — 14 yolg'on xatodan
  keyin bo'lishi mumkin; Gavharga qo'ng'iroq «PeerFlood» (kontakt o'zaro emas). Egasiga aytildi.
- 2026-12-10 — asosiy guruhda Muyassar A-B'iga 14 ta yolg'on «bo'sh» xatosi ketdi: «5.45 to 5.55», «6.00 7.00»
  ajratgichlari va sanadan keyingi ism tanilmagan (tekshiruv faqat 3 misolda sinalgan edi). Tuzatildi → faqat 2 haqiqiy
  bo'shliq. Qoida: yangi odamning birinchi A-B'si — misol sifatida test/ab.test.mjs ga qo'shiladi.

- 2026-12-10 — 06:00 eslatmasi ketmadi. Jurnal: instans 05:02 da (noma'lum so'rov) uyg'ondi, ~05:17 da uxladi
  (o'z-o'zini uyg'otish 05:30 dan); GitHub ping.yml 05:35–06:07 dagi 4 urinishdan birortasi servisni uyg'otmadi;
  07:00 da qo'lda so'rov → 07:01 da eslatma ketdi. Qoida: uyg'otish GitHub jadvaliga ishonmaydi — cron-job.org.

- 2026-12-10 — Telegram hisobidan qo'ng'iroq (qongiroq/, py-tgcalls 3.0.1 + Telethon 1.46): kirish ishladi,
  RequestCall → PeerFloodError («account is limited (spam-reported)») — o'zaro kontakt bo'lganda ham (kontakt.py →
  kontakt=True ozaro_kontakt=True). TUZATISH: bir necha daqiqadan keyin 4-urinish → qo'ng'iroq o'tdi
  ([3] Javob berildi, [4] Ovoz tugadi). Xulosa: o'zaro kontakt cheklovni chetlaydi, lekin kuchga kirishi kechikadi.
  Xato matnidagi «retrying will not help» bu holatda noto'g'ri chiqdi. Qoida: har odam bilan o'zaro kontakt.

- 2026-12-10 — 📞 qo'ng'iroq qurildi: qongiroq/xizmat.py (127.0.0.1:8081) + bot 📞 tugmasi. Noutbukda jonli:
  curl POST /qongiroq Fayzulla_Sadullayev → {"natija":"javob_berdi"} (15 s, xom PCM oxirigacha). verify → 27 pass + Py 4 OK;
  mutatsiya 4/4 ushlandi. Docker konteyner hali yig'ilmagan (noutbukda Docker yo'q) — Render'da tekshiriladi.

- 2026-12-10 — Render'da qo'ng'iroq yoqildi (Docker'siz: Node servis, Build `sh scripts/build.sh`, Start
  `sh scripts/start.sh`; mavjud servisda «Node» turini o'zgartirib bo'lmaydi). dep-dcd4chs0916s73bb92n0 live: Python 3.14.10,
  «Build successful», «[qongiroq] tayyor: id 9058366185», «botga ulangan: 6/7», xato/409 yo'q.
  Qoida: TG_SESSION endi serverda — noutbukda kirish/sinov/kontakt.py YURGIZILMAYDI (bir sessiya ikki joyda — o'chadi).

- 2026-12-10 — Guruh rejimi qurildi (src/ab.mjs + bot): /guruh, A-B → avtomatik ✅, xato shaxsan, tahrir,
  H:15 avtomatik qo'ng'iroq, 📌 xotirada guruh va joriy soat. Egasi misollari: Fayzulla → «6:40–7:00 bo'sh»,
  Javohir → 6"00 va «11: 00», Ozodbek → xatosiz. verify → 49 pass + Py 4 OK; mutatsiya 15/15. Jonli test guruhda — hali yo'q.

- 2026-12-10 — egasi: «HH:45 dan keyin tashlangan A-B keyingi soatga ham… oxirgi ishning nechchigacha yozilganiga
  bog'liq» → holat.keyingi (📌 da saqlanadi), nazorat chiqqanda qo'shiladi. verify → 50 pass + Py 4 OK; mutatsiya 5/5.

- 2026-12-10 13:36 — guruh rejimi Render'da (dep-dcd68ee8bjmc73bfb1e0 live). Test guruh /guruh → «✅ Guruh ulandi»;
  2 kishi A-B tashladi, xatolisiga xato shaxsan keldi (egasi). Jurnalda 13:36 dan keyin [xato] yo'q.
  14:00 dan keyin (egasi): tahrir → «tuzatildi» keldi; 14:15 dan keyin avtomatik qo'ng'iroq bo'ldi.

- 2026-12-10 — jonli (egasi): guruhda yo'q odamlarga qo'ng'iroq bormadi; rad etgan — «rad etdi» chiqdi; 6 kishi kontakt,
  hammasi Start bosgan. Egasi: «22:00-23:00 deb yozgan bo'lsa, 23:00 dan keyin xabar yubormasin» → 23:00 istisnosi,
  oldindan ✅ bo'lganga eslatma yo'q. verify → 55 pass + Py 4 OK; mutatsiya 3/3.

## Keyingi
1. 2026-12-11 06:00: cron-job.org uyg'otdi va eslatma ketdi — Render jurnali (05:00 atrofida instans start) + cron-job.org HISTORY.
2. Hali ulanmagan 1 kishi — `/royxat` bilan aniqlash (6/7 ulangan, 2026-12-10).

## Qarorlar
- 2026-12-11 — egasi: «23:15 va 23:17 da telefon qilibdi. 22:15 dan keyin telefon qilmasin» → QONGIROQ_OXIRGI_SOAT = 22.
- 2026-12-11 — egasi: samaradorlik hisoboti eslatmasi 20:00–23:00 har yarim soatda, nazorat xabari (1b), 23:00 dan keyin
  o'zi qo'ng'iroq qiladi (bot qilmaydi), ega ham eslatma oladi, hisobot tekshirilmaydi → `src/core.mjs` HISOBOT_*, `bot.mjs` hisobot*.
1. 2026-12-09 — egasi: «Guruhga emas… bot ularning o'zlariga yozib eslatib turishi kerak» → shaxsiy xabar.
2. 2026-12-09 — egasi: «Mehrigul ni Oqilbek deb o'zgartir, username ni o'zgartirma» → faqat `ism`.
3. 2026-12-09 — egasi: «Bepul ishlatamiz» → Render free + 📌 xotira + kechasi uxlaydi.
4. 2026-12-09 — egasi: «ochiq qilamiz, deploy bo'lgandan keyin private qilamiz» → repo vaqtincha public.

## Qamrov
| Bo'lim | Holat | Faza |
|---|---|---|
| Soatlik shaxsiy eslatma 06–23 | noutbukda jonli; serverda kutilmoqda (15:00) | Faza-1 |
| Egaga nazorat xabari, belgilash | jonli ishlagan (noutbuk) | Faza-2 |
| Ro'yxatga olish, /royxat, /hozir | jonli ishlagan (noutbuk) | Faza-2 |
| Server, 📌 xotira, /health | ishlayapti | Faza-2 |
| Ertalabki uyg'otish — cron-job.org | o'rnatildi, ertaga 06:00 da tekshiriladi | — |
| Zaxira uyg'otish — ping.yml | 10-dekabr ertalab ishlamagan (sababi ko'rilmagan: repo yopiq) | — |

## Ochiq savollar (egasiga)
1. Git muallif ismi `lobarrustamova494-art` — egasinikimi?

## Ochiq xavflar
- Repo yopiq bo'lsa, Render yangi push'ni deploy qila olmaydi (o'shanda vaqtincha ochish yoki Render GitHub ilovasiga ruxsat).
- Bepul reja: Render servisni o'zi qayta yoqishi mumkin — xotira 📌 da, belgilar tugmalardan; 30 daq ichida qayta yonsa shu soat takror yuborilmaydi.
- 750 soat — workspace'dagi 8 ta bepul servisga umumiy; bot ~530 soat/oy.
- «📌 Bot xotirasi» o'chirilsa — `BOSH_CHATLAR` dagi 4 kishi qoladi, keyin ulanganlar qayta Start bosadi.
