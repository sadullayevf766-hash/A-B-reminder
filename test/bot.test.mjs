import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ODAMLAR, toshkentVaqti, eslatmaKaliti, egami, odamIndeksi, eslatmaMatni, xabarMatni, tugmalar,
  bosilganIndeks, buyruq,
} from '../src/core.mjs';
import { botYarat, telegramApi, boshHolat } from '../src/bot.mjs';

// Toshkent = UTC+5
const tosh = (sana, soat, daqiqa) => new Date(`${sana}T${String(soat).padStart(2, '0')}:${String(daqiqa).padStart(2, '0')}:00+05:00`);

test('Toshkent vaqti UTC+5', () => {
  assert.deepEqual(toshkentVaqti(new Date('2026-12-09T02:03:00Z')), { sana: '2026-12-09', soat: 7, daqiqa: 3 });
  assert.deepEqual(toshkentVaqti(new Date('2026-12-09T19:30:00Z')), { sana: '2026-12-10', soat: 0, daqiqa: 30 });
});

test('eslatma: 06:00 dan 23:00 gacha, har soat bir marta', () => {
  assert.equal(eslatmaKaliti(tosh('2026-12-09', 5, 59), null), null);
  assert.equal(eslatmaKaliti(tosh('2026-12-09', 6, 0), null), '2026-12-09 06');
  assert.equal(eslatmaKaliti(tosh('2026-12-09', 6, 1), '2026-12-09 06'), null);
  assert.equal(eslatmaKaliti(tosh('2026-12-09', 6, 29), null), '2026-12-09 06'); // kech uyg'onsa ham
  assert.equal(eslatmaKaliti(tosh('2026-12-09', 6, 30), null), null);
  assert.equal(eslatmaKaliti(tosh('2026-12-09', 23, 0), '2026-12-09 22'), '2026-12-09 23');
  assert.equal(eslatmaKaliti(tosh('2026-12-10', 0, 0), '2026-12-09 23'), null);
  let kalit = null; let soni = 0;
  for (let m = 0; m < 24 * 60; m++) {
    const k = eslatmaKaliti(new Date(tosh('2026-12-09', 0, 0).getTime() + m * 60000), kalit);
    if (k) { kalit = k; soni++; }
  }
  assert.equal(soni, 18);
});

test('ega va ro\'yxat: username katta-kichik harf farqsiz', () => {
  assert.equal(egami({ id: 1, username: 'fayzulla_sadullayev' }, null), true);
  assert.equal(egami({ id: 5, username: 'boshqa' }, 5), true);
  assert.equal(egami({ id: 2, username: 'Farruhjon_mvp' }, 5), false);
  assert.equal(egami(undefined, 5), false);
  assert.equal(odamIndeksi('MEHRIGULBAHODIROVNA'), 1);
  assert.equal(odamIndeksi('mirgasimov_ozodbek'), 6);
  assert.equal(odamIndeksi('begona'), -1);
  assert.equal(odamIndeksi(undefined), -1);
});

test('matnlar: eslatma va nazorat xabari', () => {
  assert.equal(eslatmaMatni(7), '⏰ 07:00 · A-B nuqtani tashlang');
  const b = ODAMLAR.map(() => false);
  const t0 = xabarMatni(7, b);
  assert.match(t0, /^📋 07:00 · A-B nuqta/);
  for (const o of ODAMLAR) assert.ok(t0.includes(`@${o.u}`));
  assert.match(t0, /✅ 0\/7$/);
  b[1] = true;
  const t1 = xabarMatni(7, b, [3, 5]);
  assert.ok(!t1.includes('@mehrigulbahodirovna'));
  assert.match(t1, /✅ 1\/7\n⚠️ Eslatma yetmadi: Farruhjon, Javohir$/);
  assert.match(xabarMatni(23, ODAMLAR.map(() => true)), /7\/7 — hammasi tashladi$/);
});

test('tugmalar: 7 ta, 2 tadan qator', () => {
  const k = tugmalar(ODAMLAR.map((_, i) => i === 0)).inline_keyboard;
  assert.deepEqual(k.map((q) => q.length), [2, 2, 2, 1]);
  assert.equal(k[0][0].text, '✅ Fayzulla');
  assert.equal(k[0][1].text, '⬜ Oqilbek');
  assert.equal(k[3][0].callback_data, 't:6');
});

