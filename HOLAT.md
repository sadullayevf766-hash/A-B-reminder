# Holat
> **2026-12-09** · Bot noutbukda ishlayapti (13:38 dan), jonli sinovdan o'tdi, 3/7 ulangan. Varaqa — `CLAUDE.md`.

## Hozir
- `src/core.mjs` — ro'yxat, vaqt (06–23, Toshkent), matnlar, tugmalar.
- `src/bot.mjs` — long polling; `/start` (ro'yxatga olish), `/royxat`, `/hozir`; har kishiga shaxsiy eslatma; egaga nazorat xabari + tugmalar; `data.json`.
- Faza-1: `npm run verify` → 13 pass, 0 fail. Musbat nazorat: 5 ta himoya ataylab buzildi — har biri test bilan ushlandi.
- Faza-2 (jonli, 13:39–13:45): Start → ulandi; `/hozir` → nazorat xabari keldi, Muyassarga eslatma bordi; Farruhjonga — «bot was blocked» (u botni bloklagan), ⚠️ da ko'rindi; tugma bosish ishladi.
- Noutbuk interneti beqaror (13:44 da ketma-ket «fetch failed»): tarmoq xatosida 3 urinish, 40 s kutish chegarasi, tahrir yiqilsa belgi bekor, kechikkan tugma javobi — zararsiz.
- Token: `getMe` → `@abreminder_bot`.

## Keyingi
1. Oqilbek (@mehrigulbahodirovna), Gavhar, Javohir, Ozodbek Start bosadi; Farruhjon blokdan chiqaradi.
2. Birinchi avtomatik soatlik eslatma (14:00) jurnalda tekshiriladi.
3. Bot qayerda 24/7 ishlashini hal qilish.

## Qarorlar
1. 2026-12-09 — egasi: «Guruhga emas… bot ularning o'zlariga yozib eslatib turishi kerak» → guruh olib tashlandi, shaxsiy xabar.

## Qamrov
| Bo'lim | Holat | Faza |
|---|---|---|
| Soatlik shaxsiy eslatma 06–23 | qurilgan | Faza-1 |
| Egaga nazorat xabari, belgilash | qurilgan | Faza-1 |
| Ro'yxatga olish (/start), /royxat, /hozir | qurilgan | Faza-1 |
| Jonli Telegram | ishlaydi (/start, /hozir, tugma) | Faza-2 |
| Avtomatik soatlik yuborish | jonli kutilmoqda (14:00) | Faza-1 |

## Ochiq savollar (egasiga)
1. Bot qayerda yuradi: noutbuk yoki server?
2. Git kerakmi?

## Ochiq xavflar
- Kompyuter o'chsa — eslatma ketmaydi.
- Kimdir Start bosmasa yoki username o'zgartirsa — unga eslatma bormaydi (nazorat xabarida ⚠️ bilan ko'rinadi).
