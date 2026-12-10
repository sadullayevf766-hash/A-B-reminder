// Samaradorlik hisoboti: 20:00–23:00 har yarim soatda eslatma, guruhdan o'qib ✅, egaga nazorat, 23:00 da yakun.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ODAMLAR, hisobotKaliti, hisobotmi, hisobotEslatmaMatni, eslatmaMatni, hisobotXabarMatni, hisobotYakunMatni,
  hisobotTugmalari, hisobotIndeksi,
} from '../src/core.mjs';
import { abTahlil } from '../src/ab.mjs';
import { botYarat, boshHolat } from '../src/bot.mjs';

const tosh = (sana, soat, daqiqa) => new Date(`${sana}T${String(soat).padStart(2, '0')}:${String(daqiqa).padStart(2, '0')}:00+05:00`);
const GURUH = -1001;
const odam = (i) => ({ id: 1000 + i, username: ODAMLAR[i].u });
const shaxsiy = (i, text) => ({ update_id: 1, message: { text, chat: { id: 1000 + i, type: 'private' }, from: odam(i) } });
let mid = 7000;
const guruhda = (i, text, vaqt, tahrir = false) => ({
  update_id: 2,
  [tahrir ? 'edited_message' : 'message']: {
    message_id: ++mid, text, date: Math.floor(vaqt.getTime() / 1000), chat: { id: GURUH, type: 'supergroup', title: 'T' }, from: odam(i),
  },
});

// Guruhdagi haqiqiy hisobotlar (2026-12-10)
const HISOBOTLAR = [
  "Kunlik KPI\n\n1. Yuklangan videolardano'zimga belgilarining hammasini tekshirish ✅\n2. IELTS Cambridge Listening dan 2 ta test videolarini tayyorlash ✅\n\nSamadorlik 100%",
  'Kunlik KPI\nSaytga 10 ta video yuklash ⛔️ 70%\n\nSamaradorlik: 70%',
  "Kunlik KPI:\n1. speaking 10 ta analiz0%\n2. speaking 2 ta mock✅ 100%\n3. speaking 2 ta shadowing 0%\n4. listening 2 ta mock✅100%\n5. wrting 2 ta mock 50%\n6. reading 2 ta mock 50%\n7. lug'at 100 ta✅ 100%\n\n—————\nINSTAGRAMM\nSamaradorlik:57.5%",
];

test('hisobot: haqiqiy hisobotlar taniladi, A-B emas; oddiy gap va A-B hisobot emas', () => {
  for (const h of HISOBOTLAR) {
    assert.equal(hisobotmi(h), true);
    assert.equal(abTahlil(h, { sana: '2026-12-10', soat: 21 }).abmi, false);
  }
  assert.equal(hisobotmi('SAMARADORLIK 80%'), true);
  assert.equal(hisobotmi('Kunlik KPI\n1. 2 ta video ✅'), true); // samaradorlik qatori unutilgan
  assert.equal(hisobotmi('Assalomu alaykum'), false);
  assert.equal(hisobotmi('Ali\n10.12.2026\n11:00-12:00 dars'), false);
  assert.equal(hisobotmi('skpis'), false);
  assert.equal(hisobotmi(undefined), false);
});

test('hisobot: vaqtlar — 20:00 … 23:00 har 30 daqiqa, kech uyg\'onsa ham shu yarim soatda', () => {
  assert.equal(hisobotKaliti(tosh('2026-12-10', 19, 59), null), null);
  assert.equal(hisobotKaliti(tosh('2026-12-10', 20, 0), null), '2026-12-10 20:00');
  assert.equal(hisobotKaliti(tosh('2026-12-10', 20, 29), null), '2026-12-10 20:00');
  assert.equal(hisobotKaliti(tosh('2026-12-10', 20, 30), null), '2026-12-10 20:30');
  assert.equal(hisobotKaliti(tosh('2026-12-10', 20, 40), '2026-12-10 20:30'), null);
  assert.equal(hisobotKaliti(tosh('2026-12-10', 23, 0), null), '2026-12-10 23:00');
  assert.equal(hisobotKaliti(tosh('2026-12-10', 23, 30), null), null);
  assert.equal(hisobotKaliti(tosh('2026-12-10', 12, 0), null), null);
});