test('bosilganIndeks va buyruq tahlili', () => {
  assert.equal(bosilganIndeks('t:3'), 3);
  assert.equal(bosilganIndeks('t:7'), null);
  assert.equal(bosilganIndeks(undefined), null);
  assert.equal(buyruq('/hozir'), 'hozir');
  assert.equal(buyruq('/Start@AbBot'), 'start');
  assert.equal(buyruq('salom /hozir'), null);
});

// ---------- Bot oqimi: soxta Telegram bilan ----------
function sinovBot(vaqt, { yiqiladi = [] } = {}) {
  const chaqiruvlar = [];
  let msgId = 100;
  const api = async (method, p) => {
    chaqiruvlar.push({ method, p });
    if (method === 'sendMessage' && yiqiladi.includes(p.chat_id)) {
      const e = new Error('sendMessage: Forbidden: bot was blocked by the user');
      e.description = 'Forbidden: bot was blocked by the user';
      throw e;
    }
    if (method === 'sendMessage') return { message_id: ++msgId };
    return true;
  };
  let saqlangan = null;
  const ombor = { oqi: boshHolat, yoz: (h) => { saqlangan = structuredClone(h); } };
  const soat = { v: vaqt };
  const xatolar = [];
  const bot = botYarat({ api, ombor, hozir: () => soat.v, log: { error: (x) => xatolar.push(x) } });
  return { bot, chaqiruvlar, soat, xatolar, saqlangan: () => saqlangan };
}

// shaxsiy suhbatda chat.id = user.id
const odam = (i) => ({ id: 1000 + i, username: ODAMLAR[i].u });
const shaxsiy = (i, text, uid = 1) => ({ update_id: uid, message: { text, chat: { id: 1000 + i, type: 'private' }, from: odam(i) } });
const EGA = odam(0);

test('oqim: /start ro\'yxatga oladi, begona rad etiladi, guruh e\'tiborsiz', async () => {
  const s = sinovBot(tosh('2026-12-09', 12, 30));
  await s.bot.yangilanish(shaxsiy(0, '/start'));
  assert.equal(s.bot.holat().egaId, 1000);
  assert.equal(s.bot.holat().chatlar.fayzulla_sadullayev, 1000);

  s.chaqiruvlar.length = 0;
  await s.bot.yangilanish(shaxsiy(2, '/start'));
  assert.equal(s.bot.holat().chatlar.aslanova_gavhar, 1002);
  assert.deepEqual(s.chaqiruvlar.map((c) => [c.p.chat_id, c.p.text]), [
    [1002, '✅ Ulandingiz · har soat 06:00–23:00 eslatma keladi'],
    [1000, '✅ Gavhar botga ulandi'],
  ]);
  // qayta /start — egaga takror xabar yo'q
  s.chaqiruvlar.length = 0;
  await s.bot.yangilanish(shaxsiy(2, '/start'));
  assert.equal(s.chaqiruvlar.length, 1);

  // ro'yxatda yo'q odam
  s.chaqiruvlar.length = 0;
  await s.bot.yangilanish({ update_id: 9, message: { text: '/start', chat: { id: 77, type: 'private' }, from: { id: 77, username: 'begona' } } });
  assert.equal(s.chaqiruvlar[0].p.text, "Siz ro'yxatda yo'qsiz.");
  assert.equal(s.bot.holat().chatlar.begona, undefined);

  // guruhdagi buyruq — javob yo'q
  s.chaqiruvlar.length = 0;
  await s.bot.yangilanish({ update_id: 10, message: { text: '/hozir', chat: { id: -5, type: 'group' }, from: EGA } });
  assert.equal(s.chaqiruvlar.length, 0);

  // begona /hozir, /royxat — javob yo'q
  await s.bot.yangilanish(shaxsiy(2, '/hozir'));
  await s.bot.yangilanish(shaxsiy(2, '/royxat'));
  assert.equal(s.chaqiruvlar.length, 0);

  // ega /royxat
  await s.bot.yangilanish(shaxsiy(0, '/royxat'));
  assert.match(s.chaqiruvlar[0].p.text, /✅ Fayzulla[\s\S]*⬜ Oqilbek[\s\S]*✅ Gavhar[\s\S]*Ulangan: 2\/7$/);
});

