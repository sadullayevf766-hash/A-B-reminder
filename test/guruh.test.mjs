// Guruh rejimi: A-B guruhdan o'qiladi, nazoratda o'zi ✅, xato — shaxsan, H:15 da avtomatik qo'ng'iroq.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ODAMLAR } from '../src/core.mjs';
import { botYarat, boshHolat } from '../src/bot.mjs';

const tosh = (sana, soat, daqiqa) => new Date(`${sana}T${String(soat).padStart(2, '0')}:${String(daqiqa).padStart(2, '0')}:00+05:00`);
const GURUH = -1001;
const odam = (i) => ({ id: 1000 + i, username: ODAMLAR[i].u });
const shaxsiy = (i, text) => ({ update_id: 1, message: { text, chat: { id: 1000 + i, type: 'private' }, from: odam(i) } });
let mid = 5000;
const guruhda = (i, text, vaqt, { chat = GURUH, message_id = ++mid, tahrir = false } = {}) => {
  const m = { message_id, text, date: Math.floor(vaqt.getTime() / 1000), chat: { id: chat, type: 'supergroup', title: 'Test' }, from: odam(i) };
  return { update_id: 2, [tahrir ? 'edited_message' : 'message']: m };
};
const AB = (ism, oxir = '13:00') => `${ism}\n10.12.2026\n11:00-12:00 a\n12:00-${oxir} b`;

function sinov(vaqt, { qongiroqNatija = 'javob_berdi', boshlangich = boshHolat, yiqiladi = [], azoEmas = [] } = {}) {
  const chaqiruvlar = [];
  let msgId = 100;
  const api = async (method, p) => {
    chaqiruvlar.push({ method, p });
    if (method === 'getChatMember') {
      if (azoEmas === 'xato') throw new Error('getChatMember: Bad Request: chat not found');
      return { status: azoEmas.includes(p.user_id) ? 'left' : 'member' };
    }
    return method === 'sendMessage' ? { message_id: ++msgId } : true;
  };
  const qilingan = [];
  const qongiroq = async (u) => {
    qilingan.push(u);
    if (yiqiladi.includes(u)) throw new Error('fetch failed');
    return { natija: qongiroqNatija };
  };
  const soat = { v: vaqt };
  const xatolar = [];
  let saqlangan = null;
  const ombor = { oqi: boshlangich, yoz: (h) => { saqlangan = structuredClone(h); } };
  const bot = botYarat({ api, ombor, hozir: () => soat.v, log: { error: (x) => xatolar.push(x) }, qongiroq });
  return { bot, chaqiruvlar, qilingan, soat, xatolar, saqlangan: () => saqlangan };
}

async function tayyor(vaqt = tosh('2026-12-10', 12, 0), opts) {
  const s = sinov(vaqt, opts);
  for (let i = 0; i < ODAMLAR.length; i++) await s.bot.yangilanish(shaxsiy(i, '/start'));
  await s.bot.yangilanish(guruhda(0, '/guruh', vaqt));
  await s.bot.vaqtniTekshir(); // 12:00 eslatma + nazorat
  s.chaqiruvlar.length = 0;
  return s;
}
const nazoratTahrir = (s) => s.chaqiruvlar.filter((c) => c.method === 'editMessageText').at(-1);

test('guruh: /guruh faqat egadan; guruh ulanadi, egaga xabar, guruhga hech narsa yozilmaydi', async () => {
  const s = sinov(tosh('2026-12-10', 12, 0));
  await s.bot.yangilanish(shaxsiy(0, '/start'));
  s.chaqiruvlar.length = 0;
  await s.bot.yangilanish(guruhda(2, '/guruh', tosh('2026-12-10', 12, 0)));
  assert.equal(s.bot.holat().guruhId, null);
  await s.bot.yangilanish(guruhda(0, '/guruh', tosh('2026-12-10', 12, 0)));
  assert.equal(s.bot.holat().guruhId, GURUH);
  assert.deepEqual(s.chaqiruvlar.map((c) => [c.p.chat_id, c.p.text]), [[1000, '✅ Guruh ulandi: Test']]);
  assert.equal(s.saqlangan().guruhId, GURUH);
});

