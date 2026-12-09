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
- Soat boshidan 10 daqiqa ichida qayta yonsa — o'sha soat eslatmasini baribir yuboradi.
- Holat `data.json` da (kim ulangan, belgilar). O'chirilsa — hamma qayta Start bosishi kerak.
- Ro'yxat va soatlar — `src/core.mjs` boshida. Tekshiruv: `npm run verify`.

## Server (Render)

- `render.yaml` — doim yoniq fon jarayoni (worker, Starter) + 1 GB disk (`/var/data`, unda `data.json`).
- Render'da kiritiladigan sozlamalar: `BOT_TOKEN` (BotFather tokeni), `BOSH_CHATLAR` (noutbukdagi ulanganlar — faqat birinchi ishga tushishda kerak).
- `main` ga har push — Render o'zi qayta deploy qiladi; `data.json` diskda qoladi.
- Bot bir vaqtda faqat bitta joyda ishlashi kerak — serverda yoqilganda noutbukdagini to'xtating.