test('oqim: soatlik eslatma har kishiga shaxsan, egaga nazorat xabari, belgilash', async () => {
  const s = sinovBot(tosh('2026-12-09', 6, 0), { yiqiladi: [1004] });
  for (let i = 0; i < ODAMLAR.length; i++) if (i !== 3) await s.bot.yangilanish(shaxsiy(i, '/start', i));
  // 3 — Farruhjon /start bosmagan, 4 — Muyassar botni bloklagan
  s.chaqiruvlar.length = 0;
  s.xatolar.length = 0;

  assert.equal(await s.bot.vaqtniTekshir(), true);
  assert.equal(await s.bot.vaqtniTekshir(), false); // shu soatda takror yo'q

  const yuborish = s.chaqiruvlar.filter((c) => c.method === 'sendMessage');
  const eslatmalar = yuborish.filter((c) => c.p.text === '⏰ 06:00 · A-B nuqtani tashlang');
  assert.deepEqual(eslatmalar.map((c) => c.p.chat_id), [1001, 1002, 1004, 1005, 1006]); // egaga alohida eslatma yo'q
  const nazorat = yuborish.filter((c) => c.p.reply_markup);
  assert.equal(nazorat.length, 1);
  assert.equal(nazorat[0].p.chat_id, 1000);
  assert.match(nazorat[0].p.text, /⚠️ Eslatma yetmadi: Farruhjon, Muyassar$/);
  assert.equal(s.xatolar.length, 1); // bloklangan — jurnalga

  const msgId = Number(Object.keys(s.bot.holat().xabarlar)[0]);
  const bos = (from, data, id = 'q') => s.bot.yangilanish({ update_id: 50, callback_query: { id, from, data, message: { message_id: msgId, chat: { id: 1000 } } } });

  // begona bosolmaydi
  s.chaqiruvlar.length = 0;
  await bos(odam(2), 't:2');
  assert.equal(s.bot.holat().xabarlar[msgId].belgi[2], false);
  assert.equal(s.chaqiruvlar[0].p.text, 'Faqat Fayzulla belgilaydi');

  // ega bosadi — belgilanadi, xabar yangilanadi, ogohlantirish saqlanadi
  s.chaqiruvlar.length = 0;
  await bos(EGA, 't:2');
  assert.equal(s.bot.holat().xabarlar[msgId].belgi[2], true);
  const tahrir = s.chaqiruvlar.find((c) => c.method === 'editMessageText');
  assert.ok(!tahrir.p.text.includes('@Aslanova_Gavhar'));
  assert.match(tahrir.p.text, /✅ 1\/7\n⚠️ Eslatma yetmadi: Farruhjon, Muyassar$/);
  assert.equal(s.saqlangan().xabarlar[msgId].belgi[2], true);

  // qayta bosish — bekor
  await bos(EGA, 't:2');
  assert.equal(s.bot.holat().xabarlar[msgId].belgi[2], false);

  // eskirgan xabar
  s.chaqiruvlar.length = 0;
  await s.bot.yangilanish({ update_id: 60, callback_query: { id: 'z', from: EGA, data: 't:0', message: { message_id: 9999, chat: { id: 1000 } } } });
  assert.equal(s.chaqiruvlar[0].p.text, 'Bu eslatma eskirgan');

  // keyingi soat — yana; tunda — yo'q
  s.soat.v = tosh('2026-12-09', 7, 0);
  assert.equal(await s.bot.vaqtniTekshir(), true);
  s.soat.v = tosh('2026-12-09', 23, 30);
  assert.equal(await s.bot.vaqtniTekshir(), false);
  s.soat.v = tosh('2026-12-10', 5, 0);
  assert.equal(await s.bot.vaqtniTekshir(), false);
});

test('oqim: ega ulanmagan bo\'lsa ham boshqalarga eslatma ketadi', async () => {
  const s = sinovBot(tosh('2026-12-09', 9, 0));
  await s.bot.yangilanish(shaxsiy(1, '/start'));
  s.chaqiruvlar.length = 0;
  await s.bot.vaqtniTekshir();
  assert.deepEqual(s.chaqiruvlar.map((c) => c.p.chat_id), [1001]);
  assert.match(s.xatolar[0], /ega botga \/start bosmagan/);
});