test('guruh: to\'g\'ri A-B → nazoratda ✅, xato xabari yo\'q, guruhga yozilmaydi', async () => {
  const s = await tayyor();
  await s.bot.yangilanish(guruhda(2, AB('Aslanova Gavhar'), tosh('2026-12-10', 12, 3)));
  assert.equal(s.bot.holat().joriy.belgi[2], true);
  const t = nazoratTahrir(s);
  assert.equal(t.p.chat_id, 1000);
  assert.match(t.p.text, /✅ 1\/7/);
  assert.ok(!s.chaqiruvlar.some((c) => c.method === 'sendMessage'));
  assert.ok(!s.chaqiruvlar.some((c) => c.p.chat_id === GURUH));
  assert.deepEqual(s.saqlangan().joriy.belgi, [false, false, true, false, false, false, false]);
});

test('guruh: xatoli A-B → ✅ (tashlagan), xato o\'sha odamga shaxsan', async () => {
  const s = await tayyor();
  await s.bot.yangilanish(guruhda(5, 'Jabborov Javohir\n09.12.2026\n11:00-12:00 a\n12:00-13:00 b', tosh('2026-12-10', 12, 5)));
  assert.equal(s.bot.holat().joriy.belgi[5], true);
  const x = s.chaqiruvlar.find((c) => c.method === 'sendMessage');
  assert.deepEqual([x.p.chat_id, x.p.text], [1005, '⚠️ A-B (12:05) xato:\n• sana 09.12.2026 — bugun 10.12.2026']);
});

test('guruh: tahrir — qayta tekshiriladi; tuzatilsa "✅ tuzatildi", soat — birinchi tashlangan payt', async () => {
  const s = await tayyor();
  const id = 777;
  await s.bot.yangilanish(guruhda(5, 'Javohir\n10.12.2026\n11:00-12:00 a\n12:30-13:00 b', tosh('2026-12-10', 12, 5), { message_id: id }));
  s.chaqiruvlar.length = 0;
  // tahrir hali xato
  await s.bot.yangilanish(guruhda(5, 'Javohir\n10.12.2026\n11:00-12:00 a\n12:20-13:00 b', tosh('2026-12-10', 12, 5), { message_id: id, tahrir: true }));
  assert.equal(s.chaqiruvlar.find((c) => c.method === 'sendMessage').p.text, "⚠️ A-B (12:05) xato:\n• 12:00–12:20 bo'sh");
  s.chaqiruvlar.length = 0;
  await s.bot.yangilanish(guruhda(5, 'Javohir\n10.12.2026\n11:00-12:00 a\n12:00-13:00 b', tosh('2026-12-10', 12, 5), { message_id: id, tahrir: true }));
  assert.deepEqual(s.chaqiruvlar.filter((c) => c.method === 'sendMessage').map((c) => [c.p.chat_id, c.p.text]), [[1005, '✅ A-B (12:05) tuzatildi']]);
  // xatosiz xabarni tahrirlash — xabar yo'q
  s.chaqiruvlar.length = 0;
  await s.bot.yangilanish(guruhda(5, 'Javohir\n10.12.2026\n11:00-12:00 a\n12:00-13:30 b', tosh('2026-12-10', 12, 5), { message_id: id, tahrir: true }));
  assert.ok(!s.chaqiruvlar.some((c) => c.method === 'sendMessage'));
});

test('guruh: begona guruh, ro\'yxatda yo\'q odam, oddiy suhbat — e\'tiborsiz', async () => {
  const s = await tayyor();
  await s.bot.yangilanish(guruhda(2, AB('Gavhar'), tosh('2026-12-10', 12, 3), { chat: -999 }));
  await s.bot.yangilanish({ update_id: 3, message: { message_id: 1, text: AB('Begona'), date: Math.floor(tosh('2026-12-10', 12, 3) / 1000), chat: { id: GURUH, type: 'supergroup' }, from: { id: 5, username: 'begona' } } });
  await s.bot.yangilanish(guruhda(2, 'Salom, 12:00 da boraman', tosh('2026-12-10', 12, 3)));
  assert.deepEqual(s.bot.holat().joriy.belgi, ODAMLAR.map(() => false));
  assert.equal(s.chaqiruvlar.length, 0);
});

