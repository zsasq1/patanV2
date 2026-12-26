(function () {
  "use strict";

  var root = document.documentElement;
  var page = document.body.dataset.page;
  var base = document.body.dataset.base || "";
  // разделы сайта (коллоквиум 1, коллоквиум 2) хранят самопроверку и колоду карточек отдельно; тема — общая
  var ns = document.body.dataset.ns || "";

  /* ---------- хранилище (может быть недоступно) ---------- */
  // patanV1 и patanV2 живут на одном домене — свои ключи, чтобы настройки не смешивались
  function load(key) { try { return localStorage.getItem("patanV2-" + (key === "theme" ? "" : ns) + key); } catch (e) { return null; } }
  function save(key, val) { try { localStorage.setItem("patanV2-" + (key === "theme" ? "" : ns) + key, val); } catch (e) {} }

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $all(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function norm(s) { return (s || "").toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " "); }

  /* ---------- тема ---------- */
  var savedTheme = load("theme");
  if (savedTheme === "dark" || savedTheme === "light") root.dataset.theme = savedTheme;
  var themeBtn = $("#theme");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var dark = root.dataset.theme
        ? root.dataset.theme === "dark"
        : window.matchMedia("(prefers-color-scheme: dark)").matches;
      root.dataset.theme = dark ? "light" : "dark";
      save("theme", root.dataset.theme);
    });
  }

  /* ---------- самопроверка ---------- */
  var quizBtn = $("#quiz");
  var shuffleBtn = $("#shuffle");

  /* плавающий глазик: виден, только когда кнопка самопроверки в шапке ушла за экран */
  var fab = null;
  if (quizBtn) {
    fab = document.createElement("button");
    fab.type = "button";
    fab.className = "fab";
    fab.setAttribute("aria-label", "Самопроверка");
    fab.setAttribute("title", "Самопроверка");
    fab.setAttribute("aria-pressed", "false");
    var eye = quizBtn.querySelector("svg");
    fab.innerHTML = eye ? eye.outerHTML : "";
    document.body.appendChild(fab);
    fab.addEventListener("click", function () {
      // держим на месте карточку, которую сейчас читают, — высота карточек меняется
      var anchor = topCard();
      var before = anchor ? cardTop(anchor) : 0;
      setQuiz(!document.body.classList.contains("quiz"));
      if (anchor) pinCard(anchor, before);
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        fab.classList.toggle("show", !entries[0].isIntersecting);
      }).observe(quizBtn);
    }
  }

  function setQuiz(on) {
    document.body.classList.toggle("quiz", on);
    if (quizBtn) quizBtn.setAttribute("aria-pressed", on ? "true" : "false");
    if (fab) fab.setAttribute("aria-pressed", on ? "true" : "false");
    if (shuffleBtn) shuffleBtn.hidden = !on;
    $all(".open").forEach(function (el) { el.classList.remove("open"); });
    save("quiz-" + page, on ? "1" : "0");
    if (page === "preps") syncAllPhotos();
    // кнопка «Перемешать» пропадает вместе с самопроверкой — возвращаем обычный порядок
    if (!on && shuffled) { shuffled = false; renderPreps(); }
    sizeVer++;
    sizeCards();
  }
  if (quizBtn) quizBtn.addEventListener("click", function () {
    setQuiz(!document.body.classList.contains("quiz"));
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".reveal");
    if (b) {
      var card = b.closest(".prep, .qa");
      card.classList.add("open");
      if (card.classList.contains("prep")) syncHolderPhotos(card);
    }
  });

  /* ---------- поиск ---------- */
  var searchInput = $("#search");
  // Запрос из одних цифр — это номер препарата или вопроса, ищем его точно, а не «5» внутри «57»;
  // «120» находит и «120г», «42» — и «42а». Остальное — слова: в карточке должны быть все, в любом порядке.
  // Несколько слов ищем без окончаний («виды некроза» = «некроз, вид»); одно — как набрано.
  // Короткие слова — только с начала слова, иначе «рак» найдётся в «характеристике».
  // stem — и одно слово без окончания; anywhere — короткие слова и в середине слова (когда иначе ничего не нашлось).
  var SMALL = " а без в во для до за и из или к как ко на над не о об от по под при с со у что ";
  var ENDING = /(?:иями|ями|ами|ией|иям|ием|иях|ого|его|ому|ему|ыми|ими|ая|яя|ое|ее|ые|ие|ый|ий|ой|ей|ом|ем|ах|ях|ам|ям|ов|ев|ую|юю|ых|их|ым|им|ия|ию|ии|ы|и|а|я|о|е|у|ю|ь|й)$/;
  function parseQuery(q, stem, anywhere) {
    if (/^\d+$/.test(q)) return { num: q, words: [], text: q };
    var all = q.split(/[^а-яa-z0-9]+/).filter(Boolean);
    var words = all.filter(function (w) { return SMALL.indexOf(" " + w + " ") === -1; });
    if (!words.length) words = all;
    var many = words.length > 1;
    words = words.map(function (w) {
      var root = "";
      if (/^\d+$/.test(w)) return new RegExp("(^|\\D)(" + w + ")(?!\\d)", "g");
      if ((many || stem) && w.length > 3) {
        var s = w.replace(ENDING, "");
        w = s.length > 2 ? s : w.slice(0, 3);
        // беглая гласная: «почек» — «почки», «белок» — «белка», «пятен» — «пятна»
        if (w.length > 3) root = w.replace(w.length > 4 ? /([^аеиоуыэюяь])[ео]?([кн])$/ : /([^аеиоуыэюяь])([кн])$/, "$1[ео]?$2");
      }
      return new RegExp((w.length < 5 && !anywhere ? "(^|[^а-яa-z0-9])" : "()") + "(" + (root || w) + "[а-яa-z]*)", "g");
    });
    // одни знаки, например «★», — ищем как есть
    if (!words.length && q) words = [new RegExp("()(" + q.replace(/[^\s]/g, "\\$&") + ")", "g")];
    return { num: "", words: words, text: q };
  }
  function count(re, text) { return (text.match(re) || []).length; }
  function matches(text, n, query) {
    if (query.num) return norm(String(n)).replace(/[^\d]+$/, "") === query.num;
    return query.words.every(function (re) { return text.search(re) !== -1; });
  }
  // текст для поиска: между ячейками, пунктами и абзацами — пробел, внутри слова («<b>Т</b>ромб») — нет
  function plain(el) {
    return norm(el.innerHTML.replace(/<\/?(?:b|u|i|a|dfn|sup|sub)\b[^>]*>/g, "").replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"));
  }
  // текст карточки собираем при первом обращении, а не при открытии страницы
  function cardText(el) { return el.searchText || (el.searchText = plain(el)); }

  /* опечатки: слово, которого на странице нет, заменяем самым похожим из тех, что есть */
  // похожие на слух буквы и пропущенные вторые («гемораги») — половина ошибки
  var ALIKE = "ао еи еэ еы ея эи ия иы ий ей юу бп вф гк гх дт жш жщ зс цс шщ чщ чш ьъ";
  function alike(a, b) { return ALIKE.indexOf(a + b) !== -1 || ALIKE.indexOf(b + a) !== -1; }
  function extra(s, i) { return s[i] === s[i - 1] || s[i] === "ь" || s[i] === "ъ" ? 0.5 : 1; }
  // сколько ошибок в слове q, если человек набирал w или его начало; больше limit — не считаем.
  // каждая ненабранная буква в конце w — ещё 0,2: иначе «рахит» превращался бы в «архитектонику»
  function typos(q, w, limit) {
    var n = Math.min(w.length, q.length + Math.ceil(limit) + 1), prev2, prev = [0], row, i, j;
    for (j = 1; j <= n; j++) prev[j] = prev[j - 1] + extra(w, j - 1);
    for (i = 1; i <= q.length; i++) {
      row = [prev[0] + extra(q, i - 1)];
      var low = row[0];
      for (j = 1; j <= n; j++) {
        var a = q[i - 1], b = w[j - 1];
        var c = Math.min(
          prev[j - 1] + (a === b ? 0 : alike(a, b) ? 0.5 : 1),
          prev[j] + extra(q, i - 1), row[j - 1] + extra(w, j - 1));
        if (i > 1 && j > 1 && a === w[j - 2] && b === q[i - 2]) c = Math.min(c, prev2[j - 2] + 1); // буквы местами
        row[j] = c;
        if (c < low) low = c;
      }
      if (low > limit) return 99;
      prev2 = prev;
      prev = row;
    }
    return Math.min.apply(null, prev.map(function (c, k) { return c + (w.length - k) * 0.2; }));
  }
  function allItems() {
    var out = [];
    if (page === "preps") ["micro", "macro"].forEach(function (k) {
      (DATA[k] || []).forEach(function (g) { out = out.concat(g.items); });
    });
    return out;
  }
  var vocab = null, nearest = {};
  function nearestWord(q) {
    if (nearest[q] !== undefined) return nearest[q];
    if (!vocab) {
      vocab = {};
      (page === "preps" ? allItems().map(itemText) : Array.prototype.map.call(cards, cardText)).forEach(function (text) {
        text.split(/[^а-яa-z]+/).forEach(function (w) { if (w.length > 3) vocab[w] = (vocab[w] || 0) + 1; });
      });
    }
    // чем длиннее слово, тем больше ошибок прощаем; поровну — берём более частое слово
    var len = q.length, best = "", bestCost = len < 8 ? 1 : len < 11 ? 2 : 3;
    for (var w in vocab) {
      // начало должно быть похоже (первая буква та же, пропущена или лишняя, в длинном слове — ошибочная) — остальные слова не считаем
      if (w.length < len - 3 || !(w[0] === q[0] || w[1] === q[0] || w[0] === q[1] || (len > 5 && w[1] === q[1]) || alike(w[0], q[0]))) continue;
      var c = typos(q, w, bestCost);
      if (c < bestCost || (c === bestCost && (!best || vocab[w] > vocab[best]))) { best = w; bestCost = c; }
    }
    return (nearest[q] = best);
  }
  // забыли переключить язык: «ytrhjp» — это «некроз»
  function otherKeys(q) {
    var en = "`qwertyuiop[]asdfghjkl;'zxcvbnm,.", ru = "ейцукенгшщзхъфывапролджэячсмитьбю";
    return q.replace(/[^\s]/g, function (c) { return en.indexOf(c) === -1 ? c : ru[en.indexOf(c)]; });
  }
  // как понимать запрос: как набран → без окончаний → с исправленными опечатками → куски слов
  function pickQuery(q, list) {
    var query = parseQuery(q), items = allItems(), res = null;
    if (!q || query.num) return query;
    function here(x) { return list.some(function (el) { return matches(cardText(el), el.dataset.n, x); }); }
    function any(x) { return here(x) || items.some(function (it) { return matches(itemText(it), it.n, x); }); }
    function attempt(text, stem, anywhere, where) {
      var x = parseQuery(text, stem, anywhere);
      if (res || !(where || any)(x)) return;
      res = x;
      if (text !== q) res.fixed = text;
    }
    attempt(q, false, false, here);
    attempt(q, true, false, here);
    attempt(q, true); // есть в соседнем разделе (микро — макро)
    if (q.length > 2) {
      var texts = /[a-z]/.test(q) && !/[а-я]/.test(q) ? [otherKeys(q), q] : [q];
      if (texts.length > 1) attempt(texts[0], true);
      texts.forEach(function (text) {
        if (res) return;
        var fixed = text.replace(/[а-яa-z]{4,}/g, function (w) { return any(parseQuery(w, true)) ? w : nearestWord(w) || w; });
        if (fixed !== text) attempt(fixed, true);
      });
    }
    attempt(q, true, true);
    return res || query;
  }

  var later = [], laterTimer = 0;
  function showLater() {
    later.splice(0, 5).forEach(function (el) { el.hidden = false; });
    if (later.length) laterTimer = setTimeout(showLater, 30);
  }
  function applySearch() {
    clearTimeout(searchTimer);
    clearTimeout(laterTimer);
    later = [];
    var q = norm(searchInput ? searchInput.value.trim() : "").replace(/^№\s*/, "");
    var query = pickQuery(q, $all("[data-text]"));
    var fits = function (el) { return matches(cardText(el), el.dataset.n, query); };
    var hits = [];
    // трогаем только то, что поменялось, — иначе браузер заново раскладывает всю страницу
    function setHidden(el, hide) { if (el.hidden !== hide) el.hidden = hide; }
    $all("[data-group]").forEach(function (g) {
      var any = false;
      $all("[data-text]", g).forEach(function (el) {
        var ok = !q || fits(el);
        if (ok) { any = true; hits.push(el); }
        // старый браузер раскладывает все карточки сразу и подвисает — возвращаем их понемногу
        if (ok && el.hidden && !canSkip && hits.length > 5) later.push(el);
        else setHidden(el, !ok);
      });
      setHidden(g, !any);
      var link = g.id && $('#toc a[href="#' + g.id + '"]');
      if (link) setHidden(link, !any);
    });
    // список билетов — не ответ: во время поиска он только мешает
    $all(".bilety").forEach(function (el) { setHidden(el, !!q); });
    document.body.classList.toggle("searching", !!q);
    showFound(hits, query);
    if (later.length) laterTimer = setTimeout(showLater, 30);
    var other = $("#other");
    if (other && page === "preps") {
      var ot = tab === "micro" ? "macro" : "micro";
      var n = q ? (DATA[ot] || []).reduce(function (acc, g) {
        return acc + g.items.filter(function (it) { return matches(itemText(it), it.n, query); }).length;
      }, 0) : 0;
      other.hidden = !n;
      other.textContent = "Ещё " + n + " в разделе «" + (ot === "micro" ? "Микро" : "Макро") + "» — показать";
      other.dataset.tab = ot;
    }
    var empty = $("#empty");
    if (empty) {
      empty.hidden = hits.length > 0;
      empty.textContent = "Ничего не найдено по запросу «" + (searchInput ? searchInput.value.trim() : "") + "». Попробуйте номер препарата или одно слово.";
    }
    sizeCards();
  }

  // Лучшие совпадения — ссылками над ответами: сначала те, где слова в самом вопросе (названии),
  // потом где они стоят рядом, как в запросе, потом где встречаются чаще
  var foundBox = null, fixNote = null;
  function rankHits(hits, query) {
    var many = query.words.length > 1;
    var all = hits.map(function (el, i) {
      var title = $(".name, .qa-q > span:last-child", el).textContent, t = norm(title), text = cardText(el);
      return {
        el: el, i: i, title: title,
        has: query.words.map(function (re) { return t.search(re) !== -1; }),
        inTitle: many && t.indexOf(query.text) !== -1 ? 1 : 0,
        near: many ? text.split(query.text).length : 0,
        times: Math.min.apply(null, query.words.map(function (re) { return count(re, text); }))
      };
    });
    // чем реже слово на странице, тем оно важнее: «некроз» весомее, чем «виды»
    query.words.forEach(function (re, k) {
      var used = Array.prototype.filter.call(cards, function (el) { return cardText(el).search(re) !== -1; }).length;
      all.forEach(function (x) { if (x.has[k]) x.inTitle += Math.log((cards.length + 1) / used); });
    });
    return all.sort(function (a, b) { return b.inTitle - a.inTitle || b.near - a.near || b.times - a.times || a.i - b.i; });
  }
  function showFound(hits, query) {
    if (!listBox) return;
    var good = query.text.length > 2 && !query.num;
    var best = !good || hits.length < 2 ? [] : rankHits(hits, query).slice(0, 7);
    if (!foundBox) {
      foundBox = document.createElement("nav");
      foundBox.className = "found";
      foundBox.setAttribute("aria-label", "Лучшие совпадения");
      listBox.parentNode.insertBefore(foundBox, listBox);
      fixNote = document.createElement("p");
      fixNote.className = "fix";
      listBox.parentNode.insertBefore(fixNote, foundBox);
    }
    fixNote.hidden = !query.fixed;
    fixNote.textContent = query.fixed ? "Исправлено на «" + query.fixed + "»" : "";
    foundBox.hidden = !best.length;
    foundBox.textContent = "";
    best.forEach(function (b) {
      var a = document.createElement("a"), n = document.createElement("span"), t = document.createElement("span");
      a.href = "#" + b.el.id;
      n.className = "n";
      n.textContent = b.el.dataset.n;
      t.textContent = b.title;
      a.appendChild(n);
      a.appendChild(t);
      foundBox.appendChild(a);
    });
    markWords(good ? [foundBox].concat(hits) : [], query.words);
  }

  // найденные слова подсвечиваем, не меняя текст страницы (CSS Highlight API; старые браузеры просто не подсветят)
  var marks = window.Highlight && window.StaticRange && window.CSS && CSS.highlights ? new Highlight() : null;
  if (marks) CSS.highlights.set("found", marks);
  var markRun = 0;
  function markWords(els, words) {
    if (!marks) return;
    var run = ++markRun, i = 0;
    marks.clear();
    (function step() {
      if (run !== markRun) return;
      for (var t0 = Date.now(); i < els.length && Date.now() - t0 < 8; i++) {
        var walk = document.createTreeWalker(els[i], NodeFilter.SHOW_TEXT), node;
        while ((node = walk.nextNode())) {
          var s = node.data.toLowerCase().replace(/ё/g, "е");
          words.forEach(function (re) {
            var m, end;
            re.lastIndex = 0;
            while ((m = re.exec(s))) {
              end = m.index + m[0].length;
              marks.add(new StaticRange({ startContainer: node, startOffset: end - m[2].length, endContainer: node, endOffset: end }));
            }
          });
        }
      }
      if (i < els.length) idle(step);
    })();
  }

  var searchTimer = 0;
  if (searchInput) {
    searchInput.addEventListener("input", function () {
      pin = null;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(applySearch, 0);
    });
    // человек собрался искать — готовим тексты карточек, пока он печатает первые буквы
    searchInput.addEventListener("focus", function () {
      var i = 0;
      idle(function step() {
        for (var t0 = Date.now(); i < cards.length && Date.now() - t0 < 8; i++) cardText(cards[i]);
        if (i < cards.length) idle(step);
      });
    });
    // «Найти» на клавиатуре телефона убирает её с экрана
    searchInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") searchInput.blur();
    });
    // лупа внизу экрана: поиск под рукой из любого места страницы
    var find = document.createElement("button");
    find.type = "button";
    find.className = "fab find";
    find.setAttribute("aria-label", "Поиск");
    find.setAttribute("title", "Поиск");
    find.innerHTML = $(".search-wrap svg").outerHTML;
    document.body.appendChild(find);
    find.addEventListener("click", function () {
      pin = null;
      window.scrollTo(0, 0);
      searchInput.focus({ preventScroll: true });
      searchInput.select();
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        find.classList.toggle("show", !entries[0].isIntersecting);
      }).observe(searchInput);
    }
  }

  /* ---------- высоты карточек и место на странице ---------- */
  // Карточки за экраном браузер не раскладывает (content-visibility в style.css) — страница открывается сразу,
  // но их высота сначала примерная. В свободное время раскладываем их по нескольку штук: браузер запоминает
  // точную высоту. В старых браузерах (условие — то же, что в @supports) всё разложено сразу, как раньше.
  var canSkip = !!(window.CSS && CSS.supports && CSS.supports("content-visibility", "auto") && CSS.supports("contain-intrinsic-size", "auto 1px"));
  var listBox = $("#list"), listWidth = 0;
  var cards = document.getElementsByClassName(page === "voprosy" ? "qa" : "prep"); // живой список: всегда текущие карточки
  var sizeVer = 1;      // растёт, когда запомненные высоты устарели: другая ширина, шрифт, самопроверка
  var sizing = false;   // идёт ли обход карточек
  var sized = [];       // карточки, разложенные на прошлом шаге
  var ownFonts = false; // шрифт понадобился карточкам, которые мы как раз раскладываем
  var scrolledAt = 0, loadedAt = 0;
  var pin = null;       // карточка, которую держим на месте: el, top — где должен быть верх, y и h — прокрутка и высота страницы после поправки

  function cardTop(el) { return el.getBoundingClientRect().top; }
  // верхняя карточка на экране
  function topIndex() {
    for (var i = 0; i < cards.length; i++) {
      if (!cards[i].hidden && cards[i].getBoundingClientRect().bottom > 0) return i;
    }
    return cards.length;
  }
  function topCard() { return cards[topIndex()] || null; }
  function onScreen(el) {
    var r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  }
  function pinCard(el, top) {
    pin = { el: el, top: top, y: 0, h: 0 };
    fixPin();
    pinTimer(pin);
  }
  // отпускаем, когда всё улеглось
  function pinTimer(p) {
    setTimeout(function () {
      if (pin !== p) return;
      if (sizing || !loadedAt || root.classList.contains("gate-locked")) pinTimer(p);
      else pin = null;
    }, 4000);
  }
  function fixPin() {
    if (!pin || root.classList.contains("gate-locked")) return;
    var d = cardTop(pin.el) - pin.top;
    if (Math.abs(d) > 0.5) window.scrollBy(0, Math.round(d));
    pin.y = window.pageYOffset;
    pin.h = root.scrollHeight;
  }
  // переход к карточке или теме: верх — там же, куда ставит scrollIntoView
  function goTo(el) { pinCard(el, parseFloat(getComputedStyle(el).scrollMarginTop) || 0); }

  function fontsLoading() { return !!document.fonts && document.fonts.status === "loading"; }
  function idle(fn) {
    if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 300 });
    else setTimeout(fn, 20);
  }
  function sizeCards() {
    if (!canSkip || sizing || !listBox) return;
    sizing = true;
    idle(sizeStep);
  }
  function sizeStep() {
    // во время прокрутки не мешаем; пока грузится шрифт, высоты ещё не окончательные
    if (Date.now() - scrolledAt < 120 || fontsLoading()) { setTimeout(sizeStep, 120); return; }
    // в самопроверке ответы скрыты и карточки не пропускаются; до ввода кода страницы не видно
    var off = document.body.classList.contains("quiz") || !listBox.offsetWidth;
    var at = off ? 0 : topIndex(), keep = pin ? null : cards[at], top = keep ? cardTop(keep) : 0;
    // карточки на экране (от at до end) браузер и так разложил и запомнил — их не трогаем
    var end = at;
    while (!off && end < cards.length && (cards[end].hidden || cardTop(cards[end]) < window.innerHeight)) end++;
    var stay = off ? [] : sized.filter(onScreen);
    var prev = sized.filter(function (el) { return stay.indexOf(el) === -1; });
    var prevH = prev.map(function (el) { return el.offsetHeight; });
    prev.forEach(function (el) { el.classList.remove("sizing"); });
    sized = [];
    if (off) { sizing = false; return; }
    // сначала — карточки над экраном, от ближней к дальней (их высота сдвигает то, что читают), потом остальные
    var t0 = Date.now(), again = false;
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i < at ? at - 1 - i : i];
      if (el.hidden || el.sizeVer === sizeVer) continue;
      if (i >= at && i < end) { el.sizeVer = sizeVer; continue; }
      if (sized.length && Date.now() - t0 >= 16) break;
      el.classList.add("sizing");
      el.offsetHeight; // раскладка — здесь
      el.sizeVer = sizeVer;
      cardText(el);
      sized.push(el);
    }
    // высота не запомнилась (карточку успел спрятать поиск или в этот миг пришёл шрифт) — разложим ещё раз
    prev.forEach(function (el, k) {
      if (!el.hidden && el.offsetHeight === prevH[k]) return;
      el.sizeTries = (el.sizeTries || 0) + 1;
      if (el.sizeTries < 5) { el.sizeVer = 0; again = again || !el.hidden; }
    });
    if (fontsLoading()) ownFonts = true;
    if (pin) fixPin();
    else if (keep) {
      var d = cardTop(keep) - top;
      if (Math.abs(d) > 0.5) window.scrollBy(0, Math.round(d));
    }
    var more = sized.length > 0 || again;
    sized = sized.concat(stay);
    if (!more) { sizing = false; return; }
    // высоту браузер запоминает при отрисовке кадра — снимаем метку после него
    requestAnimationFrame(function () { idle(sizeStep); });
  }

  // «Назад» и обновление страницы: браузер помнит только пиксели, а высоты выше ещё примерные —
  // поэтому сами помним карточку и её место на экране (для каждой записи в истории отдельно)
  function placeKey() {
    var s = history.state;
    if (!s || !s.place) {
      s = { place: Date.now().toString(36) + Math.random().toString(36).slice(2, 7) };
      try { history.replaceState(s, ""); } catch (e) {}
    }
    return s.place;
  }
  function places() {
    try { return JSON.parse(sessionStorage.getItem("patanV2-places")) || []; } catch (e) { return []; }
  }
  function savePlace() {
    if (root.classList.contains("gate-locked")) return;
    try {
      var key = placeKey(), el = window.pageYOffset > 0 ? topCard() : null;
      var all = places().filter(function (p) { return p[0] !== key; });
      all.push(el ? [key, el.id, Math.round(cardTop(el) * 100) / 100] : [key]);
      sessionStorage.setItem("patanV2-places", JSON.stringify(all.slice(-30)));
    } catch (e) {}
  }
  // true — вернулись на прежнее место, к #ссылке переходить не надо
  function restorePlace() {
    try {
      var nav = performance.getEntriesByType("navigation")[0];
      var old = history.state && history.state.place;
      var key = placeKey();
      if (!nav || (nav.type !== "back_forward" && nav.type !== "reload")) return false;
      var p = places().filter(function (x) { return x[0] === key; })[0];
      if (!p || !old) return false;
      if (p.length === 1) return true; // были в самом верху
      var el = document.getElementById(p[1]);
      if (!el || el.hidden) return false;
      history.scrollRestoration = "manual";
      var auto = function () { setTimeout(function () { history.scrollRestoration = "auto"; }, 0); };
      if (document.readyState === "complete") auto(); else window.addEventListener("load", auto);
      pinCard(el, p[2]);
      return true;
    } catch (e) { return false; }
  }

  if (listBox && (page === "preps" || page === "voprosy")) {
    // человек сам листает, нажимает или печатает — карточку больше не держим
    ["wheel", "touchstart", "mousedown", "keydown"].forEach(function (type) {
      window.addEventListener(type, function () {
        if (!root.classList.contains("gate-locked")) pin = null;
      }, { passive: true, capture: true });
    });
    window.addEventListener("scroll", function () {
      if (pin && window.pageYOffset === pin.y) return; // это наша поправка
      scrolledAt = Date.now();
      if (sized.length) sizeCards(); // отпустить карточку, которая была на экране
      if (!pin) return;
      // сдвиг при загрузке или вместе с высотой страницы — это браузер сам подправил прокрутку, вернём карточку на место
      if (!loadedAt || Date.now() - loadedAt < 500 || root.scrollHeight !== pin.h) fixPin();
      else if (Math.abs(cardTop(pin.el) - pin.top) > 2) pin = null;
    }, { passive: true });
    if ("ResizeObserver" in window) {
      new ResizeObserver(function () {
        if (listBox.offsetWidth !== listWidth) {
          listWidth = listBox.offsetWidth;
          sizeVer++;
          sizeCards();
        }
        fixPin();
      }).observe(document.body);
    }
    if (document.fonts && document.fonts.addEventListener) {
      document.fonts.addEventListener("loadingdone", function () {
        // свои карточки ещё не отпущены и пересчитаются сами; иначе запомненные высоты — под старый шрифт
        if (!ownFonts) sizeVer++;
        ownFonts = false;
        sizeCards();
      });
    }
    window.addEventListener("load", function () { loadedAt = Date.now(); });
    window.addEventListener("popstate", function () { pin = null; });
    window.addEventListener("pagehide", savePlace);
    document.addEventListener("visibilitychange", function () { if (document.hidden) savePlace(); });
  }

  /* ---------- вспомогательная разметка ---------- */
  function list(items, cls) {
    if (!items || !items.length) return "";
    return "<ul" + (cls ? ' class="' + cls + '"' : "") + ">" +
      items.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
  }
  function remember(items) {
    if (!items || !items.length) return "";
    return '<div class="remember"><h4>Запомни</h4>' + list(items) + "</div>";
  }
  function mnemo(html) {
    if (!html) return "";
    return '<div class="mnemo"><h4>Мнемоника</h4><p>' + html + "</p></div>";
  }

  /* ---------- страница препаратов ---------- */
  var DATA = window.PREPARATY || { micro: [], macro: [] };
  var byId = {};
  ["micro", "macro"].forEach(function (k) {
    (DATA[k] || []).forEach(function (g) {
      g.items.forEach(function (it) { it.kind = k; byId[it.id] = it; });
    });
  });

  function photoSrc(p) { return base + p.src; }
  // фото из атласов вписываем целиком, свои — кадрируем квадратом
  function contain(p) { return !!p.credit; }
  // до ответа у макропрепаратов — копия с закрашенными этикетками
  function fcPhoto(p) {
    return { src: p.src.replace("img/macro/", "img/macro-fc/"), alt: p.alt, credit: p.credit, note: p.note };
  }
  // Уменьшенные версии лежат в img/web/, их делает tools/make-img.js; window.FOTO (в конце preparaty.js) — исходное фото → [ширина, высота].
  // Записи нет (новое фото, скрипт не запускали) или браузер не знает WebP — показывается исходное JPG.
  // В src всегда исходное фото: его открывает лайтбокс; на экран идёт версия из srcset.
  var FOTO = window.FOTO || {}, noWebp = false;
  function webSrc(src, v) { return base + src.replace(/^img\//, "img/web/").replace(/\.\w+$/, "-" + v + ".webp"); }
  function photoView(p, thumb) {
    var s = FOTO[p.src], v = { srcset: "", sizes: "", ar: "" };
    if (!s) return v;
    // высота фото, вписанного целиком, известна до загрузки — страница не прыгает
    if (!thumb && contain(p)) v.ar = "auto " + s[0] + " / " + s[1];
    if (noWebp) return v;
    if (thumb) { v.srcset = webSrc(p.src, "t") + " 192w"; v.sizes = "64px"; return v; }
    var set = [];
    if (s[0] > 480) set.push(webSrc(p.src, 480) + " 480w");
    set.push(webSrc(p.src, 800) + " " + Math.min(s[0], 800) + "w");
    // крупнее 800 точек фото бывает только в карточках на широком экране или когда у широкого снимка обрезаны бока
    var wide = page === "cards" ? s[0] >= s[1] && window.matchMedia("(min-width: 721px)").matches : !contain(p) && s[0] > s[1] * 1.2;
    if (wide && s[0] > 1080) set.push(webSrc(p.src, 1080) + " 1080w");
    else if (wide && s[0] > 800) set.push(photoSrc(p) + " " + s[0] + "w");
    v.srcset = set.join(", ");
    v.sizes = page === "cards" ? "(max-width: 720px) 100vw, (max-width: 899px) 600px, 540px" : "(max-width: 720px) 100vw, 420px";
    return v;
  }
  function photoAttrs(p, thumb) {
    var v = photoView(p, thumb);
    return (v.srcset ? ' sizes="' + v.sizes + '" srcset="' + v.srcset + '"' : "") + ' src="' + photoSrc(p) + '"' +
      (v.ar ? ' style="--ar: ' + v.ar + '"' : "") + ' decoding="async"';
  }
  function setPhoto(img, p, thumb) {
    var v = photoView(p, thumb), src = photoSrc(p);
    if (img.getAttribute("src") === src && (img.getAttribute("srcset") || "") === v.srcset) return;
    img.decoding = "sync"; // при замене прежнее фото не сменяется пустым местом
    if (v.ar) img.style.setProperty("--ar", v.ar);
    else img.style.removeProperty("--ar");
    if (v.srcset) {
      img.setAttribute("sizes", v.sizes);
      img.setAttribute("srcset", v.srcset);
      img.src = src;
    } else {
      img.src = src;
      onlySrc(img);
    }
  }
  function saveData() { return !!(navigator.connection && navigator.connection.saveData); }
  function onlySrc(img) { img.removeAttribute("srcset"); img.removeAttribute("sizes"); }
  // уменьшенная версия не открылась — показываем исходное фото
  document.addEventListener("error", function (e) {
    var img = e.target;
    if (img && img.tagName === "IMG" && img.getAttribute("srcset")) onlySrc(img);
  }, true);
  (function () {
    var t = new Image();
    t.onerror = function () { noWebp = true; $all(".prep-photos img").forEach(onlySrc); };
    t.src = "data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA";
  })();
  // первое фото страницы (или то, на которое ведёт ссылка #mi-32) грузится сразу и первым, остальные — по мере прокрутки
  var firstDone = false;
  function isFirst(it) {
    if (firstDone) return false;
    var h = byId[location.hash.slice(1)];
    if (h && h !== it && (h.photos || []).length) return false;
    return (firstDone = true);
  }
  function isQuizClosed(holder) {
    return document.body.classList.contains("quiz") && !holder.classList.contains("open");
  }
  function shouldMask(holder, it) {
    if (!it || it.kind !== "macro") return false;
    if (holder.classList.contains("fc")) return !holder.classList.contains("flipped");
    return isQuizClosed(holder);
  }
  function syncHolderPhotos(holder) {
    var it = byId[holder.dataset.id || holder.id];
    if (!it) return;
    var masked = shouldMask(holder, it);
    var secret = holder.classList.contains("fc") ? !holder.classList.contains("flipped") : isQuizClosed(holder);
    var photos = holder.photos || it.photos || [];
    $all(".prep-photos img", holder).forEach(function (img) {
      var k = +img.dataset.i || 0;
      var p = photos[k] || (it.photos || [])[k];
      if (!p) return;
      var q = masked ? fcPhoto(p) : p;
      setPhoto(img, q, !img.classList.contains("main"));
      img.alt = secret ? "Фото препарата" : (p.alt || it.name);
      img.classList.toggle("contain", contain(q));
    });
  }
  function syncAllPhotos() {
    $all(".prep").forEach(syncHolderPhotos);
  }
  var textCache = {};
  function itemText(it) {
    if (!textCache[it.id]) {
      var d = document.createElement("div");
      d.innerHTML = [it.n, it.name, it.stain, it.opis, (it.marks || []).join(" "), (it.zapomni || []).join(" "), it.mnemo, it.star].join(" ");
      textCache[it.id] = plain(d);
    }
    return textCache[it.id];
  }

  // o.secret: в alt нет названия; o.eager: для флеш-карточек — фото грузятся сразу; o.notes: пояснения под фото; o.photos: свой набор фото
  function photoBlock(it, o) {
    o = o || {};
    var secret = o.secret, photos = o.photos || it.photos || [];
    if (o.masked && it.kind === "macro") photos = photos.map(fcPhoto);
    var ph = '<div class="prep-photos ' + it.kind + '">';
    var alt = function (p) { return secret ? "Фото препарата" : (p.alt || it.name); };
    var lazy = o.eager ? "" : ' loading="lazy"';
    if (photos.length) {
      ph += '<img class="main' + (contain(photos[0]) ? " contain" : "") + '"' + (o.eager || isFirst(it) ? ' fetchpriority="high"' : lazy) + photoAttrs(photos[0]) + ' alt="' + alt(photos[0]) + '" draggable="false" data-i="0">';
      if (photos.length > 1) {
        ph += '<div class="thumbs">' + photos.map(function (p, i) {
          return '<img' + (i ? "" : ' class="cur"') + lazy + photoAttrs(p, true) + ' alt="' + alt(p) + '" draggable="false" data-i="' + i + '">';
        }).join("") + "</div>";
      }
      // под фото — только пояснения; кто автор и какая лицензия — в списке «Источники фото» внизу страницы
      if (o.notes) ph += photoNotes(it);
    } else {
      ph += '<div class="nophoto"><span class="full">' + (it.nophoto || "Фото этого препарата пока нет") + '</span><span class="short">Фото нет</span></div>';
    }
    return ph + "</div>";
  }
  function photoNotes(it) {
    return (it.photos || []).map(function (p) {
      return p.note ? '<div class="photo-note"><span class="star">★</span> ' + p.note + "</div>" : "";
    }).join("");
  }

  // описание, что обозначить, «Запомни», мнемоника — и в списке препаратов, и на обороте флеш-карточки
  function prepBody(it) {
    var body = "";
    if (it.opis) body += "<h4>Описание</h4>" + it.opis;
    if (it.marks && it.marks.length) {
      // ★ — признаки для рисунка взяты не из тетради (препарата в ней нет)
      body += "<h4>Обозначить на рисунке" + (it.marksStar ? ' <span class="star">★</span>' : "") + "</h4><ol class=\"marks\">" +
        it.marks.map(function (m) { return "<li>" + m + "</li>"; }).join("") + "</ol>";
    }
    body += remember(it.zapomni);
    body += mnemo(it.mnemo);
    if (it.star) body += '<div class="starblock">' + it.star + "</div>";
    return body;
  }

  function prepCard(it) {
    var hidden = document.body.classList.contains("quiz");
    var ph = photoBlock(it, { notes: true, secret: hidden, masked: hidden });

    var meta = "";
    if (it.stain) meta += "<div>Окраска: " + it.stain + "</div>";
    var body = prepBody(it);

    return '<article class="prep" id="' + it.id + '" data-text data-n="' + it.n + '">' + ph +
      '<div class="prep-text">' +
      '<div class="prep-head"><div class="slide-label">' + it.n + '</div>' +
      '<h3 class="name-hidden"><span class="name">' + it.name + "</span></h3></div>" +
      (meta ? '<div class="meta">' + meta + "</div>" : "") +
      '<button class="btn reveal" type="button">Показать ответ</button>' +
      '<div class="hideable">' + body + "</div>" +
      "</div></article>";
  }

  var tab = "micro";
  var shuffled = false;

  function renderPreps() {
    var out = $("#list");
    if (!out) return;
    var groups = DATA[tab] || [];
    var html = "";
    if (shuffled) {
      var all = [];
      groups.forEach(function (g) { all = all.concat(g.items); });
      for (var i = all.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = all[i]; all[i] = all[j]; all[j] = t;
      }
      html = '<section data-group><h2 class="group-title">Вперемешку <span class="count">' + all.length + "</span></h2>" + all.map(prepCard).join("") + "</section>";
    } else {
      html = groups.map(function (g) {
        return '<section data-group><h2 class="group-title">' + g.group + ' <span class="count">' + g.items.length + "</span></h2>" + g.items.map(prepCard).join("") + "</section>";
      }).join("");
    }
    pin = null;
    out.innerHTML = html;
    $all(".switch [data-tab]").forEach(function (b) {
      if (b.dataset.tab === tab) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    applySearch();
  }

  function fromHash() {
    var h = decodeURIComponent(location.hash.replace("#", ""));
    if (h === "macro" || h.indexOf("ma-") === 0) tab = "macro";
    else tab = "micro";
    return h;
  }

  if (page === "preps") {
    var target = fromHash();
    setQuiz(load("quiz-preps") === "1");
    renderPreps();
    if (!restorePlace() && target && byId[target]) {
      var el = document.getElementById(target);
      if (el) goTo(el);
    }
    $all(".switch [data-tab]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.preventDefault();
        tab = b.dataset.tab;
        shuffled = false;
        history.replaceState(history.state, "", "#" + tab);
        renderPreps();
        window.scrollTo(0, 0);
      });
    });
    window.addEventListener("hashchange", function () {
      var h = fromHash();
      renderPreps();
      var el = h && document.getElementById(h);
      if (el) goTo(el);
    });
    var otherBtn = $("#other");
    if (otherBtn) otherBtn.addEventListener("click", function () {
      tab = otherBtn.dataset.tab;
      shuffled = false;
      history.replaceState(history.state, "", "#" + tab);
      renderPreps();
      window.scrollTo(0, 0);
    });
    if (shuffleBtn) shuffleBtn.addEventListener("click", function () {
      shuffled = true;
      $all(".open").forEach(function (el) { el.classList.remove("open"); });
      renderPreps();
      window.scrollTo(0, 0);
    });
    renderCredits();
  }

  /* ---------- источники фото: одним списком внизу, без названий препаратов (не подсказка в самопроверке) ---------- */
  function renderCredits() {
    var rows = [];
    ["micro", "macro"].forEach(function (k) {
      (DATA[k] || []).forEach(function (g) {
        g.items.forEach(function (it) {
          var seen = {}, cr = [];
          (it.photos || []).forEach(function (p) {
            if (p.credit && !seen[p.credit]) { seen[p.credit] = true; cr.push(p.credit); }
          });
          if (cr.length) rows.push("<li>" + (k === "micro" ? "Микро" : "Макро") + " № " + it.n + ": " + cr.join(" ") + "</li>");
        });
      });
    });
    if (!rows.length) return;
    var d = document.createElement("details");
    d.className = "credits";
    d.id = "credits";
    d.innerHTML = "<summary>Источники фото</summary><ul>" + rows.join("") + "</ul>";
    $("main").appendChild(d);
  }

  /* ---------- свайп по главному фото в карточке ---------- */
  var swipeStart = null, swipedAt = 0;
  function setMain(img, k) {
    var holder = img.closest(".prep, .fc");
    var it = byId[holder.dataset.id || holder.id];
    if (!it) return;
    var photos = holder.photos || it.photos || [];
    if (photos.length < 2) return;
    k = (k + photos.length) % photos.length;
    var masked = shouldMask(holder, it);
    var p = photos[k];
    setPhoto(img, masked ? fcPhoto(p) : p);
    var secret = holder.classList.contains("fc") ? !holder.classList.contains("flipped") : isQuizClosed(holder);
    img.alt = secret ? "Фото препарата" : (p.alt || it.name);
    img.dataset.i = k;
    img.classList.toggle("contain", contain(p));
    $all(".thumbs img", img.parentNode).forEach(function (t) { t.classList.toggle("cur", +t.dataset.i === k); });
  }
  document.addEventListener("pointerdown", function (e) {
    var img = e.target.closest && e.target.closest(".prep-photos img.main");
    swipeStart = img ? { img: img, x: e.clientX, y: e.clientY } : null;
  });
  document.addEventListener("pointerup", function (e) {
    var s = swipeStart;
    swipeStart = null;
    if (!s) return;
    var dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    swipedAt = Date.now();
    setMain(s.img, +s.img.dataset.i + (dx < 0 ? 1 : -1));
  });
  document.addEventListener("pointercancel", function () { swipeStart = null; });

  /* ---------- флеш-карточки: фото → вспомнить название → «Знаю» / «Не знаю» ---------- */
  if (page === "cards") {
    var fcEl = $("#fc"), fcCount = $("#fc-count"), fcBar = $("#fc-bar");
    var topicSel = $("#fc-topic"), undoBtn = $("#fc-undo");
    // в колоду идут только препараты с фото; тема карточки — её группа (g.topic, если у микро и макро тема названа по-разному)
    var pool = { micro: [], macro: [] }, topics = [];
    ["micro", "macro"].forEach(function (k) {
      (DATA[k] || []).forEach(function (g) {
        var t = g.topic || g.group;
        g.items.forEach(function (it) {
          if (!(it.photos || []).length) return;
          it.topic = t;
          pool[k].push(it.id);
          if (topics.indexOf(t) === -1) topics.push(t);
        });
      });
    });
    pool.all = pool.micro.concat(pool.macro);
    // колоды без фото прячем; если фото есть только в одной, «Все» повторяет её — тоже прячем
    if (!pool.micro.length || !pool.macro.length) pool.all = [];
    function idsFor(deck, topic) {
      return (pool[deck] || []).filter(function (id) { return !topic || byId[id].topic === topic; });
    }
    $all("[data-deck]").forEach(function (b) {
      var c = $(".count", b);
      if (c) c.textContent = pool[b.dataset.deck].length;
      b.hidden = !pool[b.dataset.deck].length;
    });
    var deckSwitch = $(".fc-head .switch");
    if (deckSwitch) deckSwitch.hidden = $all("[data-deck]").filter(function (b) { return !b.hidden; }).length < 2;

    var st = null;
    try { st = JSON.parse(load("cards") || "null"); } catch (e) { st = null; }
    // сохранённая колода годится, только если все её карточки и её тема ещё есть на сайте
    if (!st || !pool[st.deck] || !pool[st.deck].length || !st.queue || !st.queue.every(function (id) { return byId[id]; }) ||
        (st.topic && topics.indexOf(st.topic) === -1)) st = null;

    function shuffle(a) {
      a = a.slice();
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    }
    function startDeck(deck, topic, ids) {
      if (topic && !idsFor(deck, topic).length) topic = "";
      ids = shuffle(ids || idsFor(deck, topic));
      st = { deck: deck, topic: topic || "", queue: ids, wrong: [], total: ids.length, hist: [] };
      saveState();
      renderCard();
    }
    function saveState() { save("cards", JSON.stringify(st)); }
    function smooth() { return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"; }
    function kindName(it) { return it.kind === "micro" ? "Микропрепарат" : "Макропрепарат"; }

    // темы — с числом карточек в выбранной колоде; пустые не показываем
    function fillTopics() {
      if (!topicSel) return;
      var opts = '<option value="">Все темы (' + pool[st.deck].length + ")</option>";
      topics.forEach(function (t) {
        var n = idsFor(st.deck, t).length;
        if (n) opts += '<option value="' + t.replace(/"/g, "&quot;") + '">' + t + " (" + n + ")</option>";
      });
      topicSel.innerHTML = opts;
      topicSel.value = st.topic || "";
    }
    // описание на обороте: на широком экране по умолчанию раскрыто, на телефоне свёрнуто; выбор запоминаем
    function descOpen() {
      var v = load("cards-desc");
      return v ? v === "1" : window.matchMedia("(min-width: 900px)").matches;
    }

    function renderCard() {
      $all("[data-deck]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.deck === st.deck ? "true" : "false"); });
      fillTopics();
      var left = st.queue.length, done = st.total - left;
      fcCount.textContent = left ? "Осталось " + left + " из " + st.total : "Готово";
      fcBar.style.width = (st.total ? Math.round(done / st.total * 100) : 0) + "%";
      if (undoBtn) undoBtn.hidden = !(st.hist && st.hist.length);
      if (!left) {
        var right = st.total - st.wrong.length;
        fcEl.innerHTML = '<div class="fc fc-done"><h2>Колода пройдена</h2>' +
          "<p>С первого раза узнали " + right + " из " + st.total + ".</p>" +
          (st.wrong.length ? '<div class="fc-missed"><h4>Не узнали с первого раза</h4><ul>' + st.wrong.map(function (id) {
            var w = byId[id];
            return '<li><a href="' + base + "#" + id + '"><span class="n">' + (w.kind === "micro" ? "Микро" : "Макро") + " № " + w.n + "</span> " + w.name + "</a></li>";
          }).join("") + "</ul></div>" : "") +
          '<div class="fc-actions">' +
          (st.wrong.length ? '<button class="btn primary" type="button" data-act="wrong">Повторить ошибки (' + st.wrong.length + ")</button>" : "") +
          '<button class="btn' + (st.wrong.length ? "" : " primary") + '" type="button" data-act="again">Пройти заново</button></div></div>';
        return;
      }
      var it = byId[st.queue[0]];
      var front = frontPhotos(it);
      var body = prepBody(it);
      var more = '<a class="fc-more" href="' + base + "#" + it.id + '">' + (body ? "Открыть в списке препаратов" : "Описание препарата") + "</a>";
      fcEl.innerHTML = '<article class="fc" data-id="' + it.id + '">' + photoBlock(it, { secret: true, eager: true, photos: front }) +
        '<div class="fc-info">' +
        '<div class="fc-front"><div class="fc-kind">' + kindName(it) + "</div><h2>Что это за препарат?</h2>" +
        "<p>Вспомни номер и название, потом проверь себя.</p></div>" +
        '<div class="fc-back" hidden>' +
        '<div class="fc-name"><span class="slide-label">' + it.n + '</span><h2>' + it.name + "</h2></div>" +
        '<div class="fc-kind">' + kindName(it) + " · " + it.topic + (it.stain ? " · окраска: " + it.stain : "") + "</div>" +
        photoNotes(it) +
        (body ? '<details class="fc-desc"' + (descOpen() ? " open" : "") + "><summary>Описание и «Запомни»</summary>" +
          '<div class="fc-desc-body">' + body + more + "</div></details>" : more) +
        "</div></div>" +
        '<div class="fc-actions">' +
        '<button class="btn primary fc-flip" type="button" data-act="flip">Показать название</button>' +
        '<button class="btn fc-ans" type="button" data-act="no" hidden>Не знаю</button>' +
        '<button class="btn primary fc-ans" type="button" data-act="yes" hidden>Знаю</button>' +
        "</div></article>";
      $(".fc", fcEl).photos = front;
      loadAhead();
    }
    // заранее, когда текущее фото уже на экране: у макро — фото без закрашенных этикеток (покажется после ответа),
    // и фото следующей карточки. Дальше по колоде не грузим; в режиме экономии трафика — ничего
    var ahead = [];
    function loadAhead() {
      var id = st.queue[0], main = $(".prep-photos .main", fcEl);
      if (saveData()) return;
      function go() {
        main.removeEventListener("load", go);
        if (st.queue[0] !== id) return;
        ahead = [];
        if (byId[id].kind !== "macro") return next();
        var full = preload(byId[id].photos);
        full.onload = full.onerror = next;
      }
      function next() {
        var it = st.queue[0] === id && byId[st.queue[1]];
        if (it) preload(frontPhotos(it));
      }
      if (main.complete && main.naturalWidth) go();
      else main.addEventListener("load", go);
    }
    // так же, как их покажет карточка: первое — крупно, все — миниатюрами
    function preload(photos) {
      function get(p, thumb) {
        var im = new Image();
        setPhoto(im, p, thumb);
        ahead.push(im);
        return im;
      }
      var main = get(photos[0], false);
      if (photos.length > 1) photos.forEach(function (p) { get(p, true); });
      return main;
    }
    // до ответа: банки с закрашенными этикетками (img/macro-fc), у микро — без фото стекла с номером (*-s.jpg)
    function frontPhotos(it) {
      var ph = (it.photos || []).filter(function (p) { return !/-s\.jpg$/.test(p.src); });
      if (!ph.length) ph = it.photos || [];
      return ph.map(function (p) { return it.kind === "macro" ? fcPhoto(p) : p; });
    }
    function flip() {
      var card = $(".fc[data-id]", fcEl);
      if (!card || card.classList.contains("flipped")) return;
      var it = byId[card.dataset.id];
      card.classList.add("flipped");
      $(".fc-front", card).hidden = true;
      $(".fc-back", card).hidden = false;
      $(".fc-flip", card).hidden = true;
      $all(".fc-ans", card).forEach(function (b) { b.hidden = false; });
      // после ответа — все фото как есть: с этикетками и фото стекла
      if (card.photos && card.photos.length === it.photos.length) {
        // набор фото тот же — меняем их на месте, без мигания
        card.photos = null;
        setMain($(".prep-photos .main", card), 0);
        syncHolderPhotos(card);
      } else {
        var box = document.createElement("div");
        box.innerHTML = photoBlock(it, { eager: true });
        card.replaceChild(box.firstChild, $(".prep-photos", card));
        card.photos = null;
      }
      $('[data-act="yes"]', card).focus({ preventScroll: true });
      // на телефоне название оказывается под фото — докручиваем, чтобы оно и строка «Описание» были видны над кнопками
      var bar = $(".fc-actions", card).getBoundingClientRect();
      var info = $(".fc-desc > summary, .fc-back > .fc-more", card) || $(".fc-back > .fc-kind", card);
      info = info.getBoundingClientRect();
      var visible = Math.min(window.innerHeight, bar.top) - 12;
      if (info.bottom > visible) window.scrollBy({ top: info.bottom - visible, behavior: smooth() });
    }
    function toCardTop() {
      var top = fcEl.getBoundingClientRect().top;
      if (top < 0) window.scrollBy(0, top - 12);
    }
    function answer(knew) {
      // для «Отменить» — как было до ответа
      st.hist = (st.hist || []).concat([{ queue: st.queue.slice(), wrong: st.wrong.slice() }]).slice(-30);
      var id = st.queue.shift();
      if (!knew) {
        if (st.wrong.indexOf(id) === -1) st.wrong.push(id);
        // забытая карточка вернётся через пару других
        st.queue.splice(Math.min(3, st.queue.length), 0, id);
      }
      saveState();
      renderCard();
      toCardTop();
    }
    // «Отменить»: вернуть прошлую карточку уже открытой — можно ответить ещё раз
    function undo() {
      if (!st.hist || !st.hist.length) return;
      var h = st.hist.pop();
      st.queue = h.queue;
      st.wrong = h.wrong;
      saveState();
      renderCard();
      toCardTop();
      flip();
    }
    fcEl.addEventListener("click", function (e) {
      var sum = e.target.closest("summary");
      // раскрыто ли описание — запоминаем, следующая карточка откроется так же
      if (sum && sum.parentNode.classList.contains("fc-desc")) { save("cards-desc", sum.parentNode.open ? "0" : "1"); return; }
      var b = e.target.closest("[data-act]");
      if (!b) return;
      var a = b.dataset.act;
      if (a === "flip") flip();
      else if (a === "yes" || a === "no") answer(a === "yes");
      else if (a === "wrong") startDeck(st.deck, st.topic, st.wrong);
      else if (a === "again") startDeck(st.deck, st.topic);
    });
    $all("[data-deck]").forEach(function (b) {
      b.addEventListener("click", function () { startDeck(b.dataset.deck, st.topic); });
    });
    if (topicSel) topicSel.addEventListener("change", function () {
      startDeck(st.deck, topicSel.value);
      // фокус — на «Показать название», чтобы пробел сразу открывал карточку, а не список тем
      var fb = $(".fc-flip", fcEl);
      if (fb) fb.focus({ preventScroll: true });
    });
    if (undoBtn) undoBtn.addEventListener("click", undo);
    var restart = $("#fc-restart");
    if (restart) restart.addEventListener("click", function () { startDeck(st.deck, st.topic); });
    document.addEventListener("keydown", function (e) {
      if (document.querySelector(".lb.on") || (e.target.closest && e.target.closest("input, textarea, select"))) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Backspace") {
        if (st.hist && st.hist.length) { e.preventDefault(); undo(); }
        return;
      }
      var card = $(".fc[data-id]", fcEl);
      if (!card) return;
      var flipped = card.classList.contains("flipped");
      if (!flipped && (e.key === " " || e.key === "Enter")) { e.preventDefault(); flip(); }
      else if (flipped && (e.key === "ArrowRight" || e.key === "2")) answer(true);
      else if (flipped && (e.key === "ArrowLeft" || e.key === "1")) answer(false);
    });

    if (st) renderCard();
    else startDeck(pool.micro.length ? "micro" : "macro", "");
  }

  /* ---------- страница вопросов ---------- */
  if (page === "voprosy") {
    var V = window.VOPROSY;
    var listEl = $("#list");
    var toc = $("#toc");
    if (!V || !V.length) {
      listEl.innerHTML = '<p class="empty">Ответы ещё не добавлены.</p>';
    } else {
      var total = 0;
      toc.innerHTML = V.map(function (s) {
        // номера подряд — диапазон «1–12»; вразнобой (вопросы собраны по темам) — число вопросов
        var nums = s.items.map(function (it) { return it.n; });
        var inRow = nums.every(function (n, i) { return i === 0 || n === nums[i - 1] + 1; });
        var label = !nums.length ? "" : nums.length === 1 ? "№ " + nums[0] :
          inRow ? nums[0] + "–" + nums[nums.length - 1] : nums.length + " вопр.";
        return '<a href="#' + s.id + '">' + s.title + ' <span class="n">' + label + "</span></a>";
      }).join("");
      var qText = {};
      V.forEach(function (s) { s.items.forEach(function (it) { qText[it.n] = it.q; }); });
      // s.bilety — билеты: каждый — список номеров вопросов по порядку, ответы на них разобраны выше или ниже
      var bilety = function (list) {
        return '<div class="bilety">' + list.map(function (nums, i) {
          return '<details class="bilet"><summary>Билет ' + (i + 1) + "</summary><ol>" + nums.map(function (n) {
            return '<li><a href="#q-' + n + '">' + qText[n] + "</a></li>";
          }).join("") + "</ol></details>";
        }).join("") + "</div>";
      };
      listEl.innerHTML = V.map(function (s) {
        return '<section data-group id="' + s.id + '"><h2 class="group-title">' + s.title + ' <span class="count">' + s.items.length + "</span></h2>" +
          (s.bilety ? bilety(s.bilety) : "") +
          s.items.map(function (it) {
            total++;
            var chips = (it.preps || []).filter(function (id) { return byId[id]; }).map(function (id) {
              var p = byId[id];
              return '<a class="chip" href="' + base + "#" + id + '">' + (p.kind === "micro" ? "Микро" : "Макро") + " № " + p.n + " · " + p.name + "</a>";
            }).join("");
            return '<article class="qa" id="q-' + it.n + '" data-text data-n="' + it.n + '">' +
              '<h3 class="qa-q"><span class="qa-n">' + it.n + "</span><span>" + it.q + "</span></h3>" +
              '<button class="btn reveal" type="button">Показать ответ</button>' +
              '<div class="qa-body">' + (it.a || "") + remember(it.zapomni) + mnemo(it.mnemo) +
              (it.src ? '<div class="src">Источник: ' + it.src + "</div>" : "") +
              (chips ? '<div class="chips">' + chips + "</div>" : "") +
              "</div></article>";
          }).join("") + "</section>";
      }).join("");
      var c = $("#qcount");
      if (c) c.textContent = total;
      // для телефона: каждой ячейке — название её колонки (см. style.css)
      $all(".qa-body table").forEach(function (t) {
        var heads = $all("thead th", t).map(function (th) { return th.textContent.trim(); });
        $all("tbody tr", t).forEach(function (tr) {
          $all("td", tr).forEach(function (td, i) { if (heads[i]) td.dataset.label = heads[i]; });
        });
      });
    }
    setQuiz(load("quiz-voprosy") === "1");
    applySearch();
    var toHash = function () {
      var t = location.hash && document.getElementById(location.hash.slice(1));
      if (t) goTo(t);
    };
    if (!restorePlace()) toHash();
    window.addEventListener("hashchange", function () {
      // у записи, где уже были, есть свой state — туда браузер возвращает сам
      if (history.state) return;
      toHash();
      placeKey();
    });
  }

  /* ---------- лайтбокс с зумом ---------- */
  var lb = document.createElement("div");
  lb.className = "lb";
  lb.setAttribute("role", "dialog");
  lb.setAttribute("aria-modal", "true");
  lb.setAttribute("aria-label", "Просмотр фото");
  lb.innerHTML = '<img alt=""><button class="lb-close" type="button" aria-label="Закрыть"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>' +
    '<div class="lb-bar"><button class="lb-prev" type="button" aria-label="Предыдущее фото"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>' +
    '<span class="lb-cap"></span><button class="lb-next" type="button" aria-label="Следующее фото"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button></div>';
  document.body.appendChild(lb);
  var lbImg = $("img", lb), lbCap = $(".lb-cap", lb);
  var gallery = [], gi = 0, scale = 1, tx = 0, ty = 0;
  var pointers = {}, startDist = 0, startScale = 1, last = null, lastFocus = null;

  function applyT() {
    lbImg.style.transform = "translate(calc(-50% + " + tx + "px), calc(-50% + " + ty + "px)) scale(" + scale + ")";
  }
  function show(i) {
    gi = (i + gallery.length) % gallery.length;
    scale = 1; tx = 0; ty = 0;
    lbImg.alt = gallery.secret ? "Фото препарата" : gallery[gi].alt;
    // в самопроверке подпись с названием выдала бы ответ
    var pos = gallery.length > 1 ? (gi + 1) + " из " + gallery.length : "";
    if (gallery.secret) lbCap.textContent = "Фото" + (pos ? " " + pos : "");
    else lbCap.textContent = gallery[gi].alt + (pos ? " (" + pos + ")" : "");
    $(".lb-prev", lb).style.visibility = gallery.length > 1 ? "visible" : "hidden";
    $(".lb-next", lb).style.visibility = gallery.length > 1 ? "visible" : "hidden";
    fitBar();
    applyT();
    loadLb(gallery[gi]);
  }
  // пока грузится исходное фото, на его месте и в том же размере — уменьшенная версия
  var lbLow = null, lbWait = null, lbSeen = {};
  function putLb(src, low) {
    lbLow = low || null;
    fitLow();
    lbImg.src = src;
    lbImg.style.visibility = "";
  }
  function fitLow() {
    lbImg.style.width = !lbLow ? "" : Math.min(lbLow[0], window.innerWidth * 0.96,
      (lb.clientHeight - 72 - $(".lb-bar", lb).offsetHeight) * lbLow[0] / lbLow[1]) + "px";
  }
  function stopLb() {
    if (!lbWait) return;
    lbWait.onload = lbWait.onerror = null;
    lbWait.removeAttribute("src"); // пролистнули или закрыли — недогруженное фото больше не нужно
    lbWait = null;
  }
  function fetchLb(src, done) {
    var im = lbWait = new Image();
    im.onload = im.onerror = function (e) { lbWait = null; done(e.type === "load"); };
    im.src = src;
  }
  function loadLb(p) {
    stopLb();
    function full() {
      fetchLb(p.src, function (ok) {
        if (!ok) return;
        lbSeen[p.src] = true;
        putLb(p.src);
        // следующее фото листают почти всегда — его уменьшенная версия пусть будет готова
        var next = gallery[(gi + 1) % gallery.length];
        if (next !== p && next.low && !saveData()) new Image().src = next.low;
      });
    }
    if (!p.low || lbSeen[p.src]) putLb(p.src);
    else if (p.ready) { putLb(p.low, p.size); full(); }
    else fetchLb(p.low, function (ok) { if (ok) { putLb(p.low, p.size); full(); } else putLb(p.src); });
  }
  // подпись бывает в 1–3 строки — фото не должно заходить под нижнюю панель
  function fitBar() { lb.style.setProperty("--bar", $(".lb-bar", lb).offsetHeight + "px"); fitLow(); }
  window.addEventListener("resize", function () { if (lb.classList.contains("on")) fitBar(); });
  function openLb(imgs, i) {
    gallery = imgs; lastFocus = document.activeElement;
    lb.classList.add("on"); document.body.style.overflow = "hidden";
    lbImg.style.visibility = "hidden"; // прошлое фото не показываем, пока новое не готово
    show(i); $(".lb-close", lb).focus();
  }
  function closeLb() {
    lb.classList.remove("on"); document.body.style.overflow = "";
    stopLb();
    if (lastFocus) lastFocus.focus();
  }
  document.addEventListener("click", function (e) {
    var img = e.target.closest(".prep-photos img");
    if (!img || Date.now() - swipedAt < 400) return; // это был свайп, а не нажатие
    var wrap = img.closest(".prep-photos");
    var seen = {}, imgs = [];
    $all("img", wrap).forEach(function (im) {
      if (seen[im.dataset.i]) return;
      seen[im.dataset.i] = true;
      // src — исходное фото (в самопроверке — копия с закрашенной этикеткой), low — уменьшенная версия
      var key = im.getAttribute("src").slice(base.length);
      var ready = im.classList.contains("main") && im.complete && im.naturalWidth > 0 && !!im.getAttribute("srcset");
      imgs[+im.dataset.i] = {
        src: im.src, alt: im.alt, size: FOTO[key], ready: ready,
        low: ready ? im.currentSrc : FOTO[key] && !noWebp ? webSrc(key, 800) : ""
      };
    });
    imgs = imgs.filter(Boolean);
    var holder = img.closest(".prep, .fc");
    imgs.secret = holder.classList.contains("fc") ? !holder.classList.contains("flipped")
      : document.body.classList.contains("quiz") && !holder.classList.contains("open");
    openLb(imgs, +img.dataset.i);
  });
  $(".lb-close", lb).addEventListener("click", closeLb);
  $(".lb-prev", lb).addEventListener("click", function () { show(gi - 1); });
  $(".lb-next", lb).addEventListener("click", function () { show(gi + 1); });
  lb.addEventListener("click", function (e) { if (e.target === lb && Date.now() - swipedAt > 400) closeLb(); });
  document.addEventListener("keydown", function (e) {
    if (!lb.classList.contains("on")) return;
    if (e.key === "Escape") closeLb();
    if (e.key === "ArrowLeft") show(gi - 1);
    if (e.key === "ArrowRight") show(gi + 1);
    if (e.key === "+" || e.key === "=") { scale = Math.min(8, scale * 1.25); applyT(); }
    if (e.key === "-") { scale = Math.max(1, scale / 1.25); if (scale === 1) { tx = ty = 0; } applyT(); }
  });
  lb.addEventListener("wheel", function (e) {
    e.preventDefault();
    var f = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    var ns = Math.min(8, Math.max(1, scale * f));
    var cx = e.clientX - window.innerWidth / 2, cy = e.clientY - window.innerHeight / 2;
    tx = cx - (cx - tx) * (ns / scale); ty = cy - (cy - ty) * (ns / scale);
    scale = ns; if (scale === 1) { tx = ty = 0; }
    applyT();
  }, { passive: false });
  lbImg.addEventListener("dblclick", function (e) {
    if (scale > 1) { scale = 1; tx = ty = 0; }
    else {
      var cx = e.clientX - window.innerWidth / 2, cy = e.clientY - window.innerHeight / 2;
      scale = 2.5; tx = -cx * 1.5; ty = -cy * 1.5;
    }
    applyT();
  });
  // свайп вбок листает фото (и по самому фото, и по тёмному фону вокруг); при увеличении палец двигает фото
  var lbSwipe = null;
  lb.addEventListener("pointerdown", function (e) {
    if (e.target.closest("button")) return;
    if (e.target === lbImg) lbImg.setPointerCapture(e.pointerId);
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers);
    if (ids.length === 2) {
      var a = pointers[ids[0]], b = pointers[ids[1]];
      startDist = Math.hypot(a.x - b.x, a.y - b.y); startScale = scale;
      lbSwipe = null;
    } else {
      lbSwipe = scale === 1 && gallery.length > 1 ? { x: e.clientX, y: e.clientY } : null;
    }
    last = { x: e.clientX, y: e.clientY };
  });
  lb.addEventListener("pointermove", function (e) {
    if (!pointers[e.pointerId]) return;
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers);
    if (ids.length === 2) {
      var a = pointers[ids[0]], b = pointers[ids[1]];
      var d = Math.hypot(a.x - b.x, a.y - b.y);
      scale = Math.min(8, Math.max(1, startScale * d / startDist));
      if (scale === 1) { tx = ty = 0; }
      applyT();
    } else if (lbSwipe) {
      tx = e.clientX - lbSwipe.x; // фото едет за пальцем
      applyT();
    } else if (ids.length === 1 && scale > 1 && last) {
      tx += e.clientX - last.x; ty += e.clientY - last.y;
      last = { x: e.clientX, y: e.clientY };
      applyT();
    }
  });
  function up(e) {
    if (!pointers[e.pointerId]) return;
    delete pointers[e.pointerId]; last = null;
    var s = lbSwipe;
    lbSwipe = null;
    if (!s) return;
    var dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) > 10) swipedAt = Date.now();
    if (e.type === "pointerup" && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(gi + (dx < 0 ? 1 : -1));
    else { tx = 0; applyT(); }
  }
  lb.addEventListener("pointerup", up);
  lb.addEventListener("pointercancel", up);
})();