test('oqim: /hozir darhol yuboradi; 3 kundan eski xabarlar tozalanadi', async () => {
  const s = sinovBot(tosh('2026-12-09', 14, 37));
  await s.bot.yangilanish(shaxsiy(0, '/start'));
  await s.bot.yangilanish(shaxsiy(0, '/hozir'));
  const n = s.chaqiruvlar.filter((c) => c.p.reply_markup);
  assert.equal(n.length, 1);
  assert.match(n[0].p.text, /^📋 14:00/);
  s.soat.v = tosh('2026-12-13', 6, 0);
  await s.bot.vaqtniTekshir();
  assert.equal(Object.keys(s.bot.holat().xabarlar).length, 1);
});

test('telegramApi: xato javobni Error qiladi', async () => {
  const api = telegramApi('T', async () => ({ json: async () => ({ ok: false, description: 'Bad Request: chat not found' }) }));
  await assert.rejects(api('sendMessage', {}), /chat not found/);
  const api2 = telegramApi('T', async (url) => ({ json: async () => ({ ok: true, result: url }) }));
  assert.equal(await api2('getMe'), 'https://api.telegram.org/botT/getMe');
});

test('oqim: internet uzilsa belgi bekor bo\'ladi; kechikkan javob zararsiz', async () => {
  const chaqiruvlar = [];
  let rejim = 'oddiy';
  const api = async (method, p) => {
    chaqiruvlar.push({ method, p });
    if (rejim === 'uzildi' && method === 'editMessageText') throw new Error('fetch failed');
    if (rejim === 'kech' && method === 'answerCallbackQuery') {
      const e = new Error('answerCallbackQuery: Bad Request: query is too old and response timeout expired or query ID is invalid');
      e.description = 'Bad Request: query is too old and response timeout expired or query ID is invalid';
      throw e;
    }
    return method === 'sendMessage' ? { message_id: 500 } : true;
  };
  const xatolar = [];
  const bot = botYarat({ api, ombor: { oqi: boshHolat, yoz: () => {} }, hozir: () => tosh('2026-12-09', 10, 0), log: { error: (x) => xatolar.push(x) } });
  await bot.yangilanish(shaxsiy(0, '/start'));
  await bot.vaqtniTekshir();
  const bos = () => bot.yangilanish({ update_id: 70, callback_query: { id: 'q', from: EGA, data: 't:1', message: { message_id: 500, chat: { id: 1000 } } } });

  rejim = 'uzildi';
  await bos();
  assert.equal(bot.holat().xabarlar[500].belgi[1], false); // bekor qilindi
  assert.equal(xatolar.length, 1);

  rejim = 'kech';
  await bos();
  assert.equal(bot.holat().xabarlar[500].belgi[1], true); // belgi qo'yildi
  assert.equal(xatolar.length, 1); // yangi xato yo'q
});

test('telegramApi: tarmoq xatosida qayta urinadi, Telegram rad etsa — yo\'q', async () => {
  let n = 0;
  const api = telegramApi('T', async () => { n++; if (n < 3) throw new Error('fetch failed'); return { json: async () => ({ ok: true, result: 'ok' }) }; }, { oraliqMs: 1 });
  assert.equal(await api('getMe'), 'ok');
  assert.equal(n, 3);

  let m = 0;
  const api2 = telegramApi('T', async () => { m++; throw new Error('fetch failed'); }, { oraliqMs: 1 });
  await assert.rejects(api2('getMe'), /fetch failed/);
  assert.equal(m, 3);

  let k = 0;
  const api3 = telegramApi('T', async () => { k++; return { json: async () => ({ ok: false, description: 'Forbidden: bot was blocked by the user' }) }; }, { oraliqMs: 1 });
  await assert.rejects(api3('sendMessage'), /blocked/);
  assert.equal(k, 1);
});

test('server: BOSH_CHATLAR dan boshlang\'ich holat, sog\'liq', async () => {
  const { boshlangichHolat, sogliq, faylOmbor } = await import('../src/bot.mjs');
  const h = boshlangichHolat('{"Fayzulla_Sadullayev": 1000, "MuyassarBahodirova": 1004}');
  assert.deepEqual(h.chatlar, { fayzulla_sadullayev: 1000, muyassarbahodirova: 1004 });
  assert.equal(h.egaId, 1000);
  assert.deepEqual(boshlangichHolat(undefined), boshHolat());
  assert.throws(() => boshlangichHolat('{"begona": 5}'), /noto'g'ri/);
  assert.throws(() => boshlangichHolat('{"Farruhjon_mvp": "5"}'), /noto'g'ri/);
  // fayl bo'lmasa — boshlang'ich holat ishlatiladi
  const om = faylOmbor('D:/yoq/papka/data.json', () => h);
  assert.equal(om.oqi().chatlar.muyassarbahodirova, 1004);

  assert.equal(sogliq(200_000, 100_000, h).ok, true);
  assert.equal(sogliq(300_000, 100_000, h).ok, false);
  assert.equal(sogliq(300_000, 100_000, h).ulangan, 2);
});

