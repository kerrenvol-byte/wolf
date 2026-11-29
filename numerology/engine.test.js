/* בדיקות למנוע החישוב. הרצה: node --test numerology/engine.test.js */
const test = require("node:test");
const assert = require("node:assert/strict");
const N = require("./engine.js");

const TODAY = new Date(2026, 10, 28); // 28.11.2026

test("reduce keeps master numbers and records the chain", () => {
  assert.deepEqual(N.reduce(49), { value: 4, chain: [49, 13, 4] });
  assert.equal(N.reduce(29).value, 11);
  assert.equal(N.reduce(29, false).value, 2);
  assert.equal(N.reduce(22).value, 22);
  assert.equal(N.reduce(7).value, 7);
});

test("Hebrew letters use reduced gematria, finals equal regular letters", () => {
  const [w] = N.parseName("כהן");
  assert.deepEqual(w.letters.map(l => l.value), [2, 5, 5]);
  assert.deepEqual(w.letters.map(l => l.vowel), [false, true, false]);
  assert.equal(N.parseName("שָׁלוֹם")[0].letters.length, 4); // niqqud is ignored
});

test("Latin letters use the Pythagorean table", () => {
  const [w] = N.parseName("Jazz");
  assert.deepEqual(w.letters.map(l => l.value), [1, 1, 8, 8]);
  assert.equal(w.latin, true);
  assert.deepEqual(N.parseName("José")[0].letters.map(l => l.ch), ["j", "o", "s", "e"]);
});

test("core numbers for a known chart", () => {
  const c = N.chart({ name: "דנה כהן", d: 15, m: 5, y: 1990 }, TODAY);
  assert.equal(c.lifePath.value, 3);                 // 6 + 5 + 1 = 12 → 3
  assert.deepEqual(c.lifePath.parts, { day: 6, month: 5, year: 1 });
  assert.equal(c.expression.value, 8);               // דנה 14→5, כהן 12→3
  assert.equal(c.soul.value, 1);                     // ה + ה = 10 → 1
  assert.equal(c.personality.value, 7);              // 9 + 7 = 16 → 7
  assert.equal(c.personality.debt, 16);
  assert.equal(c.birthday.value, 6);
  assert.equal(c.maturity.value, 11);                // 3 + 8
  assert.equal(c.age, 36);
  assert.deepEqual(c.lessons, [1, 3, 6, 7, 8, 9]);
  assert.deepEqual(c.dominant, [5]);
});

test("master life path is preserved", () => {
  const c = N.chart({ name: "אבי", d: 29, m: 11, y: 1984 }, TODAY); // 11 + 11 + 22 = 44 → 8
  assert.equal(c.lifePath.value, 8);
  const m = N.chart({ name: "אבי", d: 2, m: 9, y: 1980 }, TODAY);   // 2 + 9 + 9 = 20 → 2
  assert.equal(m.lifePath.value, 2);
  const k = N.chart({ name: "אבי", d: 9, m: 2, y: 1999 }, TODAY);   // 9 + 2 + (28→10→1) = 12 → 3
  assert.equal(k.lifePath.value, 3);
  const eleven = N.chart({ name: "אבי", d: 1, m: 1, y: 1980 }, TODAY); // 1 + 1 + 9 = 11
  assert.equal(eleven.lifePath.value, 11);
  assert.equal(eleven.lifePath.master, true);
});

test("pinnacles, challenges and their age ranges", () => {
  const c = N.chart({ name: "דנה כהן", d: 15, m: 5, y: 1990 }, TODAY);
  assert.deepEqual(c.cycles.map(x => x.pinnacle), [11, 7, 9, 6]);
  assert.deepEqual(c.cycles.map(x => x.challenge), [1, 5, 4, 4]);
  assert.deepEqual(c.cycles.map(x => [x.from, x.to]), [[0, 33], [33, 42], [42, 51], [51, null]]);
  assert.deepEqual(c.cycles.map(x => x.current), [false, true, false, false]);
});

test("personal cycles follow the calendar year", () => {
  const c = N.chart({ name: "דנה כהן", d: 15, m: 5, y: 1990 }, TODAY);
  assert.equal(c.personal.year, 3);   // 6 + 5 + (2026 → 1) = 12 → 3
  assert.equal(c.personal.month, 5);  // 3 + 11 = 14 → 5
  assert.equal(c.personal.day, 6);    // 5 + 28 = 33 → 6
  assert.equal(c.years.find(y => y.current).year, 2026);
  assert.equal(c.years.length, 11);
});

test("age is not counted before the birthday", () => {
  assert.equal(N.chart({ name: "אבי", d: 29, m: 11, y: 2000 }, TODAY).age, 25);
  assert.equal(N.chart({ name: "אבי", d: 28, m: 11, y: 2000 }, TODAY).age, 26);
});

test("a name without soul letters gives no soul number", () => {
  const c = N.chart({ name: "דן", d: 1, m: 1, y: 2000 }, TODAY);
  assert.equal(c.soul.value, 0);
  assert.equal(c.personality.value, 9);
});

test("date validation", () => {
  assert.equal(N.isValidDate(29, 2, 2024), true);
  assert.equal(N.isValidDate(29, 2, 2023), false);
  assert.equal(N.isValidDate(31, 4, 2000), false);
  assert.equal(N.isValidDate(NaN, 4, 2000), false);
});

test("compatibility is symmetric and bounded", () => {
  for (let a = 1; a <= 9; a++) for (let b = 1; b <= 9; b++) {
    const s = N.pairScore(a, b);
    assert.equal(s, N.pairScore(b, a));
    assert.ok(s >= 40 && s <= 100);
  }
  assert.equal(N.pairScore(1, 5), 90);
  assert.equal(N.pairScore(11, 2), 84); // masters compare by their base number
  const A = N.chart({ name: "דנה כהן", d: 15, m: 5, y: 1990 }, TODAY);
  const B = N.chart({ name: "יואב לוי", d: 3, m: 9, y: 1988 }, TODAY);
  const ab = N.compatibility(A, B), ba = N.compatibility(B, A);
  assert.equal(ab.total, ba.total);
  assert.equal(ab.bond, N.single(A.lifePath.value + B.lifePath.value));
});
