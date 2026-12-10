import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abTahlil, abXatoMatni } from '../src/ab.mjs';

const BUGUN = { sana: '2026-12-10', soat: 12 };
const ab = (matn, v = BUGUN) => abTahlil(matn, v);

// egasi bergan haqiqiy misollar (2026-12-10)
const FAYZULLA = `Sadullayev Fayzulla
10.12.2026
5:55 get up
5:55-6:10 personal chores
6:10-6:40 wash face and hands
7:00-8:00 personal chores, have breakfast and take medicine
8:00-8:20 get dressed and personal chores
8:20-8:50 wait key
8:50-8:55 go to academy
8:55-10:00 create videos and exam
10:00-11:00 create videos and exam
11:00-11:50 create videos
11:50-12:00 have lunch
12:00-13:00 create videos`;

const OZODBEK = `Ozodbek Mirgasimov
10.12.2026

4.20-4.25 get up
4.25-4.35 washing and prepare
4.35-5.30 work on Dipro and mini app road map
5.30-6.00 read a book
6.00-7.10 have breakfast and personal chores
7.10-7.35 do sport
7.35-8.10 work on Hisobchi
8.10-8.25 go to school
8.25-9.10 lessons and test dipro mini app and site
9.10-11.30 lessons and BSB
11.30-12.00 go to academy
12.00-13.00 cleaning and have lunch`;

const JAVOHIR = `Jabborov Javohir
10.12.2026

6"00-wake up
6:00-6:10-wash my face
6:10-7:00-have breakfast and personal chores
7:00-8:00-create video
8:00-8:30-go to academy
8:30-9:00-wait for fayzulla
9:00-10:00-create video
10:00-11: 00-create video
11:00-12:00-create video`;

test('A-B: egasining uchta haqiqiy misoli', () => {
  assert.deepEqual(ab(FAYZULLA), { abmi: true, xatolar: ["6:40–7:00 bo'sh"], oxiri: 13 * 60 });
  assert.deepEqual(ab(OZODBEK), { abmi: true, xatolar: [], oxiri: 13 * 60 });
  assert.deepEqual(ab(JAVOHIR), { abmi: true, xatolar: ['6"00 — vaqt noto\'g\'ri yozilgan', "11: 00 — vaqt noto'g'ri yozilgan"], oxiri: 12 * 60 });
});

test('A-B emas: oddiy suhbat, bitta vaqt, sanasiz bir-ikki vaqt', () => {
  assert.equal(ab('Salom, 12:00 da kelaman').abmi, false);
  assert.equal(ab('Bugun 10.12.2026 dars bor').abmi, false); // sana bor, vaqt oralig'i yo'q
  assert.equal(ab('9:00-10:00 dars\n10:00-11:00 video').abmi, false);
  assert.equal(ab('').abmi, false);
  assert.equal(ab(undefined).abmi, false);
});

test('A-B: sanasiz uch va undan ko\'p vaqt — A-B, lekin "sana yozilmagan"', () => {
  const r = ab('Ali Valiyev\n10:00-11:00 a\n11:00-12:00 b\n12:00-13:00 c');
  assert.equal(r.abmi, true);
  assert.deepEqual(r.xatolar, ['sana yozilmagan']);
});

test('A-B: sana xatosi — kecha, ertaga, boshqa yozuvlar', () => {
  const asos = (sana) => `Ali Valiyev\n${sana}\n11:00-12:00 a\n12:00-13:00 b`;
  assert.deepEqual(ab(asos('09.12.2026')).xatolar, ['sana 09.12.2026 — bugun 10.12.2026']);
  assert.deepEqual(ab(asos('11.12.2026')).xatolar, ['sana 11.12.2026 — bugun 10.12.2026']);
  assert.deepEqual(ab(asos('10/12/2026')).xatolar, []);
  assert.deepEqual(ab(asos('10.12.26')).xatolar, []);
  assert.deepEqual(ab(asos('Sana: 10-12-2026')).xatolar, []);
});

test('A-B: ism-familiya yo\'q', () => {
  assert.deepEqual(ab('10.12.2026\n11:00-12:00 a\n12:00-13:00 b').xatolar, ["ism-familiya yozilmagan"]);
});

test('A-B: vaqt buzilgan va mavjud bo\'lmagan vaqt', () => {
  const r = ab('Ali\n10.12.2026\n10;00-11:00 a\n11:00-11 :30 b\n11:30-25:00 c');
  assert.deepEqual(r.xatolar, [
    "10;00 — vaqt noto'g'ri yozilgan",
    "11 :30 — vaqt noto'g'ri yozilgan",
    "25:00 — bunday vaqt yo'q",
  ]);
});

