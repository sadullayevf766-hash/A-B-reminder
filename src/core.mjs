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
export const KECHIKISH_DAQIQA = 10; // bot qayta yonsa, soat boshidan 10 daqiqagacha eslatma baribir yuboriladi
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

export function tugmalar(belgi) {
  const qator = [];
  ODAMLAR.forEach((o, i) => {
    const tugma = { text: `${belgi[i] ? '✅' : '⬜'} ${o.ism}`, callback_data: `t:${i}` };
    if (i % 2 === 0) qator.push([tugma]);
    else qator[qator.length - 1].push(tugma);
  });
  return { inline_keyboard: qator };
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