// ---------- Bepul server: Telegram 📌 xotira va xabardan tiklash ----------
import { xabardanTiklash, xotiraMatni, xotiraOqi } from '../src/core.mjs';
import { telegramOmbor } from '../src/bot.mjs';

test('xabardanTiklash: matn va tugmalardan belgi, soat, yetmadi', () => {
  const belgi = ODAMLAR.map((_, i) => i === 2 || i === 5);
  const msg = { text: xabarMatni(14, belgi, [3, 6]), reply_markup: tugmalar(belgi) };
  assert.deepEqual(xabardanTiklash(msg), { soat: 14, belgi, yetmadi: [3, 6] });
  assert.equal(xabardanTiklash({ text: 'salom' }), null);
  assert.equal(xabardanTiklash(undefined), null);
});

test('xotira: matnga yozish va qayta o\'qish', () => {
  const h = { oxirgiKalit: '2026-12-09 14', egaId: 1000, chatlar: { fayzulla_sadullayev: 1000, aslanova_gavhar: 1002 }, guruhId: null, joriy: null, keyingi: null, oxirgiHisobot: null, hisobot: null };
  const m = xotiraMatni(h);
  assert.ok(m.startsWith('📌 Bot xotirasi'));
  assert.deepEqual(xotiraOqi(m), h);
  const bosh = { oxirgiKalit: null, egaId: null, chatlar: {}, guruhId: null, joriy: null, keyingi: null, oxirgiHisobot: null, hisobot: null };
  assert.deepEqual(xotiraOqi(xotiraMatni(bosh)), bosh);
  // guruh va joriy soat nazorati ham saqlanadi
  const g = { ...h, guruhId: -1001234, joriy: { kalit: '2026-12-10 12', soat: 12, msgId: 900, belgi: [true, false, true, false, false, false, true], yetmadi: [3, 5], qongiroq: true } };
  assert.deepEqual(xotiraOqi(xotiraMatni(g)), g);
  const g2 = { ...g, joriy: { ...g.joriy, msgId: null, yetmadi: [], qongiroq: false }, keyingi: { kalit: '2026-12-10 13', belgi: [false, true, false, false, false, false, false] } };
  assert.deepEqual(xotiraOqi(xotiraMatni(g2)), g2);
  // samaradorlik hisoboti nazorati ham saqlanadi
  const g3 = { ...g2, oxirgiHisobot: '2026-12-10 21:30', hisobot: { sana: '2026-12-10', msgId: 950, belgi: [false, true, false, false, true, false, false], yetmadi: [4] } };
  assert.deepEqual(xotiraOqi(xotiraMatni(g3)), g3);
  const g4 = { ...g3, hisobot: { ...g3.hisobot, msgId: null, yetmadi: [] } };
  assert.deepEqual(xotiraOqi(xotiraMatni(g4)), g4);
  assert.equal(xotiraOqi('boshqa matn'), null);
  assert.deepEqual(xotiraOqi('📌 Bot xotirasi\nbegona 5\nfarruhjon_mvp 1003').chatlar, { farruhjon_mvp: 1003 });
});

function soxtaTelegram({ qadalgan = null, getChatYiqiladi = false } = {}) {
  const chaqiruvlar = [];
  let id = 900;
  const xabarlar = {};
  const api = async (method, p) => {
    chaqiruvlar.push({ method, p });
    if (method === 'getChat') {
      if (getChatYiqiladi) throw new Error('fetch failed');
      return qadalgan ? { id: p.chat_id, pinned_message: qadalgan } : { id: p.chat_id };
    }
    if (method === 'sendMessage') { xabarlar[++id] = p.text; return { message_id: id }; }
    if (method === 'editMessageText') {
      if (!(p.message_id in xabarlar) && p.message_id !== qadalgan?.message_id) {
        const e = new Error('editMessageText: Bad Request: message to edit not found');
        e.description = 'Bad Request: message to edit not found';
        throw e;
      }
      xabarlar[p.message_id] = p.text;
      return true;
    }
    return true;
  };
  return { api, chaqiruvlar, xabarlar };
}