test('guruh: oldingi soat A-B — faqat H:45 dan keyin va oxirgi ish keyingi soatgacha yozilgan bo\'lsa hisoblanadi', async () => {
  const s = await tayyor();
  const ab11 = (oxir) => `Gavhar\n10.12.2026\n10:00-11:00 a\n11:00-${oxir} b`;
  await s.bot.yangilanish(guruhda(2, ab11('12:00'), tosh('2026-12-10', 11, 40))); // 11:45 dan oldin
  await s.bot.yangilanish(guruhda(3, ab11('11:50'), tosh('2026-12-10', 11, 50))); // 12:00 gacha yozilmagan
  assert.deepEqual(s.bot.holat().joriy.belgi, ODAMLAR.map(() => false));
  await s.bot.yangilanish(guruhda(4, ab11('12:00'), tosh('2026-12-10', 11, 45))); // chegara: 11:45, 12:00 gacha
  await s.bot.yangilanish(guruhda(6, ab11('12:30'), tosh('2026-12-10', 11, 58)));
  assert.deepEqual(s.bot.holat().joriy.belgi, [false, false, false, false, true, false, true]);
});

test('guruh: 12:50 dagi A-B — 12:00 ga ham, 13:00 ga ham; 12:00 belgilari buzilmaydi', async () => {
  const s = await tayyor();
  await s.bot.yangilanish(guruhda(2, AB('Gavhar', '13:00'), tosh('2026-12-10', 12, 50)));
  await s.bot.yangilanish(guruhda(3, AB('Farruhjon', '12:55'), tosh('2026-12-10', 12, 52))); // 13:00 gacha emas
  await s.bot.yangilanish(guruhda(5, AB('Javohir', '13:00'), tosh('2026-12-10', 12, 30))); // 12:45 dan oldin
  const j12 = s.bot.holat().joriy;
  assert.equal(j12.kalit, '2026-12-10 12');
  assert.deepEqual(j12.belgi, [false, false, true, true, false, true, false]);
  assert.deepEqual(s.bot.holat().keyingi, { kalit: '2026-12-10 13', belgi: [false, false, true, false, false, false, false] });
  assert.equal(s.saqlangan().keyingi.kalit, '2026-12-10 13');
  s.soat.v = tosh('2026-12-10', 13, 0);
  await s.bot.vaqtniTekshir();
  const j13 = s.bot.holat().joriy;
  assert.equal(j13.kalit, '2026-12-10 13');
  assert.deepEqual(j13.belgi, [false, false, true, false, false, false, false]);
  assert.equal(s.bot.holat().keyingi, null);
  // 13:15 — Gavharga qo'ng'iroq yo'q
  s.soat.v = tosh('2026-12-10', 13, 15);
  await s.bot.vaqtniTekshir();
  await s.bot.qongiroqJarayon();
  assert.ok(!s.qilingan.includes('Aslanova_Gavhar'));
  assert.ok(s.qilingan.includes('Farruhjon_mvp'));
});

test('guruh: A-B eslatmadan oldin kelsa (bot uxlagan) — eslatma chiqqanda ✅ saqlanadi', async () => {
  const s = sinov(tosh('2026-12-10', 12, 2));
  await s.bot.yangilanish(shaxsiy(0, '/start'));
  await s.bot.yangilanish(guruhda(0, '/guruh', tosh('2026-12-10', 12, 0)));
  await s.bot.yangilanish(guruhda(2, AB('Gavhar'), tosh('2026-12-10', 12, 1)));
  assert.equal(s.bot.holat().joriy, null);
  assert.deepEqual(s.bot.holat().keyingi.belgi[2], true);
  await s.bot.vaqtniTekshir();
  const j = s.bot.holat().joriy;
  assert.equal(j.belgi[2], true);
  assert.ok(j.msgId);
  const nazorat = s.chaqiruvlar.filter((c) => c.p.reply_markup).at(-1);
  assert.match(nazorat.p.text, /✅ 1\/7/);
});

