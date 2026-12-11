// Sof mantiq: vaqt, matn, tugmalar. Telegram va fayl bilan ishlamaydi — testlash oson.

export const ODAMLAR = [
  { u: 'Fayzulla_Sadullayev', ism: 'Fayzulla' },
  { u: 'mehrigulbahodirovna', ism: 'Oqilbek' },
  { u: 'Aslanova_Gavhar', ism: 'Gavhar' },
  { u: 'Farruhjon_mvp', ism: 'Farruhjon' },
  { u: 'MuyassarBahodirova', ism: 'Muyassar' },
  { u: 'jovohirjabborov', ism: 'Javohir' },
  { u: 'Mirgasimov_Ozodbek', ism: 'Ozodbek' },
];

export const EGA = 'Fayzulla_Sadullayev';
export const SOAT_BOSHI = 6;
export const SOAT_OXIRI = 23;
// Bepul serverda bot uxlab qolib, ping bilan kech uyg'onishi mumkin: soat boshidan 30 daqiqagacha eslatma baribir yuboriladi
export const KECHIKISH_DAQIQA = 30;
export const MINTAQA = 'Asia/Tashkent';

const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: MINTAQA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function toshkentVaqti(date) {
  const q = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  return { sana: `${q.year}-${q.month}-${q.day}`, soat: Number(q.hour), daqiqa: Number(q.minute) };
}

// Hozir eslatma yuborish kerakmi? Kerak bo'lsa — kalit ("2026-12-09 07"), aks holda null.
export function eslatmaKaliti(date, oxirgiKalit) {
  const t = toshkentVaqti(date);
  if (t.soat < SOAT_BOSHI || t.soat > SOAT_OXIRI) return null;
  if (t.daqiqa >= KECHIKISH_DAQIQA) return null;
  const kalit = `${t.sana} ${String(t.soat).padStart(2, '0')}`;
  return kalit === oxirgiKalit ? null : kalit;
}

export function egami(from, egaId) {
  if (!from) return false;
  if (egaId && from.id === egaId) return true;
  return typeof from.username === 'string' && from.username.toLowerCase() === EGA.toLowerCase();
}

const hh = (soat) => `${String(soat).padStart(2, '0')}:00`;

// Ro'yxatdagi odamning tartib raqami (username katta-kichik harf farqsiz), yo'q bo'lsa -1
export function odamIndeksi(username) {
  if (typeof username !== 'string') return -1;
  const u = username.toLowerCase();
  return ODAMLAR.findIndex((o) => o.u.toLowerCase() === u);
}

// Har bir odamga shaxsan boradigan eslatma
export function eslatmaMatni(soat) {
  return `⏰ ${hh(soat)} · A-B nuqtani tashlang`;
}

// Egaga boradigan nazorat xabari: kim tashlamagan, kimga eslatma yetmagan
export function xabarMatni(soat, belgi, yetmadi = []) {
  const soni = belgi.filter(Boolean).length;
  const sarlavha = `📋 ${hh(soat)} · A-B nuqta`;
  const qatorlar = [sarlavha];
  if (soni === ODAMLAR.length) {
    qatorlar.push(`✅ ${soni}/${ODAMLAR.length} — hammasi tashladi`);
  } else {
    qatorlar.push(`⬜ ${ODAMLAR.filter((_, i) => !belgi[i]).map((o) => `@${o.u}`).join(' ')}`);
    qatorlar.push(`✅ ${soni}/${ODAMLAR.length}`);
  }
  if (yetmadi.length) qatorlar.push(`⚠️ Eslatma yetmadi: ${yetmadi.map((i) => ODAMLAR[i].ism).join(', ')}`);
  return qatorlar.join('\n');
}

// qongiroqBor: qo'ng'iroqchi ulangan bo'lsa — har qatorda bitta odam: [⬜ Ism] [📞]; belgilangan va egada 📞 yo'q
export function tugmalar(belgi, qongiroqBor = false) {
  const qator = [];
  ODAMLAR.forEach((o, i) => {
    const tugma = { text: `${belgi[i] ? '✅' : '⬜'} ${o.ism}`, callback_data: `t:${i}` };
    if (qongiroqBor) {
      const q = [tugma];
      if (!belgi[i] && o.u !== EGA) q.push({ text: '📞', callback_data: `q:${i}` });
      qator.push(q);
    } else if (i % 2 === 0) qator.push([tugma]);
    else qator[qator.length - 1].push(tugma);
  });
  return { inline_keyboard: qator };
}

