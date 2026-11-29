/* מפת המספרים — מנוע החישוב הנומרולוגי.
   קוד טהור בלי תלות בדפדפן, כך שאפשר להריץ אותו גם ב-Node לבדיקות. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Numerology = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* גימטריה קטנה: כל אות מצטמצמת לספרה 1–9. אותיות סופיות שוות לאות הרגילה. */
  const HEBREW = {
    א: 1, ב: 2, ג: 3, ד: 4, ה: 5, ו: 6, ז: 7, ח: 8, ט: 9,
    י: 1, כ: 2, ך: 2, ל: 3, מ: 4, ם: 4, נ: 5, ן: 5, ס: 6, ע: 7, פ: 8, ף: 8, צ: 9, ץ: 9,
    ק: 1, ר: 2, ש: 3, ת: 4
  };
  const HEBREW_VOWELS = new Set(["א", "ה", "ו", "י", "ע"]);
  const LATIN_VOWELS = new Set(["a", "e", "i", "o", "u"]);
  const MASTERS = new Set([11, 22, 33]);
  const DEBTS = new Set([13, 14, 16, 19]);

  function digitSum(n) {
    let s = 0;
    n = Math.abs(Math.trunc(n));
    while (n > 0) { s += n % 10; n = Math.floor(n / 10); }
    return s;
  }

  /* מצמצם מספר לספרה אחת ושומר את שרשרת הצמצום. מספרי מאסטר נשמרים אם התבקש. */
  function reduce(n, keepMasters) {
    const keep = keepMasters !== false;
    const chain = [n];
    while (n > 9 && !(keep && MASTERS.has(n))) {
      n = digitSum(n);
      chain.push(n);
    }
    return { value: n, chain };
  }

  const single = n => reduce(n, false).value;

  function summarize(total) {
    const r = reduce(total, true);
    return {
      value: r.value,
      chain: r.chain,
      master: MASTERS.has(r.value),
      debt: r.chain.find(x => DEBTS.has(x)) || null
    };
  }

  /* מפרק שם למילים ולאותיות עם הערך של כל אות. ניקוד וסימנים מושמטים. */
  function parseName(name) {
    const clean = String(name || "")
      .normalize("NFD")
      .replace(/[֑-ׇ̀-ͯ]/g, "")
      .toLowerCase();
    const words = [];
    for (const raw of clean.split(/[\s\-־'"`׳״.,]+/)) {
      const letters = [];
      for (const ch of raw) {
        let value = 0, vowel = false;
        if (HEBREW[ch]) { value = HEBREW[ch]; vowel = HEBREW_VOWELS.has(ch); }
        else if (ch >= "a" && ch <= "z") { value = ((ch.charCodeAt(0) - 97) % 9) + 1; vowel = LATIN_VOWELS.has(ch); }
        if (value) letters.push({ ch, value, vowel });
      }
      if (letters.length) words.push({ letters, latin: letters[0].ch >= "a" && letters[0].ch <= "z" });
    }
    return words;
  }

  /* סכום לפי מילים: כל מילה מצטמצמת בנפרד, ואז מחברים. */
  function nameNumber(words, filter) {
    let total = 0, used = 0;
    for (const w of words) {
      let sum = 0;
      for (const l of w.letters) if (filter(l)) { sum += l.value; used++; }
      if (sum) total += reduce(sum, true).value;
    }
    if (!used) return { value: 0, chain: [0], master: false, debt: null };
    return summarize(total);
  }

  function isValidDate(d, m, y) {
    if (![d, m, y].every(Number.isInteger)) return false;
    if (y < 1850 || m < 1 || m > 12 || d < 1) return false;
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function ageOn(person, today) {
    let age = today.getFullYear() - person.y;
    const before = today.getMonth() + 1 < person.m ||
      (today.getMonth() + 1 === person.m && today.getDate() < person.d);
    return before ? age - 1 : age;
  }

  function personalYear(person, year) {
    return single(single(person.d) + single(person.m) + single(year));
  }

  /* מחשב את המפה המלאה. person = { name, d, m, y }. */
  function chart(person, today) {
    today = today || new Date();
    const { d, m, y } = person;
    const words = parseName(person.name);

    const dayR = reduce(d, true).value, monthR = reduce(m, true).value, yearR = reduce(digitSum(y), true).value;
    const lifePath = summarize(dayR + monthR + yearR);
    lifePath.parts = { day: dayR, month: monthR, year: yearR };

    const birthday = summarize(d);
    const expression = nameNumber(words, () => true);
    const soul = nameNumber(words, l => l.vowel);
    const personality = nameNumber(words, l => !l.vowel);
    const maturity = expression.value ? summarize(lifePath.value + expression.value) : { value: 0, chain: [0], master: false, debt: null };

    /* מפת השם: כמה פעמים מופיעה כל ספרה */
    const counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (const w of words) for (const l of w.letters) counts[l.value]++;
    const letterTotal = counts.reduce((a, b) => a + b, 0);
    const lessons = [], dominant = [];
    if (letterTotal) {
      const max = Math.max(...counts.slice(1));
      for (let i = 1; i <= 9; i++) {
        if (!counts[i]) lessons.push(i);
        if (counts[i] === max) dominant.push(i);
      }
    }

    /* פסגות ואתגרים */
    const sd = single(d), sm = single(m), sy = single(y);
    const p1 = reduce(sm + sd, true).value, p2 = reduce(sd + sy, true).value;
    const p3 = reduce(single(p1) + single(p2), true).value, p4 = reduce(sm + sy, true).value;
    const c1 = Math.abs(sm - sd), c2 = Math.abs(sd - sy);
    const c3 = Math.abs(c1 - c2), c4 = Math.abs(sm - sy);
    const end1 = 36 - single(lifePath.value);
    const bounds = [[0, end1], [end1, end1 + 9], [end1 + 9, end1 + 18], [end1 + 18, null]];
    const age = ageOn(person, today);
    const cycles = [p1, p2, p3, p4].map((p, i) => {
      const from = bounds[i][0], to = bounds[i][1];
      return {
        index: i + 1, pinnacle: p, challenge: [c1, c2, c3, c4][i], from, to,
        fromYear: y + from, toYear: to == null ? null : y + to,
        current: age >= from && (to == null || age < to)
      };
    });

    /* מחזורים אישיים */
    const ty = today.getFullYear(), tm = today.getMonth() + 1, td = today.getDate();
    const py = personalYear(person, ty);
    const pm = single(py + tm);
    const pd = single(pm + td);
    const years = [];
    for (let yr = ty - 1; yr <= ty + 9; yr++) {
      years.push({ year: yr, age: yr - y, number: personalYear(person, yr), current: yr === ty });
    }

    const debts = [];
    for (const [key, r] of [["lifePath", lifePath], ["expression", expression], ["soul", soul], ["personality", personality], ["birthday", birthday]]) {
      if (r.debt) debts.push({ key, number: r.debt });
    }

    return {
      person, words, age,
      lifePath, birthday, expression, soul, personality, maturity,
      counts, lessons, dominant, cycles, debts,
      personal: { year: py, month: pm, day: pd },
      years
    };
  }

  /* ציון התאמה בין שני מספרים (1–9). זהו כלל אצבע של האפליקציה, לא "אמת" נומרולוגית אחת. */
  const TRIADS = [[1, 5, 7], [3, 6, 9], [2, 4, 8]];
  const GOOD = new Set(["1-3", "1-9", "2-6", "2-9", "3-5", "4-6", "4-7", "6-8"]);
  const HARD = new Set(["1-4", "1-6", "2-5", "2-7", "3-4", "3-8", "4-5", "4-9", "5-6", "6-7", "7-8"]);
  const SAME = { 1: 74, 5: 74, 8: 72 };

  function pairScore(a, b) {
    a = single(a); b = single(b);
    if (!a || !b) return null;
    if (a === b) return SAME[a] || 84;
    const key = Math.min(a, b) + "-" + Math.max(a, b);
    if (TRIADS.some(t => t.includes(a) && t.includes(b))) return 90;
    if (GOOD.has(key)) return 76;
    if (HARD.has(key)) return 46;
    return 62;
  }

  function compatibility(chartA, chartB) {
    const defs = [["lifePath", 0.5], ["expression", 0.3], ["soul", 0.2]];
    const parts = [];
    let sum = 0, weight = 0;
    for (const [key, w] of defs) {
      const a = chartA[key].value, b = chartB[key].value;
      const score = pairScore(a, b);
      parts.push({ key, a, b, score });
      if (score != null) { sum += score * w; weight += w; }
    }
    const total = weight ? Math.round(sum / weight) : 0;
    const level = total >= 85 ? "natural" : total >= 70 ? "good" : total >= 55 ? "balanced" : "challenging";
    return { parts, total, level, bond: single(chartA.lifePath.value + chartB.lifePath.value) };
  }

  return { reduce, single, digitSum, parseName, chart, compatibility, pairScore, personalYear, isValidDate, MASTERS, DEBTS };
});
