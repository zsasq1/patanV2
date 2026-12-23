// Делает уменьшенные WebP-версии фото, чтобы сайт быстро открывался на телефоне.
// Запуск из корня репозитория:  node tools/make-img.js      (нужен cwebp: brew install webp)
// Запускать после того, как добавили, заменили или удалили фото. Исходные JPG не меняются — их открывает просмотр с увеличением.
//
// Берёт все фото из data/preparaty.js и k2/data/preparaty.js и копии макропрепаратов из macro-fc. Для img/src/x.jpg получаются:
//   img/web/src/x-t.webp    — миниатюра (квадрат 192)
//   img/web/src/x-480.webp  — компьютер с обычным экраном (если исходник шире 480)
//   img/web/src/x-800.webp  — телефон и чёткие экраны (или ширина исходника, если он уже)
//   img/web/src/x-1080.webp — карточки на большом чётком экране (если исходник шире 1080)
// В конец preparaty.js дописывает window.FOTO — размеры фото: по нему app.js знает, что уменьшенные версии есть.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawnSync, execFile } = require("child_process");

const ROOT = path.join(__dirname, "..");
const PARTS = ["", "k2/"];
const THUMB = 192;
// q — обычное качество (в нежных однотонных снимках видна любая потеря); если снимок целиком из мелких
// деталей и файл выходит тяжёлым (больше heavy бит на точку), хватает lowQ — на глаз разницы нет
const Q = { q: 82, lowQ: 74, heavy: 1.3, thumb: 74 };
const COMMON = ["-quiet", "-m", "6", "-sharp_yuv", "-metadata", "icc"];
// поменяли настройки — все версии пересоздаются
const SETTINGS = JSON.stringify([THUMB, 480, 800, 1080, Q, COMMON]);

const MARK_START = "/* ↓ размеры фото: создаёт tools/make-img.js, руками не править */";
const MARK_END = "/* ↑ размеры фото */";

function findCwebp() {
  return ["/opt/homebrew/bin/cwebp", "/usr/local/bin/cwebp", "cwebp"].find(function (c) {
    const r = spawnSync(c, ["-version"]);
    return !r.error && r.status === 0;
  });
}
const CWEBP = findCwebp();
if (!CWEBP) {
  console.error("Не найдена программа cwebp — без неё уменьшенные фото не сделать.\nУстановите её командой:  brew install webp\nи запустите скрипт ещё раз. Сайт работает и так: без уменьшенной версии показывается исходное фото.");
  process.exit(1);
}

/* ---------- размер картинки и поворот из EXIF ---------- */
function imageInfo(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), turn: 1 };
  if (b.length < 4 || b.readUInt16BE(0) !== 0xffd8) return null;
  let i = 2, turn = 1;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xff || m === 0x01 || (m >= 0xd0 && m <= 0xd8)) { i += m === 0xff ? 1 : 2; continue; }
    const len = b.readUInt16BE(i + 2);
    if (m === 0xe1 && b.toString("latin1", i + 4, i + 10) === "Exif\0\0") turn = exifTurn(b.subarray(i + 10, i + 2 + len));
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5), turn };
    }
    i += 2 + len;
  }
  return null;
}
function exifTurn(t) {
  try {
    const le = t.toString("latin1", 0, 2) === "II";
    const u16 = (o) => (le ? t.readUInt16LE(o) : t.readUInt16BE(o));
    const dir = le ? t.readUInt32LE(4) : t.readUInt32BE(4);
    for (let k = 0; k < u16(dir); k++) {
      const o = dir + 2 + k * 12;
      if (u16(o) === 0x0112) return u16(o + 8);
    }
  } catch (e) { /* испорченный EXIF — считаем, что поворота нет */ }
  return 1;
}

/* ---------- cwebp ---------- */
function cwebp(args) {
  return new Promise(function (ok, fail) {
    execFile(CWEBP, args, function (err, out, msg) { if (err) fail(new Error(String(msg || err.message).trim())); else ok(); });
  });
}
async function encode(job) {
  const tmp = job.out + ".tmp";
  fs.mkdirSync(path.dirname(job.out), { recursive: true });
  const run = (q) => cwebp(COMMON.concat(["-q", String(q)], job.args, [job.file, "-o", tmp]));
  await run(job.thumb ? Q.thumb : Q.q);
  if (!job.thumb && fs.statSync(tmp).size * 8 / (job.w * job.h) > Q.heavy) await run(Q.lowQ);
  fs.renameSync(tmp, job.out);
}
function versions(photo) {
  const { w, h } = photo;
  const side = Math.min(w, h), t = Math.min(THUMB, side);
  const list = [{
    name: "t", thumb: true, w: t, h: t,
    args: ["-crop", String((w - side) >> 1), String((h - side) >> 1), String(side), String(side), "-resize", String(t), String(t)]
  }];
  [480, 800, 1080].forEach(function (max) {
    if (max !== 800 && w <= max) return;
    const vw = Math.min(w, max), vh = Math.round(h * vw / w);
    list.push({ name: String(max), w: vw, h: vh, args: vw < w ? ["-resize", String(vw), String(vh)] : [] });
  });
  return list;
}