test('A-B: bo\'shliq, ustma-ust, teskari oraliq', () => {
  assert.deepEqual(ab('Ali\n10.12.2026\n9:00-10:00 a\n10:30-12:00 b').xatolar, ["10:00–10:30 bo'sh"]);
  assert.deepEqual(ab('Ali\n10.12.2026\n9:00-10:30 a\n10:00-12:00 b').xatolar, ['10:00 — ustma-ust: oldingisi 10:30 da tugagan']);
  const t = ab('Ali\n10.12.2026\n9:00-10:00 a\n10:00-9:30 b\n10:00-12:00 c').xatolar;
  assert.equal(t.length, 1);
  assert.match(t[0], /^10:00-9:30 — tugashi boshlanishidan oldin/);
});

test('A-B: oraliq uzunligi ahamiyatsiz, faqat joriy soatgacha yetishi kerak', () => {
  const v = { sana: '2026-12-10', soat: 12 };
  assert.deepEqual(ab('Ali\n10.12.2026\n11:00-11:30 a\n11:30-12:00 b', v).xatolar, []); // yarim soatlik
  assert.deepEqual(ab('Ali\n10.12.2026\n9:10-11:30 a\n11:30-12:00 b', v).xatolar, []); // 2 soatdan uzun
  assert.deepEqual(ab('Ali\n10.12.2026\n9:00-11:00 a\n11:00-13:00 b', v).xatolar, []); // hali tugamagan ish
  assert.deepEqual(ab('Ali\n10.12.2026\n9:00-10:00 a\n10:00-11:30 b', v).xatolar, ['12:00 gacha yozilmagan (oxirgisi 11:30)']);
});

test('A-B: 12 soatlik yozuv (12:00-1:00 → 13:00) xato emas', () => {
  const v = { sana: '2026-12-10', soat: 14 };
  assert.deepEqual(ab('Ali\n10.12.2026\n11:00-12:00 a\n12:00-1:00 b\n1:00-2:00 c', v).xatolar, []);
  assert.deepEqual(ab('Ali\n10.12.2026\n11:00-12:00 a\n12:00-1:00 b\n1:30-2:00 c', v).xatolar, ["13:00–13:30 bo'sh"]);
});

test('A-B: belgili ro\'yxat va qatorlararo bo\'sh joy', () => {
  assert.deepEqual(ab('Ali\n\n10.12.2026\n\n• 11:00 - 12:00 a\n* 12:00 – 13:00 b').xatolar, []);
});

test('abXatoMatni', () => {
  assert.equal(abXatoMatni('12:03', ['a', 'b']), '⚠️ A-B (12:03) xato:\n• a\n• b');
});

// Muyassar (2026-12-10 17:29): "to" va bo'sh joy bilan ajratilgan, ism sanadan keyin — avval 14 ta yolg'on xato bergan
const MUYASSAR = `10.12.26
Muyassar Bahodirova 

5.45 get up 
5.45 to 5.55 I wash my face and brush my teeth
6.00 7.00 prepare step
7.00 8.00 get dressed and have breakfast 
8.00 8.25 go to academy
8.25 to 8.35 came academy
8.55 to 9.25 checking pupils
9.25 to 10.20 personal development with pupils
10.20 to 11.00 conduct lesson 
11.00 to 13.00 personal development 
13.00 13.15 have lunch 
13.15 to 14.00 personal development
14.00 16.00 conduct lesson
16.00 16.25 lesson
16.25 to 17.30 prepare steps`;

test('A-B: Muyassar misoli — faqat ikki haqiqiy bo\'shliq', () => {
  assert.deepEqual(ab(MUYASSAR, { sana: '2026-12-10', soat: 17 }), { abmi: true, xatolar: ["5:55–6:00 bo'sh", "8:35–8:55 bo'sh"], oxiri: 17 * 60 + 30 });
});

test('A-B: oraliq ajratgichlari — "-", "to", "dan … gacha", bo\'sh joy; ism sanadan keyin', () => {
  const v = { sana: '2026-12-10', soat: 12 };
  for (const [a, b] of [['10:00-11:00', '11:00-12:00'], ['10:00 to 11:00', '11:00 TO 12:00'], ['10:00 dan 11:00 gacha', '11:00 dan 12:00 gacha'], ['10.00 11.00', '11.00 12.00']]) {
    assert.deepEqual(ab(`10.12.2026\nAli Valiyev\n${a} ish\n${b} ish`, v).xatolar, [], `${a} | ${b}`);
  }
  // bitta vaqt + so'z — oraliq emas
  assert.deepEqual(ab('Ali\n10.12.2026\n11:00 get up\n11:00-12:00 a', v).xatolar, []);
});
