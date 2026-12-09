# Holat
> **2026-12-09** · Bot Render bepul serverida ishlayapti (14:11 Toshkent dan), noutbukdagi to'xtatildi. Varaqa — `CLAUDE.md`.

## Hozir
- Server: https://ab-reminder-bot.onrender.com (Render `srv-dcchl5nlot8c73cv1m40`, frankfurt, free), deploy `dep-dcchm7k9v7es73crr9gg` → live.
- Xotira — egasi chatidagi «📌 Bot xotirasi» (`XOTIRA=telegram`); noutbuk `data.json` dan ko'chirildi: o'qib tekshirildi → oxirgi `2026-12-09 14`, 4/7 ulangan.
- Uyg'oq turish: kunduzi o'zi (`RENDER_EXTERNAL_URL/health` har 10 daq, 05:30–23:15), ertalab va har soat — `.github/workflows/ping.yml`.
- Faza-1: `npm run verify` → 21 pass, 0 fail. Mutatsiya: 8 ta himoya — har biri test bilan ushlangan.
- Faza-2 (server, 09:11 UTC): jurnal — `[holat] botga ulangan: 4/7 · xotira: 📌 Telegram`, `[uyg'oq] ...`; `/health` → 200 `{"ok":true,...}`.
  Noutbuk to'xtaguncha 3 ta `409 Conflict` (09:11:28–09:11:51), keyin xato yo'q.
- Noutbukdagi Faza-2 (13:39–13:45): /start, /hozir, tugma, bloklangan foydalanuvchi — ishladi.

## Keyingi
1. 15:00 avtomatik eslatma serverdan kelganini tekshirish (jurnal + egasi Telegram'da).
2. Ertaga 06:00: ertalabki uyg'otish ishlaganini tekshirish (GitHub Actions jurnali, Render jurnali).
3. Oqilbek (@mehrigulbahodirovna), Javohir, Ozodbek Start bosadi; Farruhjon blokdan chiqaradi.

## Qarorlar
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
| Ertalabki uyg'otish (ping.yml) | sinalmagan | — |

## Ochiq savollar (egasiga)
1. Git muallif ismi `lobarrustamova494-art` — egasinikimi?

## Ochiq xavflar
- Repo yopiq bo'lsa, Render yangi push'ni deploy qila olmaydi (o'shanda vaqtincha ochish yoki Render GitHub ilovasiga ruxsat).
- Bepul reja: Render servisni o'zi qayta yoqishi mumkin — xotira 📌 da, belgilar tugmalardan; 30 daq ichida qayta yonsa shu soat takror yuborilmaydi.
- 750 soat — workspace'dagi 8 ta bepul servisga umumiy; bot ~530 soat/oy.
- «📌 Bot xotirasi» o'chirilsa — `BOSH_CHATLAR` dagi 4 kishi qoladi, keyin ulanganlar qayta Start bosadi.
