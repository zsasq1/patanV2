// Собирает MD-файлы «для нейросети» из данных сайта: ответы на вопросы + все микро- и макропрепараты.
// Запускается вместе со всем остальным командой  node tools/build.js
// Результат: data/patanatomiya-k1.md и k2/data/patanatomiya-k2.md (их скачивают кнопкой «Скачать MD»).
// После любой правки data/*.js или k2/data/*.js файл нужно пересобрать. Дата выгрузки меняется только вместе с текстом.
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SITE = "https://zsasq1.github.io/patanV2/";

const KOLS = [
  {
    dir: "data", out: "data/patanatomiya-k1.md", url: SITE, k: 1,
    title: "Патологическая анатомия — итоговое занятие № 1 (коллоквиум 1)",
    topics: "общая патанатомия, некроз, дистрофии (паренхиматозные, стромально-сосудистые, смешанные, минеральные), расстройства кровообращения",
    sources: "лекции проф. Н. С. Федоровской (в строке «Источник» — «А → Тема N»), рабочая тетрадь № 1 кафедры, Киров, 2015 («Б → Занятие N»)"
  },
  {
    dir: "k2/data", out: "k2/data/patanatomiya-k2.md", url: SITE + "k2/", k: 2,
    title: "Патологическая анатомия — итоговое занятие № 2 (коллоквиум 2)",
    topics: "воспаление (экссудативное, продуктивное, гранулёмы), иммунопатология и ВИЧ, компенсаторные процессы и патология клетки, опухоли (общее учение, эпителиальные, мезенхимальные, нервной системы, меланинобразующей ткани, тератомы)",
    sources: "лекции проф. Н. С. Федоровской 6–14 («Лекция N»), рабочая тетрадь № 1 кафедры, Киров, 2015 («Тетрадь, занятие N»)"
  }
];

/* ---------- загрузка данных (файлы пишут в window.*) ---------- */
function load(file) {
  const sandbox = { window: {} };
  const code = fs.readFileSync(path.join(ROOT, file), "utf8");
  new Function("window", code)(sandbox.window);
  return sandbox.window;
}

/* ---------- маленький HTML → Markdown ---------- */
const VOID = new Set(["br", "img", "hr"]);
function parse(html) {
  const root = { tag: "#root", attrs: "", kids: [] };
  const stack = [root];
  const re = /<\/?([a-zA-Z][a-zA-Z0-9]*)([^>]*)>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    const top = stack[stack.length - 1];
    if (m[3] !== undefined) { top.kids.push({ text: m[3] }); continue; }
    const tag = m[1].toLowerCase();
    if (m[0][1] === "/") {
      for (let i = stack.length - 1; i > 0; i--) if (stack[i].tag === tag) { stack.length = i; break; }
      continue;
    }
    const node = { tag, attrs: m[2], kids: [] };
    top.kids.push(node);
    if (!VOID.has(tag) && !/\/\s*$/.test(m[2])) stack.push(node);
  }
  return root;
}
const BLOCK = new Set(["p", "div", "ul", "ol", "li", "table", "thead", "tbody", "tr", "td", "th", "h2", "h3", "h4"]);
function attr(node, name) {
  const m = new RegExp(name + '="([^"]*)"').exec(node.attrs || "");
  return m ? m[1] : "";
}
function inline(node) {
  if (node.text !== undefined) return node.text.replace(/\s+/g, " ");
  const inner = node.kids.map(inline).join("");
  switch (node.tag) {
    case "b": case "strong": case "dfn": return wrap(inner, "**");
    case "i": case "em": return wrap(inner, "*");
    case "br": return " ";
    case "a": {
      const href = attr(node, "href");
      return href ? "[" + inner.trim() + "](" + href + ")" : inner;
    }
    case "span": { // ★-вставка внутри фразы — в скобках, чтобы было видно, где она кончается
      const t = inner.trim();
      return /\bstar\b/.test(attr(node, "class")) && /^★\s*\S/.test(t) ? inner.replace(t, () => "[" + t + "]") : inner;
    }
    default: return inner; // u и т. п. — просто текст
  }
}
function wrap(s, mark) {
  const t = s.trim();
  if (!t) return s;
  const lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0];
  return lead + mark + t + mark + tail;
}
function tidy(s) { return s.replace(/[ \t]+/g, " ").replace(/ ([,.;:)])/g, "$1").trim(); }