test('telegramOmbor: 📌 yo\'q — BOSH_CHATLAR, birinchi yozishda yaratib qadaydi', async () => {
  const { boshlangichHolat } = await import('../src/bot.mjs');
  const t = soxtaTelegram();
  const om = await telegramOmbor(t.api, () => boshlangichHolat('{"Fayzulla_Sadullayev":1000,"Aslanova_Gavhar":1002}'), { error: () => {} });
  assert.deepEqual(om.oqi().chatlar, { fayzulla_sadullayev: 1000, aslanova_gavhar: 1002 });
  await om.yoz(om.oqi());
  assert.deepEqual(t.chaqiruvlar.map((c) => c.method), ['getChat', 'sendMessage', 'pinChatMessage']);
  assert.equal(t.chaqiruvlar[1].p.chat_id, 1000);
  // o'zgarmagan — hech narsa yuborilmaydi
  await om.yoz(om.oqi());
  assert.equal(t.chaqiruvlar.length, 3);
  // o'zgardi — tahrir
  await om.yoz({ ...om.oqi(), oxirgiKalit: '2026-12-09 15' });
  assert.equal(t.chaqiruvlar[3].method, 'editMessageText');
  assert.match(t.chaqiruvlar[3].p.text, /soat 2026-12-09 15/);
});

test('telegramOmbor: 📌 bor — undan o\'qiydi (yangi ulanganlar va oxirgi soat saqlanadi)', async () => {
  const { boshlangichHolat } = await import('../src/bot.mjs');
  const qadalgan = { message_id: 77, from: { is_bot: true }, text: '📌 Bot xotirasi\nsoat 2026-12-09 14\nega 1000\nfayzulla_sadullayev 1000\njovohirjabborov 1005' };
  const t = soxtaTelegram({ qadalgan });
  const om = await telegramOmbor(t.api, () => boshlangichHolat('{"Fayzulla_Sadullayev":1000,"Aslanova_Gavhar":1002}'), { error: () => {} });
  assert.deepEqual(om.oqi().chatlar, { fayzulla_sadullayev: 1000, aslanova_gavhar: 1002, jovohirjabborov: 1005 });
  assert.equal(om.oqi().oxirgiKalit, '2026-12-09 14');
  await om.yoz(om.oqi());
  assert.equal(t.chaqiruvlar[1].method, 'editMessageText');
  assert.equal(t.chaqiruvlar[1].p.message_id, 77);

  // odam yozgan (bot emas) qadalgan xabar — e'tiborsiz
  const t2 = soxtaTelegram({ qadalgan: { ...qadalgan, from: { is_bot: false } } });
  const om2 = await telegramOmbor(t2.api, () => boshlangichHolat('{"Fayzulla_Sadullayev":1000}'), { error: () => {} });
  assert.equal(om2.oqi().oxirgiKalit, null);
});

