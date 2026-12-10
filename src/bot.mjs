import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  ODAMLAR, EGA, SOAT_BOSHI, SOAT_OXIRI, toshkentVaqti, eslatmaKaliti, egami, odamIndeksi,
  eslatmaMatni, xabarMatni, tugmalar, bosilganIndeks, buyruq, xabardanTiklash, xotiraMatni, xotiraOqi, uygoqVaqtmi,
  qongiroqIndeksi, qongiroqNatijaMatni,
} from './core.mjs';

const SAQLASH_KUN = 3;
const EGA_INDEKS = odamIndeksi(EGA);
const kalitU = (i) => ODAMLAR[i].u.toLowerCase();

// ---------- Saqlash (data.json) ----------
export function boshHolat() {
  return { chatlar: {}, egaId: null, oxirgiKalit: null, xabarlar: {} };
}

// Serverga ko'chishda: data.json hali yo'q bo'lsa, ulanganlar BOSH_CHATLAR dan olinadi
// (JSON: {"username": chatId, ...}) — odamlar qayta Start bosmasin.
export function boshlangichHolat(json) {
  const h = boshHolat();
  if (!json) return h;
  const kirish = JSON.parse(json);
  for (const [u, chat] of Object.entries(kirish)) {
    const i = odamIndeksi(u);
    if (i < 0 || !Number.isInteger(chat)) throw new Error(`BOSH_CHATLAR: noto'g'ri yozuv ${u}`);
    h.chatlar[kalitU(i)] = chat;
    if (i === EGA_INDEKS) h.egaId = chat; // shaxsiy suhbatda chat id = user id
  }
  return h;
}

export function faylOmbor(fayl, boshlangich = boshHolat) {
  return {
    oqi() {
      if (!existsSync(fayl)) return boshlangich();
      return { ...boshHolat(), ...JSON.parse(readFileSync(fayl, 'utf8')) };
    },
    yoz(holat) {
      const vaqtincha = `${fayl}.tmp`;
      writeFileSync(vaqtincha, JSON.stringify(holat, null, 2));
      renameSync(vaqtincha, fayl);
    },
  };
}

// Bepul server uchun ombor: holat egasi chatidagi qadalgan 📌 xabarda.
// Ishga tushishda: BOSH_CHATLAR (boshlang'ich) + 📌 xabardagi (yangiroq) birlashtiriladi.
export async function telegramOmbor(api, boshlangich, log = console) {
  const bosh = boshlangich();
  const egaChat = bosh.chatlar[kalitU(EGA_INDEKS)];
  if (!egaChat) throw new Error("BOSH_CHATLAR da ega yo'q — xotira saqlanadigan chat noma'lum");

  let xotiraId = null;
  let oxirgiMatn = null;
  let holat = bosh;
  try {
    const chat = await api('getChat', { chat_id: egaChat });
    const p = chat.pinned_message;
    const oqilgan = p?.from?.is_bot ? xotiraOqi(p.text) : null;
    if (oqilgan) {
      xotiraId = p.message_id;
      oxirgiMatn = p.text;
      holat = {
        ...bosh,
        chatlar: { ...bosh.chatlar, ...oqilgan.chatlar },
        egaId: oqilgan.egaId ?? bosh.egaId,
        oxirgiKalit: oqilgan.oxirgiKalit,
      };
    }
  } catch (e) {
    log.error(`[xato] 📌 xotira o'qilmadi, BOSH_CHATLAR ishlatiladi: ${e.message}`);
  }

  let navbat = Promise.resolve();
  async function yozish(h) {
    const matn = xotiraMatni(h);
    if (matn === oxirgiMatn) return;
    if (xotiraId) {
      try {
        await api('editMessageText', { chat_id: egaChat, message_id: xotiraId, text: matn });
        oxirgiMatn = matn;
        return;
      } catch (e) {
        if (String(e.description).includes('message is not modified')) { oxirgiMatn = matn; return; }
        if (!String(e.description).includes('not found')) throw e;
        xotiraId = null; // egasi o'chirib yuborgan — yangisi yaratiladi
      }
    }
    const msg = await api('sendMessage', { chat_id: egaChat, text: matn, disable_notification: true });
    await api('pinChatMessage', { chat_id: egaChat, message_id: msg.message_id, disable_notification: true });
    xotiraId = msg.message_id;
    oxirgiMatn = matn;
  }

  return {
    oqi: () => holat,
    // ketma-ket: bir vaqtda ikki tahrir to'qnashmasin; nusxa olinadi — keyingi o'zgarishlar aralashmasin
    yoz(h) {
      const nusxa = { chatlar: { ...h.chatlar }, egaId: h.egaId, oxirgiKalit: h.oxirgiKalit };
      const r = navbat.then(() => yozish(nusxa));
      navbat = r.catch(() => {});
      return r;
    },
  };
}