test('guruh: 12:15 da tashlamaganlarga qo\'ng\'iroq (ega ham), bir marta, natija egaga bitta xabar', async () => {
  const s = await tayyor();
  for (const i of [1, 2, 4, 6]) await s.bot.yangilanish(guruhda(i, AB(ODAMLAR[i].ism), tosh('2026-12-10', 12, 5)));
  s.soat.v = tosh('2026-12-10', 12, 14);
  await s.bot.vaqtniTekshir();
  assert.equal(s.bot.qongiroqJarayon(), null);
  s.soat.v = tosh('2026-12-10', 12, 15);
  s.chaqiruvlar.length = 0;
  await s.bot.vaqtniTekshir();
  await s.bot.qongiroqJarayon();
  assert.deepEqual(s.qilingan, ['Fayzulla_Sadullayev', 'Farruhjon_mvp', 'jovohirjabborov']);
  const x = s.chaqiruvlar.filter((c) => c.method === 'sendMessage');
  assert.deepEqual(x.map((c) => [c.p.chat_id, c.p.text]), [[1000, '📞 12:15 · A-B tashlamaganlar\nFayzulla: ✅ javob berdi\nFarruhjon: ✅ javob berdi\nJavohir: ✅ javob berdi']]);
  assert.equal(s.saqlangan().joriy.qongiroq, true);
  // takror chaqirilmaydi
  s.soat.v = tosh('2026-12-10', 12, 30);
  await s.bot.vaqtniTekshir();
  assert.equal(s.qilingan.length, 3);
});

test('guruh: hamma tashlagan — qo\'ng\'iroq va xabar yo\'q; guruh ulanmagan — avtomatik qo\'ng\'iroq yo\'q', async () => {
  const s = await tayyor();
  for (let i = 0; i < ODAMLAR.length; i++) await s.bot.yangilanish(guruhda(i, AB(ODAMLAR[i].ism), tosh('2026-12-10', 12, 5)));
  s.soat.v = tosh('2026-12-10', 12, 15);
  s.chaqiruvlar.length = 0;
  await s.bot.vaqtniTekshir();
  await s.bot.qongiroqJarayon();
  assert.deepEqual(s.qilingan, []);
  assert.ok(!s.chaqiruvlar.some((c) => c.method === 'sendMessage'));

  const s2 = sinov(tosh('2026-12-10', 12, 0));
  await s2.bot.yangilanish(shaxsiy(0, '/start'));
  await s2.bot.vaqtniTekshir();
  s2.soat.v = tosh('2026-12-10', 12, 20);
  await s2.bot.vaqtniTekshir();
  assert.equal(s2.bot.qongiroqJarayon(), null);
  assert.deepEqual(s2.qilingan, []);
});

test('guruh: qo\'ng\'iroq yiqilsa — "xato", qolganlarga davom; hisob cheklangan — matni bilan', async () => {
  const s = await tayyor(tosh('2026-12-10', 12, 0), { yiqiladi: ['jovohirjabborov'] });
  for (const i of [0, 1, 2, 3, 4]) await s.bot.yangilanish(guruhda(i, AB(ODAMLAR[i].ism), tosh('2026-12-10', 12, 5)));
  s.soat.v = tosh('2026-12-10', 12, 16);
  s.chaqiruvlar.length = 0;
  await s.bot.vaqtniTekshir();
  await s.bot.qongiroqJarayon();
  assert.deepEqual(s.qilingan, ['jovohirjabborov', 'Mirgasimov_Ozodbek']);
  assert.equal(s.chaqiruvlar.at(-1).p.text, '📞 12:15 · A-B tashlamaganlar\nJavohir: ⚠️ xato\nOzodbek: ✅ javob berdi');
  assert.match(s.xatolar.at(-1), /qo'ng'iroq jovohirjabborov: fetch failed/);

  const s2 = await tayyor(tosh('2026-12-10', 12, 0), { qongiroqNatija: 'cheklangan' });
  for (const i of [0, 1, 2, 3, 4, 5]) await s2.bot.yangilanish(guruhda(i, AB(ODAMLAR[i].ism), tosh('2026-12-10', 12, 5)));
  s2.soat.v = tosh('2026-12-10', 12, 16);
  await s2.bot.vaqtniTekshir();
  await s2.bot.qongiroqJarayon();
  assert.equal(s2.chaqiruvlar.at(-1).p.text, "📞 12:15 · A-B tashlamaganlar\nOzodbek: ⚠️ qo'ng'iroqchi hisob cheklangan");
});

test('guruh: xotiradan tiklangan joriy nazorat — tugma va A-B bitta belgilarda', async () => {
  const boshlangich = () => ({
    ...boshHolat(), egaId: 1000, guruhId: GURUH, oxirgiKalit: '2026-12-10 12',
    chatlar: { fayzulla_sadullayev: 1000, aslanova_gavhar: 1002 },
    joriy: { kalit: '2026-12-10 12', soat: 12, msgId: 900, belgi: [false, false, false, true, false, false, false], yetmadi: [], qongiroq: false },
  });
  const s = sinov(tosh('2026-12-10', 12, 8), { boshlangich });
  await s.bot.yangilanish(guruhda(2, AB('Gavhar'), tosh('2026-12-10', 12, 7)));
  const t = nazoratTahrir(s);
  assert.equal(t.p.message_id, 900);
  assert.match(t.p.text, /✅ 2\/7/);
  // egasi tugma bilan bekor qilsa — o'sha obyekt
  await s.bot.yangilanish({ update_id: 9, callback_query: { id: 'c', from: odam(0), data: 't:2', message: { message_id: 900, chat: { id: 1000 } } } });
  assert.equal(s.bot.holat().joriy.belgi[2], false);
});