test('telegramOmbor: 📌 o\'chirilgan bo\'lsa yangisini yaratadi; getChat yiqilsa BOSH_CHATLAR', async () => {
  const { boshlangichHolat } = await import('../src/bot.mjs');
  const qadalgan = { message_id: 55, from: { is_bot: true }, text: '📌 Bot xotirasi\nsoat -\nega 1000\nfayzulla_sadullayev 1000' };
  const t = soxtaTelegram({ qadalgan });
  const om = await telegramOmbor(t.api, () => boshlangichHolat('{"Fayzulla_Sadullayev":1000}'), { error: () => {} });
  qadalgan.message_id = 56; // soxta: 55 endi topilmaydi
  await om.yoz({ ...om.oqi(), oxirgiKalit: '2026-12-09 16' });
  assert.deepEqual(t.chaqiruvlar.slice(1).map((c) => c.method), ['editMessageText', 'sendMessage', 'pinChatMessage']);

  const xatolar = [];
  const t3 = soxtaTelegram({ getChatYiqiladi: true });
  const om3 = await telegramOmbor(t3.api, () => boshlangichHolat('{"Fayzulla_Sadullayev":1000}'), { error: (x) => xatolar.push(x) });
  assert.deepEqual(om3.oqi().chatlar, { fayzulla_sadullayev: 1000 });
  assert.equal(xatolar.length, 1);

  await assert.rejects(telegramOmbor(t3.api, () => boshlangichHolat('{"Aslanova_Gavhar":1002}')), /ega yo'q/);
});

test('oqim: server qayta yongandan keyin eski nazorat xabaridagi tugma ishlaydi', async () => {
  const s = sinovBot(tosh('2026-12-09', 15, 5));
  await s.bot.yangilanish(shaxsiy(0, '/start'));
  const belgi = ODAMLAR.map((_, i) => i === 4);
  const message = { message_id: 4242, chat: { id: 1000 }, text: xabarMatni(14, belgi, [3]), reply_markup: tugmalar(belgi) };
  s.chaqiruvlar.length = 0;
  await s.bot.yangilanish({ update_id: 80, callback_query: { id: 'r', from: EGA, data: 't:2', message } });
  const tahrir = s.chaqiruvlar.find((c) => c.method === 'editMessageText');
  assert.ok(tahrir, 'xabar yangilanishi kerak');
  assert.match(tahrir.p.text, /^📋 14:00/);
  assert.match(tahrir.p.text, /✅ 2\/7\n⚠️ Eslatma yetmadi: Farruhjon$/);
  assert.equal(tahrir.p.reply_markup.inline_keyboard[1][0].text, '✅ Gavhar');
});

test('uygoqVaqtmi: 05:30–23:30 Toshkent', async () => {
  const { uygoqVaqtmi } = await import('../src/core.mjs');
  assert.equal(uygoqVaqtmi(tosh('2026-12-09', 5, 29)), false);
  assert.equal(uygoqVaqtmi(tosh('2026-12-09', 5, 30)), true);
  assert.equal(uygoqVaqtmi(tosh('2026-12-09', 14, 0)), true);
  assert.equal(uygoqVaqtmi(tosh('2026-12-09', 23, 30)), true);
  assert.equal(uygoqVaqtmi(tosh('2026-12-09', 23, 31)), false);
  assert.equal(uygoqVaqtmi(tosh('2026-12-10', 2, 0)), false);
});

// ---------- 📞 Qo'ng'iroq ----------
import { qongiroqIndeksi, qongiroqNatijaMatni } from '../src/core.mjs';
import { qongiroqMijozi } from '../src/bot.mjs';

test('tugmalar: qo\'ng\'iroq ulangan — har qatorda bitta odam, belgilanmaganda 📞, egada yo\'q', () => {
  const belgi = ODAMLAR.map((_, i) => i === 2);
  const k = tugmalar(belgi, true).inline_keyboard;
  assert.equal(k.length, 7);
  assert.deepEqual(k[0].map((t) => t.callback_data), ['t:0']); // ega
  assert.deepEqual(k[1].map((t) => t.callback_data), ['t:1', 'q:1']);
  assert.deepEqual(k[2].map((t) => t.callback_data), ['t:2']); // belgilangan
  assert.equal(k[1][1].text, '📞');
  // eski ko'rinish o'zgarmagan
  assert.deepEqual(tugmalar(belgi).inline_keyboard.map((q) => q.length), [2, 2, 2, 1]);
  // xabardan tiklash yangi ko'rinishda ham ishlaydi
  assert.deepEqual(xabardanTiklash({ text: xabarMatni(9, belgi), reply_markup: tugmalar(belgi, true) }).belgi, belgi);
});

test('qongiroqIndeksi va natija matni', () => {
  assert.equal(qongiroqIndeksi('q:3'), 3);
  assert.equal(qongiroqIndeksi('q:0'), null); // egaga qo'ng'iroq yo'q
  assert.equal(qongiroqIndeksi('q:7'), null);
  assert.equal(qongiroqIndeksi('t:3'), null);
  assert.equal(qongiroqNatijaMatni(2, 'javob_berdi'), '📞 Gavhar: ✅ javob berdi');
  assert.equal(qongiroqNatijaMatni(5, 'javob_bermadi'), '📞 Javohir: ❌ javob bermadi');
  assert.equal(qongiroqNatijaMatni(5, 'nomalum'), '📞 Javohir: ⚠️ xato');
});

function qongiroqliBot(natija) {
  const chaqiruvlar = [];
  const api = async (method, p) => { chaqiruvlar.push({ method, p }); return method === 'sendMessage' ? { message_id: 700 } : true; };
  const qilingan = [];
  let tugat;
  const tugadi = new Promise((r) => { tugat = r; });
  const qongiroq = async (u) => {
    qilingan.push(u);
    if (natija instanceof Error) throw natija;
    return { natija, izoh: '' };
  };
  const xatolar = [];
  const bot = botYarat({ api, ombor: { oqi: boshHolat, yoz: () => {} }, hozir: () => tosh('2026-12-10', 9, 0), log: { error: (x) => xatolar.push(x) }, qongiroq });
  const kut = async () => { for (let n = 0; n < 50 && !chaqiruvlar.some((c) => String(c.p.text).startsWith('📞 ') && c.method === 'sendMessage'); n++) await new Promise((r) => setTimeout(r, 2)); };
  return { bot, chaqiruvlar, qilingan, xatolar, kut, tugat, tugadi };
}

test('oqim: ega 📞 bosadi — qo\'ng\'iroq fon rejimida, natija egaga xabar', async () => {
  const s = qongiroqliBot('javob_berdi');
  await s.bot.yangilanish(shaxsiy(0, '/start'));
  await s.bot.vaqtniTekshir();
  const nazorat = s.chaqiruvlar.find((c) => c.p.reply_markup);
  assert.equal(nazorat.p.reply_markup.inline_keyboard[3][1].callback_data, 'q:3');
  s.chaqiruvlar.length = 0;
  await s.bot.yangilanish({ update_id: 90, callback_query: { id: 'c', from: EGA, data: 'q:3', message: { message_id: 700, chat: { id: 1000 } } } });
  assert.equal(s.chaqiruvlar[0].method, 'answerCallbackQuery');
  assert.equal(s.chaqiruvlar[0].p.text, '📞 Farruhjonga qo\'ng\'iroq qilinmoqda…');
  await s.kut();
  assert.deepEqual(s.qilingan, ['Farruhjon_mvp']);
  const natija = s.chaqiruvlar.find((c) => c.method === 'sendMessage');
  assert.deepEqual([natija.p.chat_id, natija.p.text], [1000, '📞 Farruhjon: ✅ javob berdi']);
});

test('oqim: begona 📞 bosolmaydi; xizmat yiqilsa — "xato" xabari, bot to\'xtamaydi', async () => {
  const s = qongiroqliBot(new Error('fetch failed'));
  await s.bot.yangilanish(shaxsiy(0, '/start'));
  await s.bot.yangilanish({ update_id: 91, callback_query: { id: 'b', from: odam(2), data: 'q:3', message: { message_id: 700, chat: { id: 1002 } } } });
  assert.deepEqual(s.qilingan, []);
  s.chaqiruvlar.length = 0;
  await s.bot.yangilanish({ update_id: 92, callback_query: { id: 'c', from: EGA, data: 'q:4', message: { message_id: 700, chat: { id: 1000 } } } });
  await s.kut();
  assert.equal(s.chaqiruvlar.find((c) => c.method === 'sendMessage').p.text, '📞 Muyassar: ⚠️ xato');
  assert.match(s.xatolar[0], /qo'ng'iroq MuyassarBahodirova: fetch failed/);
});

test('oqim: qo\'ng\'iroqchi ulanmagan bo\'lsa 📞 tugmasi yo\'q va bosilsa rad etiladi', async () => {
  const s = sinovBot(tosh('2026-12-10', 9, 0));
  await s.bot.yangilanish(shaxsiy(0, '/start'));
  await s.bot.vaqtniTekshir();
  const k = s.chaqiruvlar.find((c) => c.p.reply_markup).p.reply_markup.inline_keyboard;
  assert.ok(!k.flat().some((t) => t.callback_data.startsWith('q:')));
  s.chaqiruvlar.length = 0;
  await s.bot.yangilanish({ update_id: 93, callback_query: { id: 'c', from: EGA, data: 'q:3', message: { message_id: 101, chat: { id: 1000 } } } });
  assert.equal(s.chaqiruvlar[0].p.text, "Qo'ng'iroq ulanmagan");
});

test('qongiroqMijozi: xizmatga to\'g\'ri so\'rov', async () => {
  let so = null;
  const m = qongiroqMijozi('http://127.0.0.1:8081', async (url, opt) => { so = { url, body: JSON.parse(opt.body) }; return { json: async () => ({ natija: 'band' }) }; });
  assert.deepEqual(await m('Aslanova_Gavhar'), { natija: 'band' });
  assert.deepEqual(so, { url: 'http://127.0.0.1:8081/qongiroq', body: { username: 'Aslanova_Gavhar' } });
});
