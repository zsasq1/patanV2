// Одна команда после любой правки сайта, до публикации:  node tools/build.js
//   1) MD-файлы для нейросети (tools/make-md.js);
//   2) уменьшенные фото (tools/make-img.js, если он есть);
//   3) адреса css, js и шрифтов с меткой содержимого (?v=…) в HTML и style.css, версия сайта в HTML и sw.js.
// Без метки браузер и sw.js не узнают, что файл изменился, и покажут прежний.
// Проверка без изменений файлов:  node tools/build.js --check   (код 1, если метки не совпадают с файлами)
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const PAGES = ["index.html", "voprosy/index.html", "kartochki/index.html", "k2/index.html", "k2/voprosy/index.html", "k2/kartochki/index.html"];
const CSS = "assets/style.css";
const SW = "sw.js";
const PHOTO_DIRS = ["img", "k2/img"];
const CHECK = process.argv.includes("--check");

const abs = (f) => path.join(ROOT, f);
const read = (f) => fs.readFileSync(abs(f), "utf8");
const hash = (data, n) => crypto.createHash("sha256").update(data).digest("hex").slice(0, n);
function stop(msg) { console.error(msg); process.exit(1); }

/* ---------- 1–2: файлы, которые собираются из данных ---------- */
let failed = false;
function run(script, needed) {
  if (!fs.existsSync(abs(script))) return;
  const r = spawnSync(process.execPath, [abs(script)], { cwd: ROOT, stdio: "inherit" });
  if (r.status === 0) return;
  if (needed) stop("\nОшибка в " + script + " — сборка остановлена.");
  failed = true;
  console.error("\nВнимание: " + script + " не сработал, уменьшенные фото не обновлены.");
}
if (!CHECK) {
  run("tools/make-md.js", true);
  run("tools/make-img.js", false);
}

/* ---------- 3: метки ---------- */
const files = {};   // путь от корня → метка; список уходит в sw.js
const out = {};     // что должно быть записано
function stamp(from, url) {
  const file = path.posix.join(path.posix.dirname(from), url);
  if (!fs.existsSync(abs(file))) stop("В " + from + " подключён файл, которого нет: " + url);
  if (!files[file]) files[file] = hash(out[file] !== undefined ? out[file] : fs.readFileSync(abs(file)), 10);
  return url + "?v=" + files[file];
}
// style.css — первым: его метка зависит от меток шрифтов
out[CSS] = read(CSS).replace(/url\("(?!data:|https?:)([^"?]+\.woff2)(?:\?v=[0-9a-f]*)?"\)/g, (m, url) => 'url("' + stamp(CSS, url) + '")');
PAGES.forEach((p) => {
  out[p] = read(p).replace(/\b(href|src)="(?!data:|https?:|\/\/)([^"?]+\.(?:css|js|woff2))(?:\?v=[0-9a-f]*)?"/g, (m, attr, url) => attr + '="' + stamp(p, url) + '"');
  if (!/ data-build="[0-9a-f]*"/.test(out[p])) stop("В " + p + " нет data-build=\"\" у assets/start.js — без него sw.js не узнает версию страницы.");
});

// фото подключаются без метки, поэтому их хеши sw.js знает сам
const photos = {};
PHOTO_DIRS.forEach(function walk(dir) {
  if (!fs.existsSync(abs(dir))) return;
  fs.readdirSync(abs(dir), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).forEach((f) => {
    const file = dir + "/" + f.name;
    if (f.isDirectory()) walk(file);
    else if (/\.(jpe?g|png|webp|avif)$/i.test(f.name)) (photos[dir + "/"] = photos[dir + "/"] || {})[f.name] = hash(fs.readFileSync(abs(file)), 6);
  });
});

// версия сайта меняется от любой правки: в файлах, фото, разметке страниц или самом sw.js
const sw = read(SW);
const BLOCK = /(\/\* build:begin[^\n]*\n)[\s\S]*?(\/\* build:end \*\/)/;
if (!BLOCK.test(sw)) stop("В sw.js нет отметок build:begin и build:end.");
const noBuild = (html) => html.replace(/ data-build="[0-9a-f]*"/, ' data-build=""');
const sorted = {};
Object.keys(files).sort().forEach((f) => { sorted[f] = files[f]; });
const version = hash(JSON.stringify([sorted, photos, PAGES.map((p) => noBuild(out[p])), sw.replace(BLOCK, "")]), 10);
PAGES.forEach((p) => { out[p] = noBuild(out[p]).replace(' data-build=""', ' data-build="' + version + '"'); });
const lines = (o) => "{\n" + Object.keys(o).map((k) => "  " + JSON.stringify(k) + ": " + JSON.stringify(o[k])).join(",\n") + "\n}";
out[SW] = sw.replace(BLOCK, (m, begin, end) => begin +
  "var VERSION = " + JSON.stringify(version) + ";\nvar FILES = " + lines(sorted) + ";\nvar PHOTOS = " + lines(photos) + ";\n" + end);

const changed = Object.keys(out).filter((f) => read(f) !== out[f]);
if (CHECK) {
  if (changed.length) stop("Метки версий не совпадают с файлами: " + changed.join(", ") + "\nВыполните: node tools/build.js");
  console.log("Метки версий в порядке, версия сайта " + version);
} else {
  changed.forEach((f) => fs.writeFileSync(abs(f), out[f]));
  console.log("Версия сайта " + version + (changed.length ? ", обновлено: " + changed.join(", ") : ", без изменений"));
  if (failed) process.exitCode = 1;
}