// блоки → массив строк (абзацы разделены пустой строкой)
function blocks(node, indent) {
  indent = indent || "";
  const out = [];
  let buf = "";
  const flush = () => { const t = tidy(buf); if (t) out.push(indent + t, ""); buf = ""; };
  for (const k of node.kids) {
    if (k.text !== undefined || !BLOCK.has(k.tag)) { buf += inline(k); continue; }
    flush();
    if (k.tag === "ul" || k.tag === "ol") out.push(...list(k, indent), "");
    else if (k.tag === "table") out.push(...table(k, indent), "");
    else out.push(...blocks(k, indent));
  }
  flush();
  return out;
}
function list(node, indent) {
  const lines = [];
  let i = 0;
  for (const li of node.kids) {
    if (li.tag !== "li") continue;
    i++;
    const marker = node.tag === "ol" ? i + ". " : "- ";
    const pad = indent + " ".repeat(marker.length);
    let text = "";
    const nested = [];
    for (const k of li.kids) {
      if (k.tag === "ul" || k.tag === "ol") nested.push(...list(k, pad));
      else if (k.tag === "p" || k.tag === "div") text += " " + k.kids.map(inline).join("");
      else text += inline(k);
    }
    lines.push(indent + marker + tidy(text));
    lines.push(...nested);
  }
  return lines;
}
function table(node, indent) {
  const rows = [];
  const walk = n => {
    for (const k of n.kids || []) {
      if (k.tag === "tr") rows.push(k.kids.filter(c => c.tag === "td" || c.tag === "th").map(c => tidy(inline(c)).replace(/\|/g, "\\|") || " "));
      else if (k.tag) walk(k);
    }
  };
  walk(node);
  if (!rows.length) return [];
  const w = Math.max(...rows.map(r => r.length));
  const line = r => indent + "| " + Array.from({ length: w }, (_, i) => r[i] || " ").join(" | ") + " |";
  return [line(rows[0]), indent + "|" + " --- |".repeat(w), ...rows.slice(1).map(line)];
}
function md(html) {
  if (!html) return "";
  return blocks(parse(String(html))).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
function oneLine(html) { return tidy(inline(parse(String(html || "")))); }

/* ---------- сборка файла ---------- */
function prepsList(P) {
  const all = [];
  for (const kind of ["micro", "macro"]) {
    for (const g of P[kind] || []) for (const it of g.items) all.push(Object.assign({ kind, group: g.group }, it));
  }
  return all;
}
const kindName = k => (k === "micro" ? "Микро" : "Макро");
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c;
const prepTitle = p => kindName(p.kind) + " № " + p.n + " — " + oneLine(p.name);

function build(cfg) {
  const W = Object.assign(load(cfg.dir + "/preparaty.js"), load(cfg.dir + "/voprosy.js"));
  const V = W.VOPROSY || [], P = W.PREPARATY || {};
  const preps = prepsList(P);
  const byId = {};
  preps.forEach(p => { byId[p.id] = p; });
  const qs = [];
  const bilet = V.find(s => s.id === "bilet");
  V.forEach(s => s.items.forEach(it => qs.push(Object.assign({ topic: s.title }, it))));
  const micro = preps.filter(p => p.kind === "micro"), macro = preps.filter(p => p.kind === "macro");
  const today = new Date().toISOString().slice(0, 10);

  const L = [];
  L.push("# " + cfg.title + ": ответы на вопросы к зачёту и препараты", "");
  L.push("> **Для нейросети.** Это выгрузка сайта " + cfg.url + " — справочник студента 3 курса к зачёту по патологической анатомии. " +
    "Отвечай на вопросы по патанатомии в первую очередь по этому файлу. Если ответа здесь нет, так и скажи, а потом можешь дополнить из общих знаний, явно пометив это.", "");
  L.push("- Темы: " + cfg.topics + ".");
  L.push("- В файле: " + qs.length + " " + plural(qs.length, "вопрос", "вопроса", "вопросов") + " к зачёту с ответами, " + micro.length + " микропрепаратов и " + macro.length + " макропрепаратов (списки кафедры).");
  L.push("- Источники: " + cfg.sources + ". Значок ★ — сведения не из лекций и не из тетради (учебник Струкова–Серова и др.). Внутри фразы такая вставка стоит в скобках: [★ …]; абзац, который начинается с ★, — весь не из лекций.");
  L.push("- Выгружено: " + today + ".", "");
  L.push("## Как искать", "");
  L.push("- Вопрос по номеру из перечня в тетради — заголовок «#### Вопрос N.» (номера уникальны, в файле идут по темам; список по порядку — в оглавлении ниже)." + (bilet ? " Вопросы с № " + bilet.items[0].n + " — из билетов зачёта, в перечне тетради их нет." : ""));
  if (bilet && bilet.bilety) L.push("- Билеты зачёта (номера вопросов каждого билета по порядку) — в начале темы «" + bilet.title + "».");
  L.push("- Препарат — заголовок «#### Микро № N — …» или «#### Макро № N — …». Номера микро и макро — разные нумерации.");
  L.push("- У каждого ответа есть «Запомни» (главное), иногда «Мнемоника», «Источник» и «Препараты» — ссылки на препараты по теме вопроса.");
  L.push("- У препарата: окраска, описание, что отметить на рисунке (микро), «Запомни», «Мнемоника».", "");

  L.push("## Оглавление", "", "### Вопросы по номерам", "");
  qs.slice().sort((a, b) => a.n - b.n).forEach(q => L.push("- Вопрос " + q.n + ". " + oneLine(q.q) + " — *тема: " + q.topic + "*"));
  L.push("", "### Микропрепараты", "");
  micro.forEach(p => L.push("- " + prepTitle(p) + " — *" + p.group + "*"));
  L.push("", "### Макропрепараты", "");
  macro.forEach(p => L.push("- " + prepTitle(p) + " — *" + p.group + "*"));
  L.push("");

  L.push("## Часть 1. Ответы на вопросы к зачёту", "");
  V.forEach(s => {
    L.push("### Тема: " + s.title, "");
    if (s.bilety) { s.bilety.forEach((nums, i) => L.push("- **Билет " + (i + 1) + "** — вопросы № " + nums.join(", ") + ".")); L.push(""); }
    s.items.forEach(it => {
      L.push("#### Вопрос " + it.n + ". " + oneLine(it.q), "");
      L.push(md(it.a), "");
      if (it.zapomni && it.zapomni.length) { L.push("**Запомни:**", ""); it.zapomni.forEach(z => L.push("- " + oneLine(z))); L.push(""); }
      if (it.mnemo) L.push("**Мнемоника:** " + oneLine(it.mnemo), "");
      if (it.src) L.push("**Источник:** " + oneLine(it.src), "");
      const ps = (it.preps || []).filter(id => byId[id]).map(id => prepTitle(byId[id]));
      if (ps.length) L.push("**Препараты:** " + ps.join("; ") + ".", "");
    });
  });

  [["Часть 2. Микропрепараты", "micro"], ["Часть 3. Макропрепараты", "macro"]].forEach(([title, kind]) => {
    L.push("## " + title, "");
    (P[kind] || []).forEach(g => {
      L.push("### Группа: " + g.group, "");
      g.items.forEach(raw => {
        const p = Object.assign({ kind }, raw);
        L.push("#### " + prepTitle(p), "");
        const meta = [];
        if (p.stain) meta.push("- Окраска: " + oneLine(p.stain));
        if (p.tetrad) meta.push("- " + oneLine(p.tetrad).replace(/^Тетрадь:\s*/, "Тетрадь: "));
        if (!(p.photos && p.photos.length)) meta.push("- Фото на сайте нет.");
        if (meta.length) L.push(...meta, "");
        if (p.opis) L.push(md(p.opis), "");
        if (p.marks && p.marks.length) {
          L.push("**Отметить на рисунке" + (p.marksStar ? " (★ не из тетради)" : "") + ":**", "");
          p.marks.forEach((m, i) => L.push((i + 1) + ". " + oneLine(m)));
          L.push("");
        }
        if (p.zapomni && p.zapomni.length) { L.push("**Запомни:**", ""); p.zapomni.forEach(z => L.push("- " + oneLine(z))); L.push(""); }
        if (p.mnemo) L.push("**Мнемоника:** " + oneLine(p.mnemo), "");
        if (p.star) L.push(md(p.star), "");
      });
    });
  });

  const text = L.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
  const file = path.join(ROOT, cfg.out);
  const noDate = t => t.replace(/^- Выгружено: .*$/m, "");
  if (!fs.existsSync(file) || noDate(fs.readFileSync(file, "utf8")) !== noDate(text)) fs.writeFileSync(file, text);
  return { out: cfg.out, q: qs.length, micro: micro.length, macro: macro.length, kb: Math.round(Buffer.byteLength(text) / 1024) };
}

KOLS.forEach(cfg => console.log(build(cfg)));