test('hisobot: matnlar — eslatma A-B nikidan farq qiladi; nazorat, yakun, tugmalar', () => {
  const e = hisobotEslatmaMatni('21:30');
  assert.equal(e, '📊 SAMARADORLIK HISOBOTI\n🌙 21:30 · guruhga tashlang');
  assert.notEqual(e[0], eslatmaMatni(21)[0]);
  const b = [true, false, false, false, false, false, false];
  assert.equal(hisobotXabarMatni('2026-12-10', b, [4]),
    `📊 10.12 · Samaradorlik hisoboti\n⬜ ${ODAMLAR.slice(1).map((o) => `@${o.u}`).join(' ')}\n✅ 1/7\n⚠️ Eslatma yetmadi: Muyassar`);
  assert.equal(hisobotXabarMatni('2026-12-10', ODAMLAR.map(() => true)), '📊 10.12 · Samaradorlik hisoboti\n✅ 7/7 — hammasi tashladi');
  assert.equal(hisobotYakunMatni(b), '📊 23:00 · Hisobot tashlamagan: Oqilbek, Gavhar, Farruhjon, Muyassar, Javohir, Ozodbek');
  assert.equal(hisobotYakunMatni(ODAMLAR.map(() => true)), '📊 23:00 · Hisobotni hammasi tashladi ✅');
  const t = hisobotTugmalari(b).inline_keyboard;
  assert.deepEqual(t[0], [{ text: '✅ Fayzulla', callback_data: 'h:0' }, { text: '⬜ Oqilbek', callback_data: 'h:1' }]);
  assert.equal(t.flat().length, 7);
  assert.equal(hisobotIndeksi('h:3'), 3);
  assert.equal(hisobotIndeksi('h:9'), null);
  assert.equal(hisobotIndeksi('t:3'), null);
});

function sinov(vaqt, { yiqiladi = [] } = {}) {
  const chaqiruvlar = [];
  let msgId = 100;
  const api = async (method, p) => {
    chaqiruvlar.push({ method, p });
    if (method === 'sendMessage' && yiqiladi.includes(p.chat_id)) {
      const e = new Error('sendMessage: Forbidden: bot was blocked by the user');
      e.description = 'Forbidden: bot was blocked by the user';
      throw e;
    }
    if (method === 'getChatMember') return { status: 'member' };
    return method === 'sendMessage' ? { message_id: ++msgId } : true;
  };
  const soat = { v: vaqt };
  const xatolar = [];
  let saqlangan = null;
  const ombor = { oqi: boshHolat, yoz: (h) => { saqlangan = structuredClone(h); } };
  const bot = botYarat({ api, ombor, hozir: () => soat.v, log: { error: (x) => xatolar.push(x) } });
  return { bot, chaqiruvlar, soat, xatolar, saqlangan: () => saqlangan };
}

async function tayyor(vaqt, opts) {
  const s = sinov(vaqt, opts);
  for (let i = 0; i < ODAMLAR.length; i++) await s.bot.yangilanish(shaxsiy(i, '/start'));
  await s.bot.yangilanish(guruhda(0, '/guruh', vaqt));
  s.chaqiruvlar.length = 0;
  return s;
}
const hisobotEslatmalari = (s) => s.chaqiruvlar.filter((c) => c.method === 'sendMessage' && c.p.text?.startsWith('📊 SAMARADORLIK')).map((c) => c.p.chat_id);

