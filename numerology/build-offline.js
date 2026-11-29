/* בונה גרסה מקומית בקובץ אחד: כל הקוד, העיצוב, הגופנים והסמל בתוך HTML יחיד.
   את הקובץ שנוצר אפשר לפתוח בלחיצה כפולה, בלי שרת ובלי אינטרנט.
   הרצה: node numerology/build-offline.js */
"use strict";
const fs = require("fs");
const path = require("path");

const dir = __dirname;
const read = f => fs.readFileSync(path.join(dir, f), "utf8");
const OUT = "מפת-המספרים.html";

/* גופנים: מחליפים כל url(fonts/x.woff2) בנתונים מוטמעים */
const fonts = read("fonts.css").replace(/url\((fonts\/[^)]+\.woff2)\)/g, (_, file) =>
  `url(data:font/woff2;base64,${fs.readFileSync(path.join(dir, file)).toString("base64")})`);

const icon = "data:image/svg+xml;base64," + Buffer.from(read("icon.svg")).toString("base64");

/* "</script" בתוך קוד מוטמע היה סוגר את התגית מוקדם מדי */
const inlineScript = f => `<script>\n${read(f).replace(/<\/script/gi, "<\\/script")}\n</script>`;
const inlineStyle = css => `<style>\n${css.replace(/<\/style/gi, "<\\/style")}\n</style>`;

let html = read("index.html");
const swaps = [
  [/<link rel="manifest"[^>]*>\n/, ""],
  [/<link rel="icon"[^>]*>/, `<link rel="icon" href="${icon}" type="image/svg+xml">`],
  [/<link rel="stylesheet" href="fonts\.css[^"]*">/, () => inlineStyle(fonts)],
  [/<link rel="stylesheet" href="style\.css[^"]*">/, () => inlineStyle(read("style.css"))],
  [/<script src="engine\.js[^"]*"><\/script>/, () => inlineScript("engine.js")],
  [/<script src="content\.js[^"]*"><\/script>/, () => inlineScript("content.js")],
  [/<script src="app\.js[^"]*"><\/script>/, () => inlineScript("app.js")]
];
for (const [re, rep] of swaps) {
  if (!re.test(html)) throw new Error("לא נמצא בקובץ index.html: " + re);
  html = html.replace(re, rep);
}

const leftover = html.match(/(?:src|href)="(?!data:|#)[^"]+"/g);
if (leftover) throw new Error("נשארו הפניות לקבצים חיצוניים: " + leftover.join(", "));

html = html.replace("<head>", "<head>\n<!-- קובץ שנבנה אוטומטית מ-numerology/ על ידי build-offline.js. לא לערוך ידנית. -->");
fs.writeFileSync(path.join(dir, OUT), html);
console.log(`נוצר ${OUT} (${Math.round(Buffer.byteLength(html) / 1024)}KB)`);

/* --page <קובץ>: גרסה לדף מארח שעוטף את התוכן בעצמו (בלי doctype/html/head/body).
   כיוון הכתיבה והשפה נקבעים בסקריפט, כי אין תגית html משלנו. */
const pageArg = process.argv.indexOf("--page");
if (pageArg > 0) {
  const target = process.argv[pageArg + 1];
  if (!target) throw new Error("חסר נתיב אחרי --page");
  const body = html
    .replace(/<!doctype html>\s*/i, "")
    .replace(/<html[^>]*>\s*/i, "")
    .replace(/<\/?head>\s*/gi, "")
    .replace(/<\/?body>\s*/gi, "")
    .replace(/<\/html>\s*$/i, "")
    .replace(/<meta charset[^>]*>\s*/i, "")
    .replace(/<meta name="viewport"[^>]*>\s*/i, "")
    .replace(/(<title>[^<]*<\/title>)/, '$1\n<script>document.documentElement.lang = "he"; document.documentElement.dir = "rtl";</script>');
  fs.writeFileSync(target, body);
  console.log(`נוצר ${target} (${Math.round(Buffer.byteLength(body) / 1024)}KB)`);
}