export function qongiroqIndeksi(data) {
  const m = /^q:(\d+)$/.exec(data ?? '');
  if (!m) return null;
  const i = Number(m[1]);
  return i < ODAMLAR.length && ODAMLAR[i].u !== EGA ? i : null;
}

const NATIJA_MATNI = {
  javob_berdi: '✅ javob berdi',
  javob_bermadi: '❌ javob bermadi',
  rad_etdi: '❌ rad etdi',
  band: '⏳ band',
  uzildi: '❌ uzildi',
  cheklangan: '⚠️ qo\'ng\'iroqchi hisob cheklangan',
  xato: '⚠️ xato',
};

// Guruh rejimida: soat boshidan shuncha daqiqa ichida A-B tashlamaganlarga bot o'zi qo'ng'iroq qiladi
export const QONGIROQ_DAQIQA = 15;
// Avtomatik qo'ng'iroq oxirgi marta 22:15 da; 23:00 dan keyin — yo'q (egasi, 2026-12-11)
export const QONGIROQ_OXIRGI_SOAT = 22;
// H:45 dan keyin tashlangan A-B keyingi soatga ham hisoblanadi — oxirgi ishi keyingi soatgacha yozilgan bo'lsa
export const KEYINGI_DAQIQA = 45;

export const natijaMatni = (natija) => NATIJA_MATNI[natija] ?? NATIJA_MATNI.xato;

// "2026-12-10 12" — soat kaliti (eslatma, nazorat va A-B shu bilan bog'lanadi)
export function soatKaliti(date) {
  const t = toshkentVaqti(date);
  return `${t.sana} ${String(t.soat).padStart(2, '0')}`;
}

export function qongiroqNatijaMatni(i, natija) {
  return `📞 ${ODAMLAR[i].ism}: ${NATIJA_MATNI[natija] ?? NATIJA_MATNI.xato}`;
}

export function bosilganIndeks(data) {
  const m = /^t:(\d+)$/.exec(data ?? '');
  if (!m) return null;
  const i = Number(m[1]);
  return i < ODAMLAR.length ? i : null;
}

// "/hozir", "/hozir@MyBot", "/hozir@MyBot qo'shimcha" → "hozir"
export function buyruq(text) {
  const m = /^\/([a-z_]+)(?:@\S+)?(?:\s|$)/i.exec(text ?? '');
  return m ? m[1].toLowerCase() : null;
}

// Bepul serverda bot o'zini uyg'oq tutadigan oraliq: 05:30–23:30 (Toshkent; 23:15 qo'ng'iroqlari uchun). Kechasi uxlaydi —
// Render'ning 750 soatlik umumiy bepul limiti boshqa servislarga ham qolsin.
export function uygoqVaqtmi(date) {
  const t = toshkentVaqti(date);
  const d = t.soat * 60 + t.daqiqa;
  return d >= 5 * 60 + 30 && d <= 23 * 60 + 30;
}

// ---------- Samaradorlik hisoboti (kechqurun, har yarim soatda) ----------
// 20:00 dan 23:00 gacha har 30 daqiqada — guruhga hisobot tashlamaganlarga eslatma (egasi, 2026-12-11)
export const HISOBOT_VAQTLARI = ['20:00', '20:30', '21:00', '21:30', '22:00', '22:30', '23:00'];

// Hozir hisobot eslatmasi kerakmi? Kerak bo'lsa — kalit ("2026-12-10 21:30"), aks holda null.
// Bot kech uyg'onsa — keyingi yarim soat boshlanguncha yuboriladi.
export function hisobotKaliti(date, oxirgiKalit) {
  const t = toshkentVaqti(date);
  const d = t.soat * 60 + t.daqiqa;
  for (const v of HISOBOT_VAQTLARI) {
    const [s, m] = v.split(':').map(Number);
    if (d < s * 60 + m || d >= s * 60 + m + 30) continue;
    const kalit = `${t.sana} ${v}`;
    return kalit === oxirgiKalit ? null : kalit;
  }
  return null;
}

