/* מפת המספרים — ממשק: ניתוב, טפסים ותצוגות. */
(function () {
  "use strict";
  const N = window.Numerology, C = window.NUM_CONTENT;
  const app = document.getElementById("app");
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- אחסון מקומי (עובד גם כשהדפדפן חוסם localStorage) ---------- */
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* מצב פרטי */ } }
  };
  const validPerson = p => p && typeof p.name === "string" && N.isValidDate(p.d, p.m, p.y) && N.parseName(p.name).length > 0;
  let current = store.get("nm.current", null);
  if (!validPerson(current)) current = null;
  let partner = store.get("nm.partner", null);
  if (!validPerson(partner)) partner = null;
  let archive = (store.get("nm.archive", []) || []).filter(validPerson);

  const samePerson = (a, b) => a && b && a.name.trim() === b.name.trim() && a.d === b.d && a.m === b.m && a.y === b.y;
  const fmtDate = p => `${p.d}.${p.m}.${p.y}`;
  const num = n => (n ? n : "—");
  const info = n => C.numbers[n] || null;
  const ltr = s => `<bdi dir="ltr">${s}</bdi>`;
  /* בתוך מסגרת (למשל תצוגה מוטמעת) הדפדפן לרוב חוסם הדפסה, אז לא מציעים אותה */
  const canPrint = (() => { try { return window.top === window.self; } catch (e) { return false; } })();

  /* ---------- טופס פרטים ---------- */
  function options(from, to, selected, labelFn) {
    let out = "";
    const step = from <= to ? 1 : -1;
    for (let i = from; step > 0 ? i <= to : i >= to; i += step) {
      out += `<option value="${i}"${i === selected ? " selected" : ""}>${labelFn ? labelFn(i) : i}</option>`;
    }
    return out;
  }

  function personFields(prefix, person, legend) {
    const p = person || {};
    const thisYear = new Date().getFullYear();
    return `
      <fieldset class="person">
        ${legend ? `<legend>${legend}</legend>` : ""}
        <label class="field">
          <span>שם מלא</span>
          <input name="${prefix}_name" type="text" autocomplete="off" maxlength="60" placeholder="שם פרטי ושם משפחה" value="${esc(p.name || "")}">
        </label>
        <div class="field">
          <span id="${prefix}_dl">תאריך לידה</span>
          <div class="date" role="group" aria-labelledby="${prefix}_dl">
            <select name="${prefix}_d" aria-label="יום"><option value="">יום</option>${options(1, 31, p.d)}</select>
            <select name="${prefix}_m" aria-label="חודש"><option value="">חודש</option>${options(1, 12, p.m, i => C.months[i - 1])}</select>
            <select name="${prefix}_y" aria-label="שנה"><option value="">שנה</option>${options(thisYear, 1900, p.y)}</select>
          </div>
        </div>
      </fieldset>`;
  }

  function readPerson(form, prefix, who) {
    const f = form.elements;
    const name = f[prefix + "_name"].value.trim();
    const d = parseInt(f[prefix + "_d"].value, 10), m = parseInt(f[prefix + "_m"].value, 10), y = parseInt(f[prefix + "_y"].value, 10);
    const label = who ? ` (${who})` : "";
    if (!name) return { error: `חסר שם${label}.`, field: prefix + "_name" };
    if (!N.parseName(name).length) return { error: `השם${label} צריך לכלול אותיות בעברית או באנגלית.`, field: prefix + "_name" };
    if (!d || !m || !y) return { error: `חסר תאריך לידה מלא${label}.`, field: prefix + (!d ? "_d" : !m ? "_m" : "_y") };
    if (!N.isValidDate(d, m, y)) return { error: `התאריך${label} אינו קיים בלוח השנה.`, field: prefix + "_d" };
    if (new Date(y, m - 1, d) > new Date()) return { error: `תאריך הלידה${label} עוד לא הגיע.`, field: prefix + "_y" };
    return { person: { name, d, m, y } };
  }

  function showFormError(form, res) {
    const box = $(".err", form);
    box.textContent = res.error;
    box.hidden = false;
    const el = form.elements[res.field];
    if (el) el.focus();
  }

  const singleForm = (person, submit) => `
    <form class="card pform" data-form="main" novalidate>
      ${personFields("p", person)}
      <p class="err" role="alert" hidden></p>
      <button class="btn primary" type="submit">${submit}</button>
    </form>`;

  /* ---------- רכיבים ---------- */
  function coreCard(key, r) {
    const pos = C.positions[key], n = info(r.value);
    return `
      <button class="core" type="button" data-detail="${key}">
        <span class="core-label">${pos.label}</span>
        <span class="core-num${r.master ? " master" : ""}">${num(r.value)}</span>
        <span class="core-name">${n ? n.name : "אין נתון"}</span>
        <span class="core-short">${pos.short}</span>
      </button>`;
  }

  function lettersHtml(words) {
    return words.map(w => `<div class="word" dir="${w.latin ? "ltr" : "rtl"}">${
      w.letters.map(l => `<span class="lt${l.vowel ? " v" : ""}"><b>${esc(l.ch.toUpperCase())}</b><i>${l.value}</i></span>`).join("")
    }</div>`).join("");
  }

  function gridHtml(counts) {
    let out = "";
    for (let i = 1; i <= 9; i++) {
      out += `<div class="cell${counts[i] ? "" : " empty"}"><b>${i}</b><span>${counts[i] ? "×" + counts[i] : "חסר"}</span></div>`;
    }
    return `<div class="grid9" role="img" aria-label="כמה פעמים מופיעה כל ספרה בשם">${out}</div>`;
  }

  function personStrip(ch, backLabel) {
    return `
      <div class="strip no-print">
        <span>מחושב עבור <strong>${esc(ch.person.name)}</strong> · ${ltr(fmtDate(ch.person))}</span>
        <a class="btn ghost small" href="#">${backLabel || "למפה המלאה"}</a>
      </div>`;
  }

  function needPerson(title, lead) {
    app.innerHTML = `
      <section class="intro narrow">
        <h1>${title}</h1>
        <p class="lead">${lead}</p>
        ${singleForm(null, "המשך")}
      </section>`;
  }

  /* ---------- פירוט מספר (חלון) ---------- */
  function calcLine(key, r) {
    if (key === "lifePath") {
      const p = r.parts;
      const tail = r.chain.length > 1 ? r.chain.slice(1).map(x => " → " + x).join("") : "";
      return `<p class="calc">יום + חודש + שנה: ${ltr(`${p.day} + ${p.month} + ${p.year} = ${r.chain[0]}${tail}`)}</p>`;
    }
    if (!r.value) return "";
    return r.chain.length > 1 ? `<p class="calc">שרשרת הצמצום: ${ltr(r.chain.join(" → "))}</p>` : "";
  }

  function detailHtml(key, ch) {
    const r = ch[key], pos = C.positions[key], n = info(r.value);
    if (!n) {
      return `<p class="kicker">${pos.label}</p><h2 id="detailTitle">אין נתון</h2><p>${pos.intro}</p><p>בשם שהוזן אין אותיות שמהן מחושב המספר הזה.</p>`;
    }
    let body = `<p class="muted">${pos.intro}</p>`;
    if (key === "lifePath") body += `<p>${n.path}</p>`;
    else if (key === "soul") body += `<p>${n.essence}</p><p><strong>מה הלב מבקש:</strong> ${n.heart}</p>`;
    else if (key === "personality") body += `<p>${n.essence}</p><p><strong>מה רואים מבחוץ:</strong> ${n.outer}</p>`;
    else body += `<p>${n.essence}</p>`;
    body += `<dl class="pair"><div><dt>המתנות</dt><dd>${n.gifts}</dd></div><div><dt>הצד המאתגר</dt><dd>${n.shadow}</dd></div></dl>`;
    if (r.master) body += `<p class="note">${r.value} הוא מספר מאסטר, ולכן אינו מצומצם לספרה אחת.</p>`;
    if (r.debt) body += `<p class="note"><strong>חוב קרמי ${r.debt}.</strong> ${C.debts[r.debt]}</p>`;
    return `
      <p class="kicker">${pos.label}</p>
      <div class="d-head"><span class="d-num">${r.value}</span><div><h2 id="detailTitle">${n.name}</h2><p class="tags">${n.keywords.join(" · ")}</p></div></div>
      ${body}
      ${calcLine(key, r)}`;
  }

  function cycleDetailHtml(kind, value) {
    const n = info(N.single(value)) || {};
    const title = { year: "שנה אישית", month: "חודש אישי", day: "יום אישי" }[kind];
    const text = kind === "year" ? n.year
      : `${kind === "month" ? "החודש" : "היום"} עומד בסימן ${n.tone}. ${n.essence}`;
    return `
      <p class="kicker">${title}</p>
      <div class="d-head"><span class="d-num">${value}</span><div><h2 id="detailTitle">${n.tone}</h2><p class="tags">${n.keywords.join(" · ")}</p></div></div>
      <p>${text}</p>
      <p class="calc">המחזורים האישיים מתחלפים לפי לוח השנה האזרחי: השנה האישית מתחלפת ב־1 בינואר.</p>`;
  }

  const dialog = document.getElementById("detail");
  function openDetail(html) {
    $("#detailBody").innerHTML = html;
    if (typeof dialog.showModal === "function") { if (!dialog.open) dialog.showModal(); }
    else dialog.setAttribute("open", "");
  }
  function closeDetail() {
    if (typeof dialog.close === "function" && dialog.open) dialog.close();
    else dialog.removeAttribute("open");
  }

  /* ---------- תצוגה: המפה שלי ---------- */
  function viewHome() {
    if (!current) {
      app.innerHTML = `
        <section class="intro">
          <div class="intro-text">
            <p class="kicker">נומרולוגיה אישית</p>
            <h1>המספרים שמאחורי השם והתאריך</h1>
            <p class="lead">מזינים שם מלא ותאריך לידה, ומקבלים מפה נומרולוגית מלאה: שביל הגורל, מספרי הליבה, המחזור האישי של השנה, גילאי המעבר והשיעורים הקרמיים – עם הסבר לכל מספר ואיך הוא חושב.</p>
            <ul class="points">
              <li>עברית ואנגלית, כולל מספרי מאסטר 11, 22 ו־33</li>
              <li>התאמה זוגית בין שתי מפות</li>
              <li>הכול מחושב ונשמר אצלכם בדפדפן בלבד</li>
            </ul>
          </div>
          ${singleForm(null, "חישוב המפה")}
        </section>`;
      return;
    }
    const ch = N.chart(current);
    const lp = ch.lifePath, n = info(lp.value);
    const saved = archive.some(a => samePerson(a, current));
    const cur = ch.cycles.find(c => c.current);
    app.innerHTML = `
      <section class="hero">
        <button class="ring" type="button" data-detail="lifePath" aria-label="שביל הגורל ${lp.value} – לפירוט">
          <svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92" class="r1"/><circle cx="100" cy="100" r="78" class="r2"/><g class="dots">${[0, 40, 80, 120, 160, 200, 240, 280, 320].map((a, i) => `<circle cx="${(100 + 92 * Math.sin(a * Math.PI / 180)).toFixed(1)}" cy="${(100 - 92 * Math.cos(a * Math.PI / 180)).toFixed(1)}" r="${i + 1 === N.single(lp.value) ? 6 : 3}"${i + 1 === N.single(lp.value) ? ' class="on"' : ""}/>`).join("")}</g></svg>
          <span class="ring-num">${lp.value}</span>
        </button>
        <div class="hero-text">
          <p class="kicker">שביל הגורל · ${n.name}</p>
          <h1>${esc(current.name)}</h1>
          <p class="meta">${ltr(fmtDate(current))} · גיל ${ch.age}</p>
          <p class="tags">${n.keywords.join(" · ")}</p>
          <p class="lead">${n.path}</p>
          <div class="actions no-print">
            <button class="btn primary" type="button" data-detail="lifePath">הפירוש המלא</button>
            <button class="btn" type="button" data-action="save"${saved ? " disabled" : ""}>${saved ? "נשמר בארכיון" : "שמירה בארכיון"}</button>
            ${canPrint ? '<button class="btn" type="button" data-action="print">הדפסה</button>' : ""}
            <button class="btn ghost" type="button" data-action="new">מפה חדשה</button>
          </div>
        </div>
      </section>

      <section>
        <h2>מספרי הליבה</h2>
        <p class="sub">לחיצה על מספר פותחת את הפירוש המלא ואת דרך החישוב.</p>
        <div class="cores">
          ${["expression", "soul", "personality", "birthday", "maturity"].map(k => coreCard(k, ch[k])).join("")}
        </div>
      </section>

      <section>
        <h2>העכשיו שלך</h2>
        <div class="now">
          ${[["year", "שנה אישית", new Date().getFullYear()], ["month", "חודש אישי", C.months[new Date().getMonth()]], ["day", "יום אישי", "היום"]].map(([k, label, when]) => `
            <button class="tile" type="button" data-cycle="${k}">
              <span class="tile-num">${ch.personal[k]}</span>
              <span class="tile-body"><span class="tile-label">${label} · ${when}</span><span class="tile-tone">${info(ch.personal[k]).tone}</span></span>
            </button>`).join("")}
        </div>
        <p class="sub">${info(ch.personal.year).year}</p>
      </section>

      <section class="two">
        <div class="card">
          <h2>מפת השם</h2>
          <p class="sub">הערך של כל אות. האותיות המודגשות הן אלו שמהן מחושב דחף הנשמה.</p>
          <div class="letters">${lettersHtml(ch.words)}</div>
          ${gridHtml(ch.counts)}
          <p class="sub">${ch.dominant.length && ch.dominant.length < 4 ? `הספרה הדומיננטית בשם: <strong>${ch.dominant.join(", ")}</strong> – ${ch.dominant.map(d => info(d).name).join(", ")}.` : "אין בשם ספרה אחת שבולטת מעל האחרות."}</p>
        </div>
        <div class="card">
          <h2>התקופה הנוכחית</h2>
          <p class="sub">${cycleRange(cur)}</p>
          <div class="mini">
            <div><span class="mini-num">${cur.pinnacle}</span><div><strong>פסגה ${cur.index} מתוך 4</strong><p>${(info(cur.pinnacle) || {}).pinnacle || ""}</p></div></div>
            <div><span class="mini-num alt">${cur.challenge}</span><div><strong>האתגר שמלווה אותה</strong><p>${challengeText(cur.challenge)}</p></div></div>
          </div>
          <div class="links no-print">
            <a class="btn" href="#ages">כל הגילאים המשמעותיים</a>
            <a class="btn" href="#karma">שיעורים קרמיים${ch.lessons.length || ch.debts.length ? ` (${ch.lessons.length + ch.debts.length})` : ""}</a>
            <a class="btn" href="#couple">התאמה זוגית</a>
          </div>
        </div>
      </section>`;
  }

  const challengeText = c => (c === 0 ? C.challengeZero : (info(c) || {}).challenge || "");

  function cycleRange(c) {
    if (c.from === 0) return `מהלידה ועד גיל ${c.to} · ${ltr(`${c.fromYear}–${c.toYear}`)}`;
    if (c.to == null) return `מגיל ${c.from} והלאה · החל מ־${ltr(c.fromYear)}`;
    return `מגיל ${c.from} עד גיל ${c.to} · ${ltr(`${c.fromYear}–${c.toYear}`)}`;
  }

  /* ---------- תצוגה: גילאים משמעותיים ---------- */
  function viewAges() {
    if (!current) return needPerson("גילאים משמעותיים", "ארבע תקופות החיים, גילאי המעבר ביניהן והשנים האישיות הקרובות. כדי לחשב אותם צריך שם ותאריך לידה.");
    const ch = N.chart(current);
    const turns = ch.cycles.slice(0, 3).map(c => c.to);
    app.innerHTML = `
      ${personStrip(ch)}
      <section class="narrow-head">
        <h1>גילאים משמעותיים</h1>
        <p class="lead">החיים מתחלקים בנומרולוגיה לארבע תקופות – "פסגות" – שלכל אחת נושא משלה ואתגר שמלווה אותה. גילאי המעבר ביניהן הם נקודות של שינוי כיוון: <strong>${turns.join(", ")}</strong>.</p>
      </section>
      <ol class="timeline">
        ${ch.cycles.map(c => `
          <li class="${c.current ? "current" : ""}">
            <div class="tl-head">
              <span class="tl-num">${c.pinnacle}</span>
              <div>
                <h2>פסגה ${c.index} · ${(info(c.pinnacle) || {}).name || ""}${c.current ? ' <span class="badge">עכשיו</span>' : ""}</h2>
                <p class="meta">${cycleRange(c)}</p>
              </div>
            </div>
            <p>${(info(c.pinnacle) || {}).pinnacle || ""}</p>
            <p class="chal"><strong>אתגר ${c.challenge}:</strong> ${challengeText(c.challenge)}</p>
          </li>`).join("")}
      </ol>
      <section>
        <h2>השנים האישיות</h2>
        <p class="sub">מחזור של תשע שנים שחוזר על עצמו. כל שנה אישית מתחילה ב־1 בינואר.</p>
        <div class="table-wrap">
          <table class="years">
            <thead><tr><th scope="col">שנה</th><th scope="col">גיל</th><th scope="col">שנה אישית</th><th scope="col">הנושא</th></tr></thead>
            <tbody>
              ${ch.years.map(y => `<tr class="${y.current ? "current" : ""}"><td>${y.year}</td><td>${y.age}</td><td><span class="pill">${y.number}</span></td><td>${info(y.number).tone}${y.current ? ' <span class="badge">השנה</span>' : ""}</td></tr>`).join("")}
            </tbody>
          </table>
        </div>
      </section>`;
  }

  /* ---------- תצוגה: שיעורים קרמיים ---------- */
  function viewKarma() {
    if (!current) return needPerson("שיעורים קרמיים", "הספרות שחסרות בשם מצביעות על תכונות שכדאי לפתח, ומספרי החוב הקרמי – על שיעורים שחוזרים. כדי לחשב אותם צריך שם ותאריך לידה.");
    const ch = N.chart(current);
    const lessons = ch.lessons.length
      ? `<div class="cards">${ch.lessons.map(l => `<article class="card lesson"><span class="mini-num">${l}</span><div><h3>שיעור ${l} · ${info(l).name}</h3><p>${info(l).lesson}</p></div></article>`).join("")}</div>`
      : `<p class="card empty-note">כל הספרות 1–9 מופיעות בשם – אין שיעור קרמי בולט. זה מעיד על בסיס רחב של יכולות.</p>`;
    const debts = ch.debts.length
      ? `<div class="cards">${ch.debts.map(d => `<article class="card lesson"><span class="mini-num alt">${d.number}</span><div><h3>חוב קרמי ${d.number}</h3><p class="meta">מופיע ב${C.positions[d.key].label}</p><p>${C.debts[d.number]}</p></div></article>`).join("")}</div>`
      : `<p class="card empty-note">המספרים 13, 14, 16 ו־19 אינם מופיעים בחישובי המפה – אין חוב קרמי.</p>`;
    app.innerHTML = `
      ${personStrip(ch)}
      <section class="narrow-head">
        <h1>שיעורים קרמיים</h1>
        <p class="lead">שני סוגי שיעורים עולים מהמפה: ספרות ש<strong>חסרות בשם</strong> ומצביעות על תכונות שכדאי לפתח, ו<strong>מספרי חוב קרמי</strong> שמסתתרים בחישוב עצמו.</p>
      </section>
      <section>
        <h2>ספרות חסרות בשם</h2>
        <div class="two">
          <div class="card">${gridHtml(ch.counts)}<div class="letters">${lettersHtml(ch.words)}</div></div>
          <div>${lessons}</div>
        </div>
      </section>
      <section>
        <h2>חוב קרמי</h2>
        <p class="sub">כשאחד המספרים 13, 14, 16 או 19 מופיע בדרך לצמצום של מספר ליבה, הוא נחשב לשיעור שחוזר ומבקש תשומת לב.</p>
        ${debts}
      </section>`;
  }

  /* ---------- תצוגה: התאמה זוגית ---------- */
  function viewCouple() {
    const form = `
      <form class="card pform couple-form no-print" data-form="couple" novalidate>
        <div class="two">
          ${personFields("a", current, "הצד הראשון")}
          ${personFields("b", partner, "הצד השני")}
        </div>
        <p class="err" role="alert" hidden></p>
        <button class="btn primary" type="submit">חישוב ההתאמה</button>
      </form>`;
    let result = "";
    if (current && partner) {
      const A = N.chart(current), B = N.chart(partner), cmp = N.compatibility(A, B);
      const level = C.levels[cmp.level], circ = 2 * Math.PI * 52;
      const note = s => (s == null ? "אין נתון" : s >= 85 ? C.pairNotes.high : s >= 70 ? C.pairNotes.good : s >= 55 ? C.pairNotes.mid : C.pairNotes.low);
      result = `
        <section class="match">
          <div class="score" role="img" aria-label="ציון התאמה ${cmp.total} מתוך 100">
            <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="track"/><circle cx="60" cy="60" r="52" class="fill" stroke-dasharray="${(circ * cmp.total / 100).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 60 60)"/></svg>
            <span><b>${cmp.total}</b><i>מתוך 100</i></span>
          </div>
          <div>
            <p class="kicker">${esc(current.name)} · ${esc(partner.name)}</p>
            <h2>${level.title}</h2>
            <p class="lead">${level.text}</p>
          </div>
        </section>
        <section>
          <h2>השוואה לפי מספרים</h2>
          <div class="rows">
            ${cmp.parts.map(p => `
              <div class="row card">
                <div class="row-nums"><span class="mini-num">${num(p.a)}</span><span class="amp" aria-hidden="true">+</span><span class="mini-num">${num(p.b)}</span></div>
                <div class="row-body">
                  <h3>${C.positions[p.key].label} <span class="meta">${C.positions[p.key].short}</span></h3>
                  <p>${p.a && p.b ? `${info(p.a).name} מול ${info(p.b).name}. ` : ""}${note(p.score)}</p>
                </div>
                <div class="bar" aria-hidden="true"><span style="width:${p.score || 0}%"></span></div>
              </div>`).join("")}
          </div>
        </section>
        <section class="card bond">
          <span class="mini-num alt">${cmp.bond}</span>
          <div><h2>מספר הקשר: ${cmp.bond} · ${info(cmp.bond).name}</h2><p>${info(cmp.bond).bond}</p><p class="sub">מחושב מחיבור שבילי הגורל של שניכם.</p></div>
        </section>`;
    }
    app.innerHTML = `
      <section class="narrow-head">
        <h1>התאמה זוגית</h1>
        <p class="lead">משווים שתי מפות – שביל הגורל, מספר הביטוי ודחף הנשמה – ומקבלים תמונה של נקודות החיבור והחיכוך. מתאים גם לשותפות עסקית או לחברות.</p>
      </section>
      ${form}
      ${result}`;
  }

  /* ---------- תצוגה: ארכיון ---------- */
  function viewArchive() {
    const list = archive.length
      ? `<ul class="arch">${archive.map((p, i) => {
          const lp = N.chart(p).lifePath.value;
          return `<li class="card"><span class="mini-num">${lp}</span><div class="arch-body"><strong>${esc(p.name)}</strong><span class="meta">${ltr(fmtDate(p))} · ${info(lp).name}</span></div><div class="arch-act"><button class="btn small primary" type="button" data-action="open" data-i="${i}">פתיחה</button><button class="btn small ghost" type="button" data-action="delete" data-i="${i}" aria-label="מחיקת המפה של ${esc(p.name)}">מחיקה</button></div></li>`;
        }).join("")}</ul>`
      : `<p class="card empty-note">הארכיון ריק. אחרי חישוב מפה אפשר לשמור אותה כאן בלחיצה על "שמירה בארכיון".</p>`;
    app.innerHTML = `
      <section class="narrow-head">
        <h1>ארכיון</h1>
        <p class="lead">המפות ששמרתם. הן נשמרות בדפדפן הזה בלבד – במכשיר אחר או אחרי ניקוי נתוני הגלישה הן לא יופיעו.</p>
      </section>
      ${list}`;
  }

  /* ---------- תצוגה: שיטת החישוב ---------- */
  function viewMethod() {
    app.innerHTML = `
      <article class="prose">
        <h1>שיטת החישוב</h1>
        <p class="lead">כל מספר במפה מחושב לפי כללים קבועים וגלויים. כך זה עובד.</p>

        <h2>צמצום</h2>
        <p>כל סכום מצומצם על ידי חיבור הספרות שלו עד שמתקבלת ספרה אחת. לדוגמה: ${ltr("49 → 13 → 4")}. המספרים 11, 22 ו־33 הם מספרי מאסטר ואינם מצומצמים.</p>

        <h2>ערכי האותיות</h2>
        <p>בעברית משתמשים בגימטריה קטנה – הערך של כל אות מצומצם לספרה אחת. אותיות סופיות שוות לאות הרגילה.</p>
        <div class="table-wrap"><table class="values">
          <tbody>
            <tr><th scope="row">1</th><td>א · י · ק</td><th scope="row">2</th><td>ב · כ · ר</td><th scope="row">3</th><td>ג · ל · ש</td></tr>
            <tr><th scope="row">4</th><td>ד · מ · ת</td><th scope="row">5</th><td>ה · נ</td><th scope="row">6</th><td>ו · ס</td></tr>
            <tr><th scope="row">7</th><td>ז · ע</td><th scope="row">8</th><td>ח · פ</td><th scope="row">9</th><td>ט · צ</td></tr>
          </tbody>
        </table></div>
        <p>בשמות באנגלית משתמשים בטבלה הפיתגוראית: ${ltr("A=1, B=2 … I=9, J=1")} וכן הלאה.</p>

        <h2>מספרי הליבה</h2>
        <ul>
          <li><strong>שביל הגורל</strong> – מצמצמים בנפרד את היום, את החודש ואת השנה, מחברים ומצמצמים שוב.</li>
          <li><strong>מספר הביטוי</strong> – כל אותיות השם. כל מילה מצומצמת בנפרד, ואז מחברים.</li>
          <li><strong>דחף הנשמה</strong> – רק האותיות א, ה, ו, י, ע (באנגלית: ${ltr("A, E, I, O, U")}).</li>
          <li><strong>מספר האישיות</strong> – כל שאר האותיות.</li>
          <li><strong>מספר יום הלידה</strong> – היום בחודש, מצומצם.</li>
          <li><strong>מספר הבגרות</strong> – שביל הגורל ועוד מספר הביטוי.</li>
        </ul>

        <h2>מחזורים ותקופות</h2>
        <ul>
          <li><strong>שנה אישית</strong> – יום הלידה + חודש הלידה + השנה הנוכחית. <strong>חודש אישי</strong> – השנה האישית + החודש הנוכחי. <strong>יום אישי</strong> – החודש האישי + היום בחודש.</li>
          <li><strong>פסגות</strong> – ארבע תקופות: חודש + יום; יום + שנה; סכום שתי הראשונות; חודש + שנה. הראשונה מסתיימת בגיל 36 פחות שביל הגורל, וכל אחת מהבאות נמשכת תשע שנים.</li>
          <li><strong>אתגרים</strong> – ההפרשים בין אותם מרכיבים, אחד לכל פסגה.</li>
        </ul>

        <h2>שיעורים קרמיים</h2>
        <p>ספרה שאינה מופיעה באף אות בשם נחשבת לשיעור. חוב קרמי מזוהה כשאחד המספרים 13, 14, 16 או 19 מופיע בשרשרת הצמצום של מספר ליבה.</p>

        <h2>ציון ההתאמה הזוגית</h2>
        <p>הציון הוא כלל אצבע של האפליקציה ולא "אמת" נומרולוגית אחת. הוא משקלל שלוש השוואות: שביל הגורל (50%), מספר הביטוי (30%) ודחף הנשמה (20%). מספרים מאותה משפחה – ${ltr("1·5·7")}, ${ltr("2·4·8")}, ${ltr("3·6·9")} – מקבלים את הציון הגבוה ביותר.</p>

        <h2>חשוב לדעת</h2>
        <p>יש בנומרולוגיה כמה אסכולות, והן נבדלות בפרטים – למשל אילו אותיות נחשבות תנועות, או אם משתמשים בשם שניתן בלידה או בשם הנוכחי. האפליקציה בחרה שיטה אחת ועקבית; תוצאות ממקורות אחרים עשויות להיות שונות. כדאי להזין את השם כפי שאתם משתמשים בו, ואפשר לנסות גם את השם המלא מהלידה ולהשוות.</p>
      </article>`;
  }

  /* ---------- ניתוב ---------- */
  const routes = { "": viewHome, couple: viewCouple, ages: viewAges, karma: viewKarma, archive: viewArchive, method: viewMethod };
  function route() {
    const key = location.hash.replace(/^#\/?/, "").split(/[/?]/)[0];
    const view = routes[key] || viewHome;
    closeDetail();
    view();
    document.querySelectorAll("#nav a").forEach(a => {
      const on = a.dataset.nav === (routes[key] ? key : "");
      a.classList.toggle("on", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  }
  function rerender() { route(); }

  /* ---------- אירועים ---------- */
  document.addEventListener("submit", e => {
    const form = e.target.closest("form[data-form]");
    if (!form) return;
    e.preventDefault();
    if (form.dataset.form === "main") {
      const res = readPerson(form, "p");
      if (res.error) return showFormError(form, res);
      current = res.person;
      store.set("nm.current", current);
      rerender();
      window.scrollTo(0, 0);
    } else if (form.dataset.form === "couple") {
      const a = readPerson(form, "a", "הצד הראשון");
      if (a.error) return showFormError(form, a);
      const b = readPerson(form, "b", "הצד השני");
      if (b.error) return showFormError(form, b);
      current = a.person; partner = b.person;
      store.set("nm.current", current);
      store.set("nm.partner", partner);
      rerender();
      const target = $(".match");
      if (target) target.scrollIntoView({ block: "start" });
    }
  });

  document.addEventListener("click", e => {
    const skip = e.target.closest(".skip");
    if (skip) { e.preventDefault(); app.focus(); return; }
    const t = e.target.closest("[data-detail],[data-cycle],[data-action],[data-close]");
    if (!t) { if (e.target === dialog) closeDetail(); return; }
    if (t.hasAttribute("data-close")) return closeDetail();
    if (t.dataset.detail && current) return openDetail(detailHtml(t.dataset.detail, N.chart(current)));
    if (t.dataset.cycle && current) return openDetail(cycleDetailHtml(t.dataset.cycle, N.chart(current).personal[t.dataset.cycle]));
    const act = t.dataset.action, i = parseInt(t.dataset.i, 10);
    if (act === "save" && current && !archive.some(a => samePerson(a, current))) {
      archive.unshift({ name: current.name, d: current.d, m: current.m, y: current.y });
      store.set("nm.archive", archive);
      rerender();
    } else if (act === "print") {
      window.print();
    } else if (act === "new") {
      current = null;
      store.set("nm.current", null);
      rerender();
      window.scrollTo(0, 0);
    } else if (act === "open" && archive[i]) {
      current = archive[i];
      store.set("nm.current", current);
      location.hash = "";
    } else if (act === "delete" && archive[i]) {
      archive.splice(i, 1);
      store.set("nm.archive", archive);
      rerender();
    }
  });

  $("#themeBtn").addEventListener("click", () => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = dark ? "light" : "dark";
    store.set("nm.theme", root.dataset.theme);
  });

  window.addEventListener("hashchange", () => { route(); window.scrollTo(0, 0); });
  route();
})();
