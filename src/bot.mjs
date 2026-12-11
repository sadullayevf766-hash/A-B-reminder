import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  ODAMLAR, EGA, SOAT_BOSHI, SOAT_OXIRI, toshkentVaqti, eslatmaKaliti, egami, odamIndeksi,
  eslatmaMatni, xabarMatni, tugmalar, bosilganIndeks, buyruq, xabardanTiklash, xotiraMatni, xotiraOqi, uygoqVaqtmi,
  qongiroqIndeksi, qongiroqNatijaMatni, natijaMatni, soatKaliti, QONGIROQ_DAQIQA, KEYINGI_DAQIQA, QONGIROQ_OXIRGI_SOAT,
  HISOBOT_VAQTLARI, hisobotKaliti, hisobotmi, hisobotEslatmaMatni, hisobotXabarMatni, hisobotYakunMatni, hisobotTugmalari,
  hisobotIndeksi,
} from './core.mjs';
import { abTahlil, abXatoMatni } from './ab.mjs';

const SAQLASH_KUN = 3;
export const QONGIROQ_KUTISH_MS = 60_000;
const EGA_INDEKS = odamIndeksi(EGA);
const kalitU = (i) => ODAMLAR[i].u.toLowerCase();

// ---------- Saqlash (data.json) ----------
export function boshHolat() {
  // guruhId — A-B tashlanadigan guruh (/guruh bilan ulanadi); joriy — shu soat nazorati (xotirada saqlanadi)
  // keyingi — nazorati hali chiqmagan soat uchun oldindan kelgan A-B belgilari
  // hisobot — bugungi samaradorlik hisoboti nazorati {sana, msgId, belgi, yetmadi}; oxirgiHisobot — oxirgi yarim soat kaliti
  return {
    chatlar: {}, egaId: null, oxirgiKalit: null, xabarlar: {}, guruhId: null, joriy: null, keyingi: null,
    oxirgiHisobot: null, hisobot: null,
  };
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
        guruhId: oqilgan.guruhId ?? null,
        joriy: oqilgan.joriy ?? null,
        keyingi: oqilgan.keyingi ?? null,
        oxirgiHisobot: oqilgan.oxirgiHisobot ?? null,
        hisobot: oqilgan.hisobot ?? null,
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
      const j = h.joriy;
      const nusxa = {
        chatlar: { ...h.chatlar }, egaId: h.egaId, oxirgiKalit: h.oxirgiKalit, guruhId: h.guruhId ?? null,
        joriy: j ? { ...j, belgi: [...j.belgi], yetmadi: [...(j.yetmadi ?? [])] } : null,
        keyingi: h.keyingi ? { kalit: h.keyingi.kalit, belgi: [...h.keyingi.belgi] } : null,
        oxirgiHisobot: h.oxirgiHisobot ?? null,
        hisobot: h.hisobot ? { ...h.hisobot, belgi: [...h.hisobot.belgi], yetmadi: [...(h.hisobot.yetmadi ?? [])] } : null,
      };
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
  holat.xabarlar ??= {};
  // xotiradan tiklangan joriy nazorat — tugma bosilganda ham, guruhdan A-B kelganda ham bitta obyekt
  if (holat.joriy?.msgId) holat.xabarlar[holat.joriy.msgId] = Object.assign(holat.joriy, { vaqt: hozir().getTime() });
  const abXato = new Set(); // xatoli A-B xabarlari: tahrirda tuzatilsa — "✅ tuzatildi"
  let qongiroqJarayon = null;
  // qo'ng'iroqchi xizmat (Python) bot bilan birga ~20 s da tayyor bo'ladi — ishga tushgach shuncha kutiladi
  const ishgaTushdi = hozir().getTime();

  function eskilarniTozala() {
    const chegara = hozir().getTime() - SAQLASH_KUN * 24 * 3600 * 1000;
    for (const [id, x] of Object.entries(holat.xabarlar)) {
      if (x.vaqt < chegara) delete holat.xabarlar[id];
    }
  }

  async function eslatmaYubor(soat) {
    // shu soat uchun A-B eslatmadan oldin kelgan bo'lsa (bot uxlagan, H:45 dan keyingi yoki 22:00 dagi "…-23:00") —
    // belgilar saqlanadi va o'sha odamga eslatma yuborilmaydi
    const kalit = soatKaliti(hozir());
    const oldin = holat.joriy?.kalit === kalit ? holat.joriy : null;
    const belgi = oldin ? [...oldin.belgi] : ODAMLAR.map(() => false);
    if (holat.keyingi?.kalit === kalit) holat.keyingi.belgi.forEach((b, i) => { if (b) belgi[i] = true; });

    // 1) Har bir odamga shaxsan (ega o'z eslatmasini nazorat xabari sifatida oladi)
    const yetmadi = [];
    for (let i = 0; i < ODAMLAR.length; i++) {
      if (i === EGA_INDEKS || belgi[i]) continue;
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
    const msg = await api('sendMessage', {
      chat_id: chat,
      text: xabarMatni(soat, belgi, yetmadi),
      reply_markup: tugmalar(belgi, qongiroqBor),
    });
    const x = {
      kalit, soat, msgId: msg.message_id, belgi, yetmadi, qongiroq: oldin?.qongiroq ?? false,
      vaqt: hozir().getTime(), yuborildi: hozir().getTime(),
    };
    holat.xabarlar[msg.message_id] = x;
    holat.joriy = x;
    if (holat.keyingi && holat.keyingi.kalit <= kalit) holat.keyingi = null;
    eskilarniTozala();
    saqla();
    return msg.message_id;
  }

  async function vaqtniTekshir() {
    const kalit = eslatmaKaliti(hozir(), holat.oxirgiKalit);
    if (kalit) {
      holat.oxirgiKalit = kalit; // avval belgilanadi: yuborish yiqilsa ham shu soat ikki marta yuborilmaydi
      saqla();
      await eslatmaYubor(toshkentVaqti(hozir()).soat);
    }
    qongiroqTekshir();
    await hisobotTekshir();
    return Boolean(kalit);
  }

  // ---------- Samaradorlik hisoboti ----------
  // 20:00–23:00 har yarim soatda guruhga hisobot tashlamaganlarga (egaga ham) eslatma; egaga kuniga bitta nazorat
  // xabari (20:00), keyin u joyida yangilanadi; 23:00 da egaga kim tashlamagani. Qo'ng'iroq yo'q (egasi, 2026-12-11).
  const bugungiHisobot = (sana) => {
    if (holat.hisobot?.sana !== sana) holat.hisobot = { sana, msgId: null, belgi: ODAMLAR.map(() => false), yetmadi: [] };
    return holat.hisobot;
  };

  async function hisobotTekshir() {
    const kalit = hisobotKaliti(hozir(), holat.oxirgiHisobot);
    if (!kalit) return;
    holat.oxirgiHisobot = kalit; // avval belgilanadi: yiqilsa ham shu yarim soat ikki marta yuborilmaydi
    saqla();
    const [sana, vaqt] = kalit.split(' ');
    const h = bugungiHisobot(sana);
    const yetmadi = [];
    for (let i = 0; i < ODAMLAR.length; i++) {
      if (h.belgi[i]) continue;
      const chat = holat.chatlar[kalitU(i)];
      if (!chat) { yetmadi.push(i); continue; }
      try {
        await yoz(chat, hisobotEslatmaMatni(vaqt));
      } catch (e) {
        yetmadi.push(i);
        log.error(`[xato] hisobot eslatmasi ${ODAMLAR[i].u} ga yuborilmadi: ${e.message}`);
      }
    }
    h.yetmadi = yetmadi;
    const ec = egaChat();
    if (!ec) { saqla(); return; }
    if (!h.msgId) {
      const msg = await api('sendMessage', {
        chat_id: ec, text: hisobotXabarMatni(sana, h.belgi, yetmadi), reply_markup: hisobotTugmalari(h.belgi),
      });
      h.msgId = msg.message_id;
    } else {
      await hisobotYangila(h);
    }
    saqla();
    if (vaqt === HISOBOT_VAQTLARI.at(-1)) await yoz(ec, hisobotYakunMatni(h.belgi));
  }

  async function hisobotYangila(h) {
    if (!h.msgId || !egaChat()) return;
    try {
      await api('editMessageText', {
        chat_id: egaChat(), message_id: h.msgId,
        text: hisobotXabarMatni(h.sana, h.belgi, h.yetmadi ?? []), reply_markup: hisobotTugmalari(h.belgi),
      });
    } catch (e) {
      if (!String(e.description).includes('message is not modified')) log.error(`[xato] hisobot nazorati yangilanmadi: ${e.message}`);
    }
  }

  // Guruhdan hisobot keldi — shu kun nazoratida ✅ (20:00 dan oldin kelsa — eslatma unga bormaydi)
  async function hisobotQabul(i, sana) {
    if (holat.hisobot && holat.hisobot.sana > sana) return;
    const h = bugungiHisobot(sana);
    if (h.belgi[i]) return;
    h.belgi[i] = true;
    saqla();
    await hisobotYangila(h);
  }

  // ---------- Guruh rejimi ----------
  // H:15 da shu soat A-B tashlamaganlarga avtomatik qo'ng'iroq (guruh ulangan va qo'ng'iroqchi bor bo'lsa).
  // Soatiga bir marta; natija egaga bitta xabar. Fon rejimida — bot boshqa ishlarni kutib qolmaydi.
  function qongiroqTekshir() {
    const j = holat.joriy;
    if (!qongiroqBor || !holat.guruhId || !j?.msgId || j.qongiroq) return null;
    if (j.soat > QONGIROQ_OXIRGI_SOAT) return null;
    if (soatKaliti(hozir()) !== j.kalit || toshkentVaqti(hozir()).daqiqa < QONGIROQ_DAQIQA) return null;
    // bot kech uyg'onsa (masalan 06:27) — eslatmadan keyin odamlarga ham 15 daqiqa; xotiradan tiklangan nazorat — soat boshidan
    const yuborildi = j.yuborildi ?? new Date(`${j.kalit.replace(' ', 'T')}:00:00+05:00`).getTime();
    if (hozir().getTime() - yuborildi < QONGIROQ_DAQIQA * 60_000) return null;
    if (hozir().getTime() - ishgaTushdi < QONGIROQ_KUTISH_MS) return null;
    j.qongiroq = true; // avval belgilanadi: yiqilsa ham shu soat ikki marta qo'ng'iroq qilinmaydi
    saqla();
    qongiroqJarayon = (async () => {
      const qatorlar = [];
      for (let i = 0; i < ODAMLAR.length; i++) {
        if (j.belgi[i]) continue; // qo'ng'iroq navbatida turganda tashlagan bo'lsa ham — qo'ng'iroq yo'q
        if (!(await guruhdami(i))) continue; // guruhda yo'q odam u yerda A-B tashlay olmaydi — qo'ng'iroq yo'q
        let natija;
        try {
          natija = (await qongiroq(ODAMLAR[i].u))?.natija ?? 'xato';
        } catch (e) {
          log.error(`[xato] qo'ng'iroq ${ODAMLAR[i].u}: ${e.message}`);
          natija = 'xato';
        }
        qatorlar.push(`${ODAMLAR[i].ism}: ${natijaMatni(natija)}`);
      }
      const ec = egaChat();
      if (qatorlar.length && ec) {
        const sarlavha = `📞 ${String(j.soat).padStart(2, '0')}:${QONGIROQ_DAQIQA} · A-B tashlamaganlar`;
        await api('sendMessage', { chat_id: ec, text: [sarlavha, ...qatorlar].join('\n') });
      }
    })().catch((e) => log.error(`[xato] avtomatik qo'ng'iroq: ${e.message}`));
    return qongiroqJarayon;
  }

  // Odam A-B guruhida bormi. Shaxsiy chat id = foydalanuvchi id; botga ulanmagan bo'lsa — tekshirib bo'lmaydi: yo'q deb olinadi.
  async function guruhdami(i) {
    const uid = holat.chatlar[kalitU(i)];
    if (!uid) return false;
    try {
      const a = await api('getChatMember', { chat_id: holat.guruhId, user_id: uid });
      return ['creator', 'administrator', 'member'].includes(a.status) || (a.status === 'restricted' && a.is_member);
    } catch (e) {
      log.error(`[xato] guruh a'zoligi ${ODAMLAR[i].u}: ${e.message}`);
      return false;
    }
  }

  async function nazoratYangila(x) {
    if (!x.msgId || !egaChat()) return;
    try {
      await api('editMessageText', {
        chat_id: egaChat(), message_id: x.msgId,
        text: xabarMatni(x.soat, x.belgi, x.yetmadi ?? []),
        reply_markup: tugmalar(x.belgi, qongiroqBor),
      });
    } catch (e) {
      if (!String(e.description).includes('message is not modified')) log.error(`[xato] nazorat yangilanmadi: ${e.message}`);
    }
  }

  // A-B qabul qilindi: shu soat nazoratida ✅ (eski soatniki — hisobga olinmaydi).
  // Nazorati hali chiqmagan soat (bot uxlagan yoki H:45 dan keyingi A-B) — "keyingi" ga, nazorat chiqqanda qo'shiladi.
  async function abQabul(i, kalit, soat) {
    if (soat < SOAT_BOSHI || soat > SOAT_OXIRI) return;
    const j = holat.joriy;
    if (j && j.kalit > kalit) return;
    if (!j || j.kalit < kalit) {
      if (holat.keyingi && holat.keyingi.kalit > kalit) return;
      if (!holat.keyingi || holat.keyingi.kalit < kalit) holat.keyingi = { kalit, belgi: ODAMLAR.map(() => false) };
      if (holat.keyingi.belgi[i]) return;
      holat.keyingi.belgi[i] = true;
      saqla();
      return;
    }
    if (j.belgi[i]) return;
    j.belgi[i] = true;
    saqla();
    await nazoratYangila(j);
  }

  async function guruhXabari(m, tahrir) {
    if (!tahrir && buyruq(m.text) === 'guruh') {
      if (!egami(m.from, holat.egaId)) return;
      holat.guruhId = m.chat.id;
      saqla();
      const ec = egaChat();
      if (ec) await yoz(ec, `✅ Guruh ulandi: ${m.chat.title ?? m.chat.id}`);
      return;
    }
    if (!holat.guruhId || m.chat.id !== holat.guruhId) return;
    const i = odamIndeksi(m.from?.username);
    if (i < 0) return;
    const sana = new Date(m.date * 1000); // tahrirda ham — birinchi tashlangan payt
    const t = toshkentVaqti(sana);
    const r = abTahlil(m.text ?? m.caption, { sana: t.sana, soat: t.soat });
    if (!r.abmi) {
      if (hisobotmi(m.text ?? m.caption)) await hisobotQabul(i, t.sana);
      return;
    }
    await abQabul(i, soatKaliti(sana), t.soat);
    // H:45 dan keyin va oxirgi ish keyingi soatgacha yozilgan — keyingi soatga ham.
    // Oxirgi soat (23:00) istisno: 22:00 dagi A-B 23:00 gacha yozilgan bo'lsa — vaqtidan qat'i nazar (egasi, 2026-12-10)
    if ((t.daqiqa >= KEYINGI_DAQIQA || t.soat + 1 === SOAT_OXIRI) && r.oxiri !== null && r.oxiri >= (t.soat + 1) * 60) {
      await abQabul(i, soatKaliti(new Date(sana.getTime() + 3600_000)), t.soat + 1);
    }

    const id = `${m.chat.id}:${m.message_id}`;
    const vaqt = `${t.soat}:${String(t.daqiqa).padStart(2, '0')}`;
    let matn = null;
    if (r.xatolar.length) {
      matn = abXatoMatni(vaqt, r.xatolar);
      abXato.add(id);
    } else if (tahrir && abXato.has(id)) {
      matn = `✅ A-B (${vaqt}) tuzatildi`;
      abXato.delete(id);
    }
    if (!matn) return;
    const chat = holat.chatlar[kalitU(i)];
    try {
      if (!chat) throw new Error('botga ulanmagan');
      await yoz(chat, matn);
    } catch (e) {
      log.error(`[xato] A-B xatosi ${ODAMLAR[i].u} ga yuborilmadi: ${e.message}`);
      const ec = egaChat();
      if (ec && ec !== chat) await yoz(ec, `${ODAMLAR[i].ism}ga yetmadi:\n${matn}`);
    }
  }

  const yoz = (chat_id, text) => api('sendMessage', { chat_id, text });

  async function xabar(m, tahrir = false) {
    const tur = m.chat?.type;
    if (tur === 'group' || tur === 'supergroup') return guruhXabari(m, tahrir);
    if (tur !== 'private' || tahrir) return; // buyruqlar — faqat shaxsiy suhbatda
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

    const hi = hisobotIndeksi(q.data);
    if (hi !== null) {
      const h = holat.hisobot;
      if (!h || h.msgId !== q.message?.message_id) return javob('Bu hisobot eskirgan');
      h.belgi[hi] = !h.belgi[hi];
      saqla();
      try {
        await api('editMessageText', {
          chat_id: q.message.chat.id, message_id: h.msgId,
          text: hisobotXabarMatni(h.sana, h.belgi, h.yetmadi ?? []), reply_markup: hisobotTugmalari(h.belgi),
        });
      } catch (e) {
        if (!String(e.description).includes('message is not modified')) {
          h.belgi[hi] = !h.belgi[hi];
          saqla();
          throw e;
        }
      }
      return javob(`${ODAMLAR[hi].ism}: ${h.belgi[hi] ? '✅' : '⬜'}`);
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
      else if (u.edited_message) await xabar(u.edited_message, true);
      else if (u.callback_query) await tugmaBosildi(u.callback_query);
    } catch (e) {
      log.error(`[xato] yangilanish ${u.update_id}: ${e.message}`);
    }
  }

  return { yangilanish, vaqtniTekshir, eslatmaYubor, holat: () => holat, qongiroqJarayon: () => qongiroqJarayon };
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
    console.log(`[uyg'oq] 05:30–23:30 · ${tashqiManzil}/health`);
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
        offset, timeout: 30, allowed_updates: ['message', 'edited_message', 'callback_query'],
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