// Guruhdagi xabar samaradorlik hisobotimi: "Kunlik KPI", "Samaradorlik: 70%", "Samadorlik 100%" (xato yozilgani ham)
export function hisobotmi(matn) {
  return /(?<!\p{L})kpi(?!\p{L})|sama\p{L}{0,3}dorlik/iu.test(String(matn ?? ''));
}

// A-B eslatmasidan bir qarashda farq qiladi: boshqa belgi, ikki qator, katta harf
export function hisobotEslatmaMatni(vaqt) {
  return `📊 SAMARADORLIK HISOBOTI\n🌙 ${vaqt} · guruhga tashlang`;
}

const sanaKorinish = (sana) => `${sana.slice(8, 10)}.${sana.slice(5, 7)}`;

export function hisobotXabarMatni(sana, belgi, yetmadi = []) {
  const soni = belgi.filter(Boolean).length;
  const qatorlar = [`📊 ${sanaKorinish(sana)} · Samaradorlik hisoboti`];
  if (soni === ODAMLAR.length) {
    qatorlar.push(`✅ ${soni}/${ODAMLAR.length} — hammasi tashladi`);
  } else {
    qatorlar.push(`⬜ ${ODAMLAR.filter((_, i) => !belgi[i]).map((o) => `@${o.u}`).join(' ')}`);
    qatorlar.push(`✅ ${soni}/${ODAMLAR.length}`);
  }
  if (yetmadi.length) qatorlar.push(`⚠️ Eslatma yetmadi: ${yetmadi.map((i) => ODAMLAR[i].ism).join(', ')}`);
  return qatorlar.join('\n');
}

// 23:00 — oxirgi eslatma: egaga kim tashlamagani (keyin ega o'zi qo'ng'iroq qiladi)
export function hisobotYakunMatni(belgi) {
  const yoq = ODAMLAR.filter((_, i) => !belgi[i]).map((o) => o.ism);
  return yoq.length ? `📊 23:00 · Hisobot tashlamagan: ${yoq.join(', ')}` : '📊 23:00 · Hisobotni hammasi tashladi ✅';
}

export function hisobotTugmalari(belgi) {
  const qator = [];
  ODAMLAR.forEach((o, i) => {
    const tugma = { text: `${belgi[i] ? '✅' : '⬜'} ${o.ism}`, callback_data: `h:${i}` };
    if (i % 2 === 0) qator.push([tugma]);
    else qator[qator.length - 1].push(tugma);
  });
  return { inline_keyboard: qator };
}

export function hisobotIndeksi(data) {
  const m = /^h:(\d+)$/.exec(data ?? '');
  if (!m) return null;
  const i = Number(m[1]);
  return i < ODAMLAR.length ? i : null;
}

// ---------- Nazorat xabarining o'zidan holatni tiklash ----------
// Server qayta yonsa xotira o'chadi; belgi va soat tugma bosilgan xabarning matni va tugmalaridan o'qiladi.
export function xabardanTiklash(message) {
  const m = /(\d{2}):00/.exec(message?.text ?? '');
  const qatorlar = message?.reply_markup?.inline_keyboard;
  if (!m || !Array.isArray(qatorlar)) return null;
  const belgi = ODAMLAR.map(() => false);
  for (const t of qatorlar.flat()) {
    const i = bosilganIndeks(t.callback_data);
    if (i !== null) belgi[i] = String(t.text).startsWith('✅');
  }
  const yetmadi = [];
  const ogoh = /⚠️ Eslatma yetmadi: (.+)$/m.exec(message.text);
  if (ogoh) {
    for (const ism of ogoh[1].split(',').map((s) => s.trim())) {
      const i = ODAMLAR.findIndex((o) => o.ism === ism);
      if (i >= 0) yetmadi.push(i);
    }
  }
  return { soat: Number(m[1]), belgi, yetmadi };
}

// ---------- Bot xotirasi Telegram'da (📌 xabar) ----------
// Bepul serverda fayl saqlanmaydi: kim ulangani va oxirgi eslatma — egasi chatidagi qadalgan xabarda.
export const XOTIRA_BOSHI = '📌 Bot xotirasi';