test('hisobot: 20:00 — hammaga (egaga ham) eslatma + egaga nazorat tugmalar bilan; shu yarim soatda qayta yo\'q', async () => {
  const s = await tayyor(tosh('2026-12-10', 20, 0));
  await s.bot.vaqtniTekshir();
  assert.deepEqual(hisobotEslatmalari(s), [1000, 1001, 1002, 1003, 1004, 1005, 1006]);
  const n = s.chaqiruvlar.find((c) => c.p.text?.startsWith('📊 10.12'));
  assert.equal(n.p.chat_id, 1000);
  assert.equal(n.p.reply_markup.inline_keyboard.flat()[0].callback_data, 'h:0');
  assert.equal(s.saqlangan().oxirgiHisobot, '2026-12-10 20:00');
  assert.ok(s.saqlangan().hisobot.msgId > 0);
  s.chaqiruvlar.length = 0;
  s.soat.v = tosh('2026-12-10', 20, 20);
  await s.bot.vaqtniTekshir();
  assert.deepEqual(hisobotEslatmalari(s), []);
});

test('hisobot: guruhdan kelgan hisobot → ✅, nazorat joyida yangilanadi; keyingi yarim soatda unga eslatma yo\'q', async () => {
  const s = await tayyor(tosh('2026-12-10', 20, 0));
  await s.bot.vaqtniTekshir();
  const msgId = s.bot.holat().hisobot.msgId;
  s.chaqiruvlar.length = 0;
  await s.bot.yangilanish(guruhda(3, HISOBOTLAR[1], tosh('2026-12-10', 20, 12)));
  assert.deepEqual(s.bot.holat().hisobot.belgi, [false, false, false, true, false, false, false]);
  const t = s.chaqiruvlar.find((c) => c.method === 'editMessageText');
  assert.equal(t.p.message_id, msgId);
  assert.match(t.p.text, /✅ 1\/7/);
  assert.ok(!s.chaqiruvlar.some((c) => c.method === 'sendMessage'), 'guruhga ham, odamga ham yozilmaydi');
  // tahrir — qayta belgilamaydi, xabar ham yo'q
  s.chaqiruvlar.length = 0;
  await s.bot.yangilanish(guruhda(3, HISOBOTLAR[1], tosh('2026-12-10', 20, 12), true));
  assert.equal(s.chaqiruvlar.length, 0);
  s.soat.v = tosh('2026-12-10', 20, 30);
  await s.bot.vaqtniTekshir();
  assert.deepEqual(hisobotEslatmalari(s), [1000, 1001, 1002, 1004, 1005, 1006]);
  const yangi = s.chaqiruvlar.filter((c) => c.p.text?.startsWith('📊 10.12'));
  assert.deepEqual(yangi.map((c) => c.method), ['editMessageText'], 'nazorat — yangi xabar emas, o\'sha xabar');
});

test('hisobot: 20:00 dan oldin tashlagan — eslatma bormaydi, nazoratda ✅ bilan chiqadi; A-B hisobot bo\'lib qolmaydi', async () => {
  const s = await tayyor(tosh('2026-12-10', 18, 40));
  await s.bot.yangilanish(guruhda(5, HISOBOTLAR[2], tosh('2026-12-10', 18, 40)));
  await s.bot.yangilanish(guruhda(2, 'Gavhar\n10.12.2026\n17:00-18:00 a\n18:00-19:00 b', tosh('2026-12-10', 18, 41)));
  assert.deepEqual(s.bot.holat().hisobot.belgi, [false, false, false, false, false, true, false]);
  s.soat.v = tosh('2026-12-10', 20, 1);
  s.chaqiruvlar.length = 0;
  await s.bot.vaqtniTekshir();
  assert.ok(!hisobotEslatmalari(s).includes(1005));
  assert.match(s.chaqiruvlar.find((c) => c.p.text?.startsWith('📊 10.12')).p.text, /✅ 1\/7/);
});