// ---------- Telegram API ----------
// Tarmoq xatosida (internet uzilishi, javobsiz kutish) 3 marta urinadi; Telegram rad etsa (ok:false) — qayta urinmaydi.
export function telegramApi(token, fetchFn = fetch, { urinish = 3, oraliqMs = 2000, kutishMs = 40_000 } = {}) {
  async function sorov(method, params) {
    for (let n = 1; ; n++) {
      try {
        const res = await fetchFn(`https://api.telegram.org/bot${token}/${method}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(params),
          signal: AbortSignal.timeout(kutishMs),
        });
        return await res.json();
      } catch (e) {
        if (n >= urinish) throw e;
        await new Promise((r) => setTimeout(r, oraliqMs));
      }
    }
  }
  return async function api(method, params = {}) {
    const j = await sorov(method, params);
    if (!j.ok) {
      const e = new Error(`${method}: ${j.description}`);
      e.description = j.description;
      throw e;
    }
    return j.result;
  };
}

// ---------- Bot mantiqi ----------
// Guruh yo'q: har bir odam botga /start bosadi, bot unga shaxsan yozadi.
// Ega (Fayzulla) har soat nazorat xabarini oladi va tugmalar bilan belgilaydi.
// qongiroq: (username) => Promise<{natija, izoh}> — qo'ng'iroqchi xizmat ulangan bo'lsa; yo'q bo'lsa 📞 tugmalari chiqmaydi
export function botYarat({ api, ombor, hozir = () => new Date(), log = console, qongiroq = null }) {
  const qongiroqBor = typeof qongiroq === 'function';
  let holat = ombor.oqi();
  // ombor sinxron (fayl) yoki asinxron (Telegram 📌) bo'lishi mumkin; asinxron xato jurnalga, ish to'xtamaydi
  const saqla = () => {
    const r = ombor.yoz(holat);
    if (r && typeof r.catch === 'function') r.catch((e) => log.error(`[xato] xotira saqlanmadi: ${e.message}`));
  };
  const egaChat = () => holat.chatlar[kalitU(EGA_INDEKS)] ?? null;

  function eskilarniTozala() {
    const chegara = hozir().getTime() - SAQLASH_KUN * 24 * 3600 * 1000;
    for (const [id, x] of Object.entries(holat.xabarlar)) {
      if (x.vaqt < chegara) delete holat.xabarlar[id];
    }
  }

  async function eslatmaYubor(soat) {
    // 1) Har bir odamga shaxsan (ega o'z eslatmasini nazorat xabari sifatida oladi)
    const yetmadi = [];
    for (let i = 0; i < ODAMLAR.length; i++) {
      if (i === EGA_INDEKS) continue;
      const chat = holat.chatlar[kalitU(i)];
      if (!chat) { yetmadi.push(i); continue; }
      try {
        await api('sendMessage', { chat_id: chat, text: eslatmaMatni(soat) });
      } catch (e) {
        yetmadi.push(i); // bittasi yiqilsa — qolganlarga yuborish davom etadi
        log.error(`[xato] ${ODAMLAR[i].u} ga yuborilmadi: ${e.message}`);
      }
    }

    // 2) Egaga nazorat xabari tugmalar bilan
    const chat = egaChat();
    if (!chat) {
      log.error('[xato] ega botga /start bosmagan — nazorat xabari yuborilmadi');
      return null;
    }
    const belgi = ODAMLAR.map(() => false);
    const msg = await api('sendMessage', {
      chat_id: chat,
      text: xabarMatni(soat, belgi, yetmadi),
      reply_markup: tugmalar(belgi, qongiroqBor),
    });
    holat.xabarlar[msg.message_id] = { soat, belgi, yetmadi, vaqt: hozir().getTime() };
    eskilarniTozala();
    saqla();
    return msg.message_id;
  }

  async function vaqtniTekshir() {
    const kalit = eslatmaKaliti(hozir(), holat.oxirgiKalit);
    if (!kalit) return false;
    holat.oxirgiKalit = kalit; // avval belgilanadi: yuborish yiqilsa ham shu soat ikki marta yuborilmaydi
    saqla();
    await eslatmaYubor(toshkentVaqti(hozir()).soat);
    return true;
  }

  const yoz = (chat_id, text) => api('sendMessage', { chat_id, text });

  async function xabar(m) {
    if (m.chat?.type !== 'private') return; // faqat shaxsiy suhbat
    const cmd = buyruq(m.text);
    if (!cmd) return;
    const ega = egami(m.from, holat.egaId);

    if (cmd === 'start') {
      const i = odamIndeksi(m.from?.username);
      if (i < 0) {
        await yoz(m.chat.id, "Siz ro'yxatda yo'qsiz.");
        return;
      }
      const yangi = holat.chatlar[kalitU(i)] !== m.chat.id;
      holat.chatlar[kalitU(i)] = m.chat.id;
      if (i === EGA_INDEKS) holat.egaId = m.from.id;
      saqla();
      const vaqt = `${String(SOAT_BOSHI).padStart(2, '0')}:00–${SOAT_OXIRI}:00`;
      if (i === EGA_INDEKS) {
        await yoz(m.chat.id, `✅ Ulandingiz · har soat ${vaqt} nazorat xabari keladi\n/royxat — kim ulangan\n/hozir — darhol yuborish`);
      } else {
        await yoz(m.chat.id, `✅ Ulandingiz · har soat ${vaqt} eslatma keladi`);
        const ec = egaChat();
        if (yangi && ec) await yoz(ec, `✅ ${ODAMLAR[i].ism} botga ulandi`);
      }
      return;
    }

    if (!ega) return; // qolgan buyruqlar faqat ega uchun

    if (cmd === 'royxat') {
      const qatorlar = ODAMLAR.map((o, i) => `${holat.chatlar[kalitU(i)] ? '✅' : '⬜'} ${o.ism} · @${o.u}`);
      const soni = ODAMLAR.filter((_, i) => holat.chatlar[kalitU(i)]).length;
      await yoz(m.chat.id, `${qatorlar.join('\n')}\nUlangan: ${soni}/${ODAMLAR.length}`);
      return;
    }
    if (cmd === 'hozir') {
      await eslatmaYubor(toshkentVaqti(hozir()).soat);
    }
  }

  async function tugmaBosildi(q) {
    // qisqa ko'rinadigan javob; kechiksa ("query is too old") — zararsiz, ish to'xtamaydi
    const javob = (text) => api('answerCallbackQuery', { callback_query_id: q.id, ...(text ? { text } : {}) })
      .catch((e) => { if (!String(e.description).includes('query is too old')) throw e; });
    if (!egami(q.from, holat.egaId)) return javob('Faqat Fayzulla belgilaydi');

    // 📞 — qo'ng'iroq. Uzoq davom etadi (javob kutish ~45 s + ovoz), shuning uchun fon rejimida:
    // boshqa tugma va buyruqlar kutib qolmaydi; natija egaga alohida xabar bo'lib keladi.
    const qi = qongiroqIndeksi(q.data);
    if (qi !== null) {
      if (!qongiroqBor) return javob("Qo'ng'iroq ulanmagan");
      await javob(`📞 ${ODAMLAR[qi].ism}ga qo'ng'iroq qilinmoqda…`);
      const egaChatId = q.message?.chat?.id ?? egaChat();
      qongiroq(ODAMLAR[qi].u)
        .then((r) => r?.natija ?? 'xato')
        .catch((e) => { log.error(`[xato] qo'ng'iroq ${ODAMLAR[qi].u}: ${e.message}`); return 'xato'; })
        .then((natija) => api('sendMessage', { chat_id: egaChatId, text: qongiroqNatijaMatni(qi, natija) }))
        .catch((e) => log.error(`[xato] qo'ng'iroq natijasi yuborilmadi: ${e.message}`));
      return undefined;
    }

    const i = bosilganIndeks(q.data);
    let x = q.message && holat.xabarlar[q.message.message_id];
    if (!x && q.message) {
      // server qayta yongan — holat xabarning o'z matni va tugmalaridan tiklanadi
      const t = xabardanTiklash(q.message);
      if (t) x = holat.xabarlar[q.message.message_id] = { ...t, vaqt: hozir().getTime() };
    }
    if (i === null || !x) return javob('Bu eslatma eskirgan');

    x.belgi[i] = !x.belgi[i];
    saqla();
    try {
      await api('editMessageText', {
        chat_id: q.message.chat.id,
        message_id: q.message.message_id,
        text: xabarMatni(x.soat, x.belgi, x.yetmadi ?? []),
        reply_markup: tugmalar(x.belgi, qongiroqBor),
      });
    } catch (e) {
      if (!String(e.description).includes('message is not modified')) {
        // xabar yangilanmadi (masalan internet uzildi) — belgi ham bekor: ekrandagi bilan saqlangan bir xil qoladi
        x.belgi[i] = !x.belgi[i];
        saqla();
        throw e;
      }
    }
    return javob(`${ODAMLAR[i].ism}: ${x.belgi[i] ? '✅' : '⬜'}`);
  }

  async function yangilanish(u) {
    try {
      if (u.message) await xabar(u.message);
      else if (u.callback_query) await tugmaBosildi(u.callback_query);
    } catch (e) {
      log.error(`[xato] yangilanish ${u.update_id}: ${e.message}`);
    }
  }

  return { yangilanish, vaqtniTekshir, eslatmaYubor, holat: () => holat };
}

// ---------- Ishga tushirish ----------
function tokenOqi(envFayl) {
  if (process.env.BOT_TOKEN) return process.env.BOT_TOKEN.trim();
  if (!existsSync(envFayl)) return null;
  for (const qator of readFileSync(envFayl, 'utf8').split(/\r?\n/)) {
    const m = /^\s*BOT[-_]TOKEN\s*=\s*(.+?)\s*$/.exec(qator);
    if (m) return m[1].replace(/^["']|["']$/g, '');
  }
  return null;
}

const kutish = (ms) => new Promise((r) => setTimeout(r, ms));

// Qo'ng'iroqchi xizmatga so'rov. 150 s chegara: javob kutish 45 s + ovoz 60 s + navbat.
export function qongiroqMijozi(url, fetchFn = fetch) {
  return async (username) => {
    const res = await fetchFn(`${url}/qongiroq`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username }),
      signal: AbortSignal.timeout(150_000),
    });
    return res.json();
  };
}

// /health: Telegram bilan oxirgi muvaffaqiyatli aloqa 2 daqiqadan eski bo'lsa — ok emas
export function sogliq(hozirMs, oxirgiAloqaMs, holat) {
  const kechikish = Math.round((hozirMs - oxirgiAloqaMs) / 1000);
  return {
    ok: kechikish <= 120,
    telegramKechikishSoniya: kechikish,
    ulangan: Object.keys(holat.chatlar).length,
    oxirgiEslatma: holat.oxirgiKalit,
  };
}

async function main() {
  const ildiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const token = tokenOqi(path.join(ildiz, '.env'));
  if (!token) {
    console.error('.env faylida BOT-TOKEN topilmadi');
    process.exit(1);
  }
  const api = telegramApi(token);
  let bot = null;
  let oxirgiAloqa = Date.now();

  // Serverda (PORT bor): HTTP darhol ochiladi — Render deploy tekshiruvi kutmasin.
  // Har so'rov (ping) vaqtni ham tekshiradi: uxlagan bot uyg'onishi bilan shu soat eslatmasini yuboradi.
  if (process.env.PORT) {
    createServer((req, res) => {
      if (!bot) {
        res.writeHead(503, { 'content-type': 'application/json' });
        res.end('{"ok":false,"sabab":"ishga tushmoqda"}');
        return;
      }
      bot.vaqtniTekshir().catch((e) => console.error(`[xato] eslatma: ${e.message}`));
      const javob = sogliq(Date.now(), oxirgiAloqa, bot.holat());
      res.writeHead(javob.ok ? 200 : 503, { 'content-type': 'application/json' });
      res.end(JSON.stringify(javob));
    }).listen(Number(process.env.PORT), () => console.log(`[health] :${process.env.PORT}/health`));
  }

  const men = await api('getMe');
  console.log(`[ishga tushdi] @${men.username}`);

  const boshlangich = () => boshlangichHolat(process.env.BOSH_CHATLAR);
  let ombor;
  let joy;
  if (process.env.XOTIRA === 'telegram') {
    // bepul server: fayl saqlanmaydi — xotira egasi chatidagi 📌 xabarda
    ombor = await telegramOmbor(api, boshlangich);
    joy = '📌 Telegram';
  } else {
    // noutbuk yoki doimiy disk (DATA_DIR)
    const papka = process.env.DATA_DIR || ildiz;
    mkdirSync(papka, { recursive: true });
    joy = path.join(papka, 'data.json');
    ombor = faylOmbor(joy, boshlangich);
  }
  // Qo'ng'iroqchi xizmat (qongiroq/xizmat.py) — QONGIROQ_URL berilgan bo'lsa
  const qongiroqUrl = process.env.QONGIROQ_URL;
  const qongiroq = qongiroqUrl ? qongiroqMijozi(qongiroqUrl) : null;
  bot = botYarat({ api, ombor, qongiroq });
  if (qongiroqUrl) console.log(`[qongiroq] ulangan: ${qongiroqUrl}`);
  const ulangan = Object.keys(bot.holat().chatlar).length;
  console.log(`[holat] botga ulangan: ${ulangan}/${ODAMLAR.length} · xotira: ${joy}`);
  // Bepul Render: 15 daqiqa tashqi so'rov bo'lmasa servis uxlaydi. Kunduzi o'z ochiq manziliga har 10 daqiqada
  // so'rov yuborib uyg'oq turadi; kechasi to'xtaydi. Ertalab uyg'otish — .github/workflows/ping.yml.
  const tashqiManzil = process.env.RENDER_EXTERNAL_URL;
  if (tashqiManzil && process.env.XOTIRA === 'telegram') {
    setInterval(() => {
      if (!uygoqVaqtmi(new Date())) return;
      fetch(`${tashqiManzil}/health`, { signal: AbortSignal.timeout(30_000) })
        .catch((e) => console.error(`[xato] o'z-o'zini uyg'otish: ${e.message}`));
    }, 10 * 60_000);
    console.log(`[uyg'oq] 05:30–23:15 · ${tashqiManzil}/health`);
  }

  // 📌 xabar hali yo'q bo'lsa — darhol yaratiladi (o'zgarmagan bo'lsa hech narsa qilmaydi)
  await Promise.resolve(ombor.yoz(bot.holat())).catch((e) => console.error(`[xato] xotira saqlanmadi: ${e.message}`));

  setInterval(() => {
    bot.vaqtniTekshir().catch((e) => console.error(`[xato] eslatma: ${e.message}`));
  }, 15_000);
  bot.vaqtniTekshir().catch((e) => console.error(`[xato] eslatma: ${e.message}`));

  let offset = 0;
  for (;;) {
    try {
      const yangi = await api('getUpdates', {
        offset, timeout: 30, allowed_updates: ['message', 'callback_query'],
      });
      oxirgiAloqa = Date.now();
      for (const u of yangi) {
        offset = u.update_id + 1;
        await bot.yangilanish(u);
      }
    } catch (e) {
      console.error(`[xato] getUpdates: ${e.message}`);
      await kutish(5000);
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