// joriy soat nazorati: "joriy 2026-12-10 12 <xabar id|-> <belgi 0101…> <yetmadi 3,5|-> <qo'ng'iroq 0|1>"
export function xotiraMatni(holat) {
  const q = [XOTIRA_BOSHI, `soat ${holat.oxirgiKalit ?? '-'}`, `ega ${holat.egaId ?? '-'}`];
  if (holat.guruhId) q.push(`guruh ${holat.guruhId}`);
  const k = holat.keyingi;
  if (k) q.push(`keyingi ${k.kalit} ${k.belgi.map((b) => (b ? 1 : 0)).join('')}`);
  const j = holat.joriy;
  if (j) {
    const yet = j.yetmadi?.length ? j.yetmadi.join(',') : '-';
    q.push(`joriy ${j.kalit} ${j.msgId ?? '-'} ${j.belgi.map((b) => (b ? 1 : 0)).join('')} ${yet} ${j.qongiroq ? 1 : 0}`);
  }
  if (holat.oxirgiHisobot) q.push(`hsoat ${holat.oxirgiHisobot}`);
  const h = holat.hisobot;
  if (h) {
    const yet = h.yetmadi?.length ? h.yetmadi.join(',') : '-';
    q.push(`hisobot ${h.sana} ${h.msgId ?? '-'} ${h.belgi.map((b) => (b ? 1 : 0)).join('')} ${yet}`);
  }
  for (const [u, chat] of Object.entries(holat.chatlar)) q.push(`${u} ${chat}`);
  return q.join('\n');
}

export function xotiraOqi(matn) {
  if (typeof matn !== 'string' || !matn.startsWith(XOTIRA_BOSHI)) return null;
  const natija = { oxirgiKalit: null, egaId: null, chatlar: {}, guruhId: null, joriy: null, keyingi: null, oxirgiHisobot: null, hisobot: null };
  for (const qator of matn.split('\n').slice(1)) {
    const soat = /^soat (\d{4}-\d{2}-\d{2} \d{2})$/.exec(qator);
    if (soat) { natija.oxirgiKalit = soat[1]; continue; }
    const ega = /^ega (-?\d+)$/.exec(qator);
    if (ega) { natija.egaId = Number(ega[1]); continue; }
    const guruh = /^guruh (-?\d+)$/.exec(qator);
    if (guruh) { natija.guruhId = Number(guruh[1]); continue; }
    const kq = /^keyingi (\d{4}-\d{2}-\d{2} \d{2}) ([01]+)$/.exec(qator);
    if (kq && kq[2].length === ODAMLAR.length) {
      natija.keyingi = { kalit: kq[1], belgi: [...kq[2]].map((c) => c === '1') };
      continue;
    }
    const j = /^joriy (\d{4}-\d{2}-\d{2} (\d{2})) (\d+|-) ([01]+) ([\d,]+|-) ([01])$/.exec(qator);
    if (j && j[4].length === ODAMLAR.length) {
      natija.joriy = {
        kalit: j[1], soat: Number(j[2]), msgId: j[3] === '-' ? null : Number(j[3]),
        belgi: [...j[4]].map((c) => c === '1'), yetmadi: j[5] === '-' ? [] : j[5].split(',').map(Number),
        qongiroq: j[6] === '1',
      };
      continue;
    }
    const hs = /^hsoat (\d{4}-\d{2}-\d{2} \d{2}:\d{2})$/.exec(qator);
    if (hs) { natija.oxirgiHisobot = hs[1]; continue; }
    const h = /^hisobot (\d{4}-\d{2}-\d{2}) (\d+|-) ([01]+) ([\d,]+|-)$/.exec(qator);
    if (h && h[3].length === ODAMLAR.length) {
      natija.hisobot = {
        sana: h[1], msgId: h[2] === '-' ? null : Number(h[2]),
        belgi: [...h[3]].map((c) => c === '1'), yetmadi: h[4] === '-' ? [] : h[4].split(',').map(Number),
      };
      continue;
    }
    const odam = /^(\S+) (-?\d+)$/.exec(qator);
    if (odam && odamIndeksi(odam[1]) >= 0) natija.chatlar[odam[1].toLowerCase()] = Number(odam[2]);
  }
  return natija;
}