test('hisobot: kechagi hisobot bugunga o\'tmaydi; yangi kun — yangi nazorat', async () => {
  const s = await tayyor(tosh('2026-12-10', 21, 0));
  await s.bot.vaqtniTekshir();
  await s.bot.yangilanish(guruhda(1, HISOBOTLAR[0], tosh('2026-12-10', 21, 5)));
  const kecha = s.bot.holat().hisobot.msgId;
  s.soat.v = tosh('2026-12-11', 20, 0);
  s.chaqiruvlar.length = 0;
  await s.bot.vaqtniTekshir();
  assert.ok(hisobotEslatmalari(s).includes(1001));
  assert.notEqual(s.bot.holat().hisobot.msgId, kecha);
  assert.equal(s.bot.holat().hisobot.sana, '2026-12-11');
  // kechikib kelgan kechagi xabar bugungini buzmaydi
  await s.bot.yangilanish(guruhda(2, HISOBOTLAR[1], tosh('2026-12-10', 23, 50)));
  assert.equal(s.bot.holat().hisobot.belgi[2], false);
});

test('hisobot: 23:00 — oxirgi eslatma va egaga kim tashlamagani; qo\'ng\'iroq yo\'q', async () => {
  const s = await tayyor(tosh('2026-12-10', 22, 40));
  for (const i of [0, 1, 3, 4, 6]) await s.bot.yangilanish(guruhda(i, HISOBOTLAR[0], tosh('2026-12-10', 22, 41)));
  s.soat.v = tosh('2026-12-10', 23, 0);
  s.chaqiruvlar.length = 0;
  await s.bot.vaqtniTekshir();
  assert.deepEqual(hisobotEslatmalari(s), [1002, 1005]);
  const yakun = s.chaqiruvlar.filter((c) => c.p.text === '📊 23:00 · Hisobot tashlamagan: Gavhar, Javohir');
  assert.equal(yakun.length, 1);
  assert.equal(yakun[0].p.chat_id, 1000);
  assert.ok(!s.chaqiruvlar.some((c) => c.method === 'getChatMember'));
  s.chaqiruvlar.length = 0;
  s.soat.v = tosh('2026-12-10', 23, 31);
  await s.bot.vaqtniTekshir();
  assert.deepEqual(hisobotEslatmalari(s), []);
});

test('hisobot: eslatma yetmasa (bloklagan) — qolganlarga davom, nazoratda ⚠️', async () => {
  const s = await tayyor(tosh('2026-12-10', 20, 0), { yiqiladi: [1004] });
  await s.bot.vaqtniTekshir();
  assert.deepEqual(hisobotEslatmalari(s), [1000, 1001, 1002, 1003, 1004, 1005, 1006]);
  assert.deepEqual(s.bot.holat().hisobot.yetmadi, [4]);
  assert.match(s.chaqiruvlar.find((c) => c.p.text?.startsWith('📊 10.12')).p.text, /⚠️ Eslatma yetmadi: Muyassar/);
  assert.ok(s.xatolar.some((x) => x.includes('MuyassarBahodirova')));
});

test('hisobot: ega tugma bilan belgilaydi; boshqa odam va eski xabar — yo\'q', async () => {
  const s = await tayyor(tosh('2026-12-10', 20, 0));
  await s.bot.vaqtniTekshir();
  const msgId = s.bot.holat().hisobot.msgId;
  const bos = (from, data, message_id = msgId) => s.bot.yangilanish({
    update_id: 3, callback_query: { id: 'q', from, data, message: { message_id, chat: { id: 1000 } } },
  });
  await bos(odam(2), 'h:2');
  assert.equal(s.bot.holat().hisobot.belgi[2], false);
  await bos(odam(0), 'h:2');
  assert.equal(s.bot.holat().hisobot.belgi[2], true);
  const t = s.chaqiruvlar.filter((c) => c.method === 'editMessageText').at(-1);
  assert.equal(t.p.message_id, msgId);
  assert.equal(t.p.reply_markup.inline_keyboard.flat()[2].text, '✅ Gavhar');
  await bos(odam(0), 'h:2', 1);
  assert.equal(s.bot.holat().hisobot.belgi[2], true);
  const javob = s.chaqiruvlar.filter((c) => c.method === 'answerCallbackQuery').at(-1);
  assert.equal(javob.p.text, 'Bu hisobot eskirgan');
});