test('guruh: guruhda yo\'q odamga qo\'ng\'iroq qilinmaydi (test guruhda hamma yo\'q)', async () => {
  const s = await tayyor(tosh('2026-12-10', 12, 0), { azoEmas: [1001, 1003, 1004, 1006] });
  s.soat.v = tosh('2026-12-10', 12, 15);
  await s.bot.vaqtniTekshir();
  await s.bot.qongiroqJarayon();
  assert.deepEqual(s.qilingan, ['Fayzulla_Sadullayev', 'Aslanova_Gavhar', 'jovohirjabborov']);
  const tekshirilgan = s.chaqiruvlar.filter((c) => c.method === 'getChatMember').map((c) => [c.p.chat_id, c.p.user_id]);
  assert.equal(tekshirilgan.length, 7);
  assert.ok(tekshirilgan.every(([g]) => g === GURUH));
});

test('guruh: a\'zolikni tekshirib bo\'lmasa yoki botga ulanmagan — qo\'ng\'iroq yo\'q, xato jurnalda', async () => {
  const s = await tayyor(tosh('2026-12-10', 12, 0), { azoEmas: 'xato' });
  s.soat.v = tosh('2026-12-10', 12, 15);
  await s.bot.vaqtniTekshir();
  await s.bot.qongiroqJarayon();
  assert.deepEqual(s.qilingan, []);
  assert.match(s.xatolar.at(-1), /guruh a'zoligi .*chat not found/);

  const s2 = sinov(tosh('2026-12-10', 12, 0));
  await s2.bot.yangilanish(shaxsiy(0, '/start')); // faqat ega ulangan
  await s2.bot.yangilanish(guruhda(0, '/guruh', tosh('2026-12-10', 12, 0)));
  await s2.bot.vaqtniTekshir();
  s2.soat.v = tosh('2026-12-10', 12, 15);
  await s2.bot.vaqtniTekshir();
  await s2.bot.qongiroqJarayon();
  assert.deepEqual(s2.qilingan, ['Fayzulla_Sadullayev']);
});

test('guruh: 22:05 da "…-23:00" — 23:00 ga ham; 23:00 eslatmasi yo\'q; 23:15 da hech kimga qo\'ng\'iroq yo\'q', async () => {
  const s = await tayyor(tosh('2026-12-10', 22, 0));
  const ab22 = (oxir) => `Ism\n10.12.2026\n21:00-22:00 a\n22:00-${oxir} b`;
  await s.bot.yangilanish(guruhda(2, ab22('23:00'), tosh('2026-12-10', 22, 5)));
  await s.bot.yangilanish(guruhda(3, ab22('22:40'), tosh('2026-12-10', 22, 6))); // 23:00 gacha emas
  assert.deepEqual(s.bot.holat().keyingi, { kalit: '2026-12-10 23', belgi: [false, false, true, false, false, false, false] });
  s.soat.v = tosh('2026-12-10', 23, 0);
  s.chaqiruvlar.length = 0;
  await s.bot.vaqtniTekshir();
  const eslatmaOlgan = s.chaqiruvlar.filter((c) => c.method === 'sendMessage' && c.p.text?.startsWith('⏰')).map((c) => c.p.chat_id);
  assert.ok(!eslatmaOlgan.includes(1002), 'Gavharga 23:00 eslatmasi bormasin');
  assert.ok(eslatmaOlgan.includes(1003));
  assert.equal(s.bot.holat().joriy.belgi[2], true);
  s.soat.v = tosh('2026-12-10', 23, 15);
  await s.bot.vaqtniTekshir();
  assert.deepEqual(s.qilingan, [], '23:00 dan keyin avtomatik qo\'ng\'iroq yo\'q (egasi, 2026-12-11)');
});

test('guruh: boshqa soatlarda vaqtidan qat\'i nazar keyingi soatga o\'tmaydi (faqat 23:00 istisno)', async () => {
  const s = await tayyor(tosh('2026-12-10', 12, 0));
  await s.bot.yangilanish(guruhda(2, AB('Gavhar', '14:00'), tosh('2026-12-10', 12, 5)));
  assert.equal(s.bot.holat().keyingi, null);
});

test('eslatma: H:45 dagi A-B bilan oldindan ✅ bo\'lganga keyingi soat eslatmasi bormaydi', async () => {
  const s = await tayyor(tosh('2026-12-10', 12, 0));
  await s.bot.yangilanish(guruhda(5, AB('Javohir', '13:00'), tosh('2026-12-10', 12, 50)));
  s.soat.v = tosh('2026-12-10', 13, 0);
  s.chaqiruvlar.length = 0;
  await s.bot.vaqtniTekshir();
  const olgan = s.chaqiruvlar.filter((c) => c.method === 'sendMessage' && c.p.text?.startsWith('⏰')).map((c) => c.p.chat_id);
  assert.deepEqual(olgan, [1001, 1002, 1003, 1004, 1006]);
});

// 2026-12-11: bot 06:27 da uyg'ondi — 06:00 eslatmasi bilan bir soniyada hammaga qo'ng'iroq ketdi, xizmat hali tayyor emas edi
test('guruh: kech uyg\'onsa — qo\'ng\'iroq eslatmadan 15 daqiqa keyin, darhol emas', async () => {
  const s = await tayyor(tosh('2026-12-11', 6, 27));
  assert.equal(s.qilingan.length, 0);
  assert.equal(s.bot.qongiroqJarayon(), null);
  s.soat.v = tosh('2026-12-11', 6, 41);
  await s.bot.vaqtniTekshir();
  assert.equal(s.bot.qongiroqJarayon(), null);
  s.soat.v = tosh('2026-12-11', 6, 42);
  await s.bot.vaqtniTekshir();
  await s.bot.qongiroqJarayon();
  assert.equal(s.qilingan.length, 7);
});

test('guruh: server soat o\'rtasida qayta yonsa — qo\'ng\'iroq 1 daqiqadan keyin (xizmat tayyor bo\'lsin)', async () => {
  const boshlangich = () => ({
    ...boshHolat(), egaId: 1000, guruhId: GURUH, oxirgiKalit: '2026-12-10 12',
    chatlar: { fayzulla_sadullayev: 1000, aslanova_gavhar: 1002 },
    joriy: { kalit: '2026-12-10 12', soat: 12, msgId: 900, belgi: ODAMLAR.map(() => false), yetmadi: [], qongiroq: false },
  });
  const s = sinov(tosh('2026-12-10', 12, 20), { boshlangich });
  await s.bot.vaqtniTekshir();
  assert.equal(s.bot.qongiroqJarayon(), null);
  s.soat.v = new Date(tosh('2026-12-10', 12, 21).getTime() - 1000);
  await s.bot.vaqtniTekshir();
  assert.equal(s.bot.qongiroqJarayon(), null);
  s.soat.v = tosh('2026-12-10', 12, 21);
  await s.bot.vaqtniTekshir();
  await s.bot.qongiroqJarayon();
  assert.deepEqual(s.qilingan, ['Fayzulla_Sadullayev', 'Aslanova_Gavhar']);
});

test('guruh: oxirgi avtomatik qo\'ng\'iroq — 22:15; 23:15 da yo\'q, 📞 tugmasi esa ishlaydi', async () => {
  const s = await tayyor(tosh('2026-12-10', 22, 0));
  s.soat.v = tosh('2026-12-10', 22, 15);
  await s.bot.vaqtniTekshir();
  await s.bot.qongiroqJarayon();
  assert.equal(s.qilingan.length, 7);
  s.qilingan.length = 0;
  s.soat.v = tosh('2026-12-10', 23, 0);
  await s.bot.vaqtniTekshir();
  s.soat.v = tosh('2026-12-10', 23, 20);
  await s.bot.vaqtniTekshir();
  assert.deepEqual(s.qilingan, []);
  await s.bot.yangilanish({ update_id: 9, callback_query: { id: 'c', from: odam(0), data: 'q:3', message: { message_id: 1, chat: { id: 1000 } } } });
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(s.qilingan, ['Farruhjon_mvp']);
});
