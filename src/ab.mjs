// A-B nuqta matnini tekshirish (sof mantiq, Telegram'siz).
//
// A-B ko'rinishi (har kim har xil yozadi):
//   Ism Familiya
//   10.12.2026
//   5:55 get up                 ← bitta vaqt
//   5:55-6:10 personal chores   ← oraliq
//   6:00-6:10-wash my face      ← oraliqdan keyin chiziqcha — xato emas
//   4.20-4.25 get up            ← nuqta bilan — xato emas
//
// Xato: sana bugungi emas · vaqt buzilgan (6"00, 11: 00, 25:00) · oraliq oxiri boshidan oldin ·
// ustma-ust · bo'shliq (har qanday) · oxirgi oraliq A-B tashlangan soatgacha yetmagan · ism-familiya yo'q.
// Oraliq uzunligi ahamiyatsiz (yarim soat ham, 3 soat ham bo'ladi).

// oraliq ajratgichi: chiziqcha (6:00-7:00), so'z (5.45 to 5.55, 6:00 dan 7:00) yoki faqat bo'sh joy (6.00 7.00)
const TIRE = String.raw`(?:\s*[-–—]\s*|\s+(?:to|till|until|dan)\s+|\s+)`;
// vaqt: soat, ajratgich (ikki nuqta, nuqta yoki buzilgan belgi), daqiqa; atrofida bo'sh joy bo'lishi mumkin (xato)
const VAQT = String.raw`(\d{1,2})(\s*)([:.;,"'’\`])(\s*)(\d{2})(?!\d)`;
const VAQT_QATOR = new RegExp(String.raw`^\s*(?:[•*·]\s*)?${VAQT}(?:${TIRE}${VAQT})?`, 'i');
// sana: ikkala ajratgich bir xil (10.12.2026, 10/12/26) — 9.10-11.30 kabi vaqt oralig'i sana bo'lib qolmasin
const SANA = /(?<!\d)(\d{1,2})([./-])(\d{1,2})\2(\d{4}|\d{2})(?!\d)/;

const ikki = (n) => String(n).padStart(2, '0');
export const vaqtMatni = (daq) => `${Math.floor(daq / 60) % 24}:${ikki(daq % 60)}`;

function vaqtOqi(g, xatolar) {
  const [soat, bosh1, ajr, bosh2, daq] = g;
  const matn = `${soat}${bosh1}${ajr}${bosh2}${daq}`;
  const s = Number(soat);
  const d = Number(daq);
  if (bosh1 || bosh2 || (ajr !== ':' && ajr !== '.')) xatolar.push(`${matn} — vaqt noto'g'ri yozilgan`);
  else if (s > 24 || d > 59 || (s === 24 && d > 0)) xatolar.push(`${matn} — bunday vaqt yo'q`);
  return s * 60 + d;
}

// 12 soatlik yozuv: "12:00-1:00" → 13:00. Faqat vaqt oldingisidan ancha kichik va 12:00 dan oldin bo'lsa.
function soat12(daq, oldingi) {
  if (oldingi === null || daq >= 12 * 60) return daq;
  if (daq + 60 < oldingi && daq + 12 * 60 <= oldingi + 12 * 60 && daq + 12 * 60 >= oldingi - 60) return daq + 12 * 60;
  return daq;
}

/**
 * @param {string} matn  xabar matni
 * @param {{sana: string, soat: number}} vaqt  xabar tashlangan payt (Toshkent): sana "YYYY-MM-DD", soat 0–23
 * @returns {{abmi: boolean, xatolar: string[], oxiri?: number|null}}  oxiri — oxirgi ish tugashi (daqiqa)
 */
export function abTahlil(matn, { sana, soat }) {
  const qatorlar = String(matn ?? '').split(/\r?\n/).map((q) => q.trim()).filter(Boolean);
  const xatolar = [];
  let sanaTopildi = null;
  let ismBor = false;
  let vaqtSoni = 0;
  let kursor = null; // oxirgi tugagan vaqt (daqiqa)
  const oraliqlar = [];
  let oldingiOxir = null; // 12 soatlik yozuvni aniqlash uchun

  for (const q of qatorlar) {
    let vm = VAQT_QATOR.exec(q);
    const sm = SANA.exec(q);
    // oraliq (ikki vaqt) — doim vaqt qatori; aks holda sana bo'lsa — sana qatori
    if (sm && !(vm && vm[6] !== undefined)) {
      if (!sanaTopildi) sanaTopildi = sm;
      continue;
    }
    if (!vm) {
      // ism-familiya — birinchi vaqt qatoridan oldingi harfli qator (sanadan oldin ham, keyin ham)
      if (!vaqtSoni && /\p{L}/u.test(q)) ismBor = true;
      continue;
    }
    vaqtSoni++;
    const qXato = [];
    let bosh = vaqtOqi(vm.slice(1, 6), qXato);
    let oxir = vm[6] === undefined ? null : vaqtOqi(vm.slice(6, 11), qXato);
    xatolar.push(...qXato);
    bosh = soat12(bosh, oldingiOxir);
    // "12:00-1:00" — tushdan keyin; "10:00-9:30" esa teskari oraliq (xato), 21:30 emas
    if (oxir !== null && oxir < bosh && bosh >= 11 * 60 && oxir < 12 * 60 && oxir + 12 * 60 > bosh) oxir += 12 * 60;
    oraliqlar.push({ q, bosh, oxir });
    oldingiOxir = oxir !== null && oxir > bosh ? oxir : bosh;
  }

  const abmi = vaqtSoni >= 1 && (sanaTopildi !== null || vaqtSoni >= 3);
  if (!abmi) return { abmi: false, xatolar: [] };

  if (!ismBor) xatolar.unshift("ism-familiya yozilmagan");
  if (!sanaTopildi) xatolar.unshift('sana yozilmagan');
  else {
    const [, k, , o, y] = sanaTopildi;
    const yil = y.length === 2 ? `20${y}` : y;
    const yozilgan = `${yil}-${ikki(o)}-${ikki(k)}`;
    if (yozilgan !== sana) {
      const [by, bo, bk] = sana.split('-');
      xatolar.unshift(`sana ${sanaTopildi[0]} — bugun ${bk}.${bo}.${by}`);
    }
  }

  for (const { q, bosh, oxir } of oraliqlar) {
    const qisqa = q.length > 40 ? `${q.slice(0, 40)}…` : q;
    if (oxir !== null && oxir <= bosh) {
      xatolar.push(`${vaqtMatni(bosh)}-${vaqtMatni(oxir)} — tugashi boshlanishidan oldin («${qisqa}»)`);
      continue;
    }
    if (kursor !== null && bosh > kursor) xatolar.push(`${vaqtMatni(kursor)}–${vaqtMatni(bosh)} bo'sh`);
    if (kursor !== null && bosh < kursor) xatolar.push(`${vaqtMatni(bosh)} — ustma-ust: oldingisi ${vaqtMatni(kursor)} da tugagan`);
    kursor = oxir ?? bosh;
  }

  if (kursor !== null && kursor < soat * 60) {
    xatolar.push(`${soat}:00 gacha yozilmagan (oxirgisi ${vaqtMatni(kursor)})`);
  }
  return { abmi: true, xatolar, oxiri: kursor };
}

export function abXatoMatni(vaqt, xatolar) {
  return [`⚠️ A-B (${vaqt}) xato:`, ...xatolar.map((x) => `• ${x}`)].join('\n');
}