/* ---------- один раздел сайта ---------- */
async function part(dir) {
  const problems = [];
  const dataFile = path.join(ROOT, dir, "data/preparaty.js");
  const webDir = path.join(ROOT, dir, "img/web");
  const cacheFile = path.join(webDir, "versions.json");
  const code = fs.readFileSync(dataFile, "utf8");
  const win = {};
  new Function("window", code)(win);

  const srcs = [];
  const add = (s) => { if (srcs.indexOf(s) === -1) srcs.push(s); };
  ["micro", "macro"].forEach(function (kind) {
    (win.PREPARATY[kind] || []).forEach(function (g) {
      g.items.forEach(function (it) {
        (it.photos || []).forEach(function (p) {
          add(p.src);
          if (kind === "macro") add(p.src.replace("img/macro/", "img/macro-fc/")); // то же правило, что fcPhoto в app.js
        });
      });
    });
  });

  let cache = {};
  try { cache = JSON.parse(fs.readFileSync(cacheFile, "utf8")); } catch (e) { /* первый запуск */ }
  const photos = [], jobs = [], keep = new Set();
  srcs.forEach(function (src) {
    const file = path.join(ROOT, dir, src);
    if (!/^img\/(?!web\/).+\.(jpe?g|png)$/i.test(src)) { problems.push(dir + src + " — ожидается JPG или PNG в папке img/"); return; }
    if (!fs.existsSync(file)) {
      problems.push(dir + src + " — файла нет" + (/\/macro-fc\//.test(src) ? " (это копия с закрашенной этикеткой: без неё до ответа не будет фото)" : ""));
      return;
    }
    const b = fs.readFileSync(file);
    const info = imageInfo(b);
    if (!info) { problems.push(dir + src + " — не удалось прочитать картинку"); return; }
    if (info.turn > 1) {
      problems.push(dir + src + " — снимок повёрнут только пометкой в файле; откройте его в «Просмотре», поверните, сохраните и запустите скрипт ещё раз (пока покажется исходное фото)");
      return;
    }
    const photo = { src, w: info.w, h: info.h, ok: true, key: crypto.createHash("md5").update(SETTINGS).update(b).digest("hex").slice(0, 12) };
    photos.push(photo);
    versions(photo).forEach(function (v) {
      v.file = file;
      v.photo = photo;
      v.out = path.join(ROOT, dir, src.replace(/^img\//, "img/web/").replace(/\.\w+$/, "-" + v.name + ".webp"));
      if (keep.has(v.out)) { problems.push(dir + src + " — есть другое фото с тем же именем"); photo.ok = false; return; }
      keep.add(v.out);
      if (cache[src] !== photo.key || !fs.existsSync(v.out)) jobs.push(v);
    });
  });

  // по одному процессу на ядро
  let next = 0;
  async function worker() {
    while (next < jobs.length) {
      const job = jobs[next++];
      try { await encode(job); }
      catch (e) {
        if (job.photo.ok) problems.push(dir + job.photo.src + " — cwebp: " + e.message);
        job.photo.ok = false;
      }
    }
  }
  await Promise.all(os.cpus().map(worker));

  // лишние версии (фото убрали или переименовали) — удаляем, но только в img/web/
  let removed = 0;
  (function clean(d) {
    if (!fs.existsSync(d)) return;
    fs.readdirSync(d, { withFileTypes: true }).forEach(function (f) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) { clean(p); if (!fs.readdirSync(p).length) fs.rmdirSync(p); }
      else if (/\.webp(\.tmp)?$/.test(f.name) && !keep.has(p)) { fs.unlinkSync(p); removed++; }
    });
  })(webDir);

  const good = photos.filter((p) => p.ok);
  const newCache = {};
  good.forEach((p) => { newCache[p.src] = p.key; });
  if (good.length) writeIfChanged(cacheFile, JSON.stringify(newCache, null, 1) + "\n");

  const block = MARK_START + "\nwindow.FOTO = {\n" + good.map((p) => JSON.stringify(p.src) + ":[" + p.w + "," + p.h + "]").join(",\n") + "\n};\n" + MARK_END + "\n";
  const a = code.indexOf(MARK_START), z = code.indexOf(MARK_END);
  writeIfChanged(dataFile, a !== -1 && z > a
    ? code.slice(0, a) + block + code.slice(z + MARK_END.length).replace(/^\n/, "")
    : code.replace(/\n*$/, "\n\n") + block);

  let size = 0;
  keep.forEach(function (f) { if (fs.existsSync(f)) size += fs.statSync(f).size; });
  console.log((dir || "./") + "img/web: фото — " + good.length + ", новых файлов — " + jobs.length + ", удалено — " + removed + ", всего " + (size / 1048576).toFixed(1) + " МБ");
  return problems;
}
function writeIfChanged(file, text) {
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === text) return;
  fs.writeFileSync(file, text);
}

(async function () {
  let problems = [];
  for (const dir of PARTS) problems = problems.concat(await part(dir));
  if (problems.length) {
    console.error("\nНе получилось:\n— " + problems.join("\n— "));
    process.exit(1);
  }
})();
