/*
  Вход на сайт по 6-значному коду.
  Подключается синхронно в <head> каждой страницы: пока код не введён,
  <html class="gate-locked"> скрывает содержимое (см. style.css).
  Сам код в файле не хранится — только его SHA-256 хэш.
  Неудачные попытки считаются на браузер (localStorage + cookie),
  всего их 5; после пятой неверной попытки вход заблокирован.
*/
(function () {
  "use strict";

  var root = document.documentElement;
  var LS_KEY = "patanV2-gate";
  var COOKIE_KEY = "patanV2_gate";
  var THEME_KEY = "patanV2-theme";
  var MAX_ATTEMPTS = 5;
  var CODE_LEN = 6;
  var CODE_SALT = "patanV2-gate:";
  // sha256("patanV2-gate:" + код)
  var CODE_HASH = "8a3790d02236c3f3bdbb58c61662e1ff2c0759448e2338b79aad0d3610f0f98b";
  var COOKIE_MAX_AGE = 34560000; // 400 дней — максимум, который держат браузеры

  /* тема оформления — тот же ключ, что в app.js; ставим до первой отрисовки */
  try {
    var savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === "dark" || savedTheme === "light") root.dataset.theme = savedTheme;
  } catch (e) {}

  /* ---------- SHA-256 (синхронный: работает и не на https, и без WebCrypto) ---------- */
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

  function sha256Hex(str) {
    var bytes = [];
    var i, j;
    for (i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 128) bytes.push(c);
      else if (c < 2048) bytes.push(192 | (c >> 6), 128 | (c & 63));
      else bytes.push(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63));
    }
    var bitLen = bytes.length * 8;
    bytes.push(128);
    while (bytes.length % 64 !== 56) bytes.push(0);
    var hi = Math.floor(bitLen / 0x100000000), lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
    bytes.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);

    var H = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    var w = new Array(64);
    for (var off = 0; off < bytes.length; off += 64) {
      for (i = 0; i < 16; i++) {
        j = off + i * 4;
        w[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
      }
      for (i = 16; i < 64; i++) {
        var x = w[i - 15], y = w[i - 2];
        var s0 = (rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)) >>> 0;
        var s1 = (rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10)) >>> 0;
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
        var ch = ((e & f) ^ (~e & g)) >>> 0;
        var t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        var S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
        var maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        var t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    var out = "";
    for (i = 0; i < 8; i++) out += ("00000000" + H[i].toString(16)).slice(-8);
    return out;
  }

  /* ---------- состояние: сколько неудачных попыток и открыт ли доступ ---------- */
  function parseState(raw) {
    if (!raw) return null;
    try {
      var o = JSON.parse(raw);
      if (!o || typeof o !== "object") return null;
      var f = parseInt(o.f, 10);
      if (!isFinite(f) || f < 0) f = 0;
      if (f > MAX_ATTEMPTS) f = MAX_ATTEMPTS;
      return { f: f, u: o.u === true || o.u === 1 };
    } catch (e) { return null; }
  }
  function getCookie(name) {
    var parts = document.cookie ? document.cookie.split("; ") : [];
    for (var i = 0; i < parts.length; i++) {
      var eq = parts[i].indexOf("=");
      if (eq < 0) continue;
      if (parts[i].slice(0, eq) === name) {
        try { return decodeURIComponent(parts[i].slice(eq + 1)); } catch (e) { return ""; }
      }
    }
    return "";
  }
  function setCookie(name, val) {
    var secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = name + "=" + encodeURIComponent(val) + "; path=/; max-age=" + COOKIE_MAX_AGE + "; SameSite=Lax" + secure;
  }
  // берём более строгое из двух хранилищ: больше неудачных попыток или открытый доступ
  function readState() {
    var a = null, b = null, fails = 0, unlocked = false;
    try { a = parseState(localStorage.getItem(LS_KEY)); } catch (e) {}
    try { b = parseState(getCookie(COOKIE_KEY)); } catch (e) {}
    if (a) { fails = Math.max(fails, a.f); unlocked = unlocked || a.u; }
    if (b) { fails = Math.max(fails, b.f); unlocked = unlocked || b.u; }
    if (unlocked) return { f: 0, u: true };
    return { f: fails, u: false };
  }
  var state = readState();

  function saveState() {
    var raw = JSON.stringify({ f: state.f, u: state.u });
    try { localStorage.setItem(LS_KEY, raw); } catch (e) {}
    try { setCookie(COOKIE_KEY, raw); } catch (e) {}
  }

  // доступ уже открыт — поддерживаем оба хранилища синхронными и снимаем замок до первой отрисовки
  if (state.u) {
    var openedRaw = JSON.stringify({ f: 0, u: true });
    try { localStorage.setItem(LS_KEY, openedRaw); } catch (e) {}
    try { setCookie(COOKIE_KEY, openedRaw); } catch (e) {}
    root.classList.remove("gate-locked");
    return;
  }

  var gate = null, card = null, inputs = [], submitBtn = null, errorEl = null, hintEl = null;
  var busy = false;
  var originalTitle = document.title;
  var reduceMotion = false;
  try { reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  var ICON_LOCK = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><path d="M12 15.5v2"/></svg>';
  var ICON_BLOCK = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 7.4-2.1"/><path d="m5 3 14 14"/></svg>';
  var ICON_ARROW = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>';

  function attemptsText(left) {
    if (left === 1) return "Осталась <b>1</b> попытка из " + MAX_ATTEMPTS;
    if (left >= 2 && left <= 4) return "Осталось <b>" + left + "</b> попытки из " + MAX_ATTEMPTS;
    return "Осталось <b>" + left + "</b> попыток из " + MAX_ATTEMPTS;
  }

  function currentCode() {
    var s = "";
    for (var i = 0; i < inputs.length; i++) s += inputs[i].value;
    return s;
  }
  function updateSubmit() {
    if (submitBtn) submitBtn.disabled = busy || currentCode().length !== CODE_LEN;
  }
  function updateHint() {
    if (hintEl) hintEl.innerHTML = attemptsText(Math.max(0, MAX_ATTEMPTS - state.f));
  }
  function setError(msg) {
    if (!errorEl) return;
    if (msg) { errorEl.textContent = msg; errorEl.hidden = false; }
    else { errorEl.textContent = ""; errorEl.hidden = true; }
  }
  function clearError() {
    if (errorEl) setError("");
    for (var i = 0; i < inputs.length; i++) inputs[i].removeAttribute("aria-invalid");
  }
  function focusBox(i) {
    var box = inputs[i];
    if (!box) return;
    try { box.focus({ preventScroll: true }); } catch (e) { box.focus(); }
    try { box.select(); } catch (e) {}
  }
  // раскладывает несколько цифр (вставка, автозаполнение) по клеткам
  function fillBoxes(start, digits) {
    digits = String(digits).replace(/\D/g, "").slice(0, CODE_LEN);
    if (!digits) return;
    var k;
    if (start === 0) {
      for (k = 0; k < CODE_LEN; k++) inputs[k].value = "";
    }
    for (k = 0; k < digits.length && start + k < CODE_LEN; k++) inputs[start + k].value = digits[k];
    focusBox(Math.min(CODE_LEN - 1, start + digits.length));
    clearError();
    updateSubmit();
  }

  function renderBlocked() {
    inputs = []; submitBtn = null; errorEl = null; hintEl = null;
    busy = false;
    document.title = "Доступ заблокирован — Патанатомия";
    card.innerHTML =
      '<div class="gate-badge gate-badge-danger" aria-hidden="true">' + ICON_BLOCK + "</div>" +
      '<p class="gate-kicker">Патанатомия</p>' +
      '<h1 class="gate-title" id="gate-title">Попытки закончились</h1>' +
      '<p class="gate-lead" id="gate-lead">Вы использовали все ' + MAX_ATTEMPTS + " попыток. Доступ к сайту заблокирован.</p>" +
      '<p class="gate-hint gate-hint-blocked">Использовано попыток: <b>' + MAX_ATTEMPTS + "</b> из " + MAX_ATTEMPTS + "</p>";
    if (gate) {
      gate.setAttribute("aria-describedby", "gate-lead");
      gate.setAttribute("tabindex", "-1");
      try { gate.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function renderEntry() {
    inputs = []; submitBtn = null; errorEl = null; hintEl = null;
    busy = false;
    document.title = "Код доступа — Патанатомия";
    var otp = "";
    for (var i = 0; i < CODE_LEN; i++) {
      otp += '<input class="gate-digit" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="1"' +
        ' autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"' +
        ' aria-label="Цифра ' + (i + 1) + '"' + (i === CODE_LEN - 1 ? ' enterkeyhint="go"' : "") + ">";
    }
    card.innerHTML =
      '<div class="gate-badge" aria-hidden="true">' + ICON_LOCK + "</div>" +
      '<p class="gate-kicker">Патанатомия</p>' +
      '<h1 class="gate-title" id="gate-title">Код доступа</h1>' +
      '<p class="gate-lead" id="gate-lead">Введите 6 цифр, чтобы открыть сайт. На вход даётся ' + MAX_ATTEMPTS + " попыток.</p>" +
      '<div class="gate-otp" id="gate-otp" role="group" aria-label="Код из 6 цифр">' + otp + "</div>" +
      '<p class="gate-error" id="gate-error" role="alert" hidden></p>' +
      '<p class="gate-hint" id="gate-hint" aria-live="polite"></p>' +
      '<button class="btn primary gate-submit" type="button" disabled>Войти ' + ICON_ARROW + "</button>";
    if (gate) gate.setAttribute("aria-describedby", "gate-lead");

    inputs = Array.prototype.slice.call(card.querySelectorAll(".gate-digit"));
    submitBtn = card.querySelector(".gate-submit");
    errorEl = card.querySelector("#gate-error");
    hintEl = card.querySelector("#gate-hint");
    updateHint();

    inputs.forEach(function (box, idx) {
      box.addEventListener("keydown", function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === "Backspace") {
          clearError();
          if (!box.value && idx > 0) {
            e.preventDefault();
            inputs[idx - 1].value = "";
            focusBox(idx - 1);
            updateSubmit();
          }
          return;
        }
        if (e.key === "ArrowLeft") { e.preventDefault(); if (idx > 0) focusBox(idx - 1); return; }
        if (e.key === "ArrowRight") { e.preventDefault(); if (idx < CODE_LEN - 1) focusBox(idx + 1); return; }
        if (e.key === "Enter") { e.preventDefault(); submit(); return; }
        if (/^\d$/.test(e.key)) {
          e.preventDefault();
          clearError();
          box.value = e.key;
          if (idx < CODE_LEN - 1) focusBox(idx + 1);
          updateSubmit();
          return;
        }
        if (e.key.length === 1) e.preventDefault();
      });

      // запасной путь для мобильных клавиатур и автозаполнения, где keydown не даёт цифру
      box.addEventListener("input", function () {
        var raw = box.value.replace(/\D/g, "");
        if (raw.length > 1) {
          fillBoxes(raw.length >= CODE_LEN ? 0 : idx, raw);
          return;
        }
        box.value = raw;
        clearError();
        if (raw && idx < CODE_LEN - 1) focusBox(idx + 1);
        updateSubmit();
      });

      box.addEventListener("paste", function (e) {
        e.preventDefault();
        var text = "";
        try { text = (e.clipboardData || window.clipboardData).getData("text") || ""; } catch (err) {}
        var digits = text.replace(/\D/g, "");
        if (!digits) return;
        fillBoxes(digits.length >= CODE_LEN ? 0 : idx, digits);
      });

      box.addEventListener("focus", function () {
        try { box.select(); } catch (e) {}
      });
      box.addEventListener("click", function () {
        try { box.select(); } catch (e) {}
      });
    });

    submitBtn.addEventListener("click", submit);
    focusBox(0);
  }

  function submit() {
    if (busy || !inputs.length || state.u) return;
    if (state.f >= MAX_ATTEMPTS) { renderBlocked(); return; }
    var code = currentCode();
    if (!/^\d{6}$/.test(code)) {
      setError("Введите все 6 цифр");
      for (var i = 0; i < CODE_LEN; i++) {
        if (!inputs[i].value) { focusBox(i); break; }
      }
      return;
    }
    busy = true;
    updateSubmit();
    var ok = sha256Hex(CODE_SALT + code) === CODE_HASH;
    busy = false;
    if (ok) {
      state = { f: 0, u: true };
      saveState();
      unlockUI(true);
      return;
    }
    state.f = Math.min(MAX_ATTEMPTS, state.f + 1);
    saveState();
    if (state.f >= MAX_ATTEMPTS) {
      renderBlocked();
      return;
    }
    inputs.forEach(function (b) { b.value = ""; b.setAttribute("aria-invalid", "true"); });
    setError("Неверный код");
    updateHint();
    updateSubmit();
    card.classList.remove("shake");
    void card.offsetWidth; // перезапуск анимации
    card.classList.add("shake");
    focusBox(0);
  }

  function unlockUI(animate) {
    root.classList.remove("gate-locked");
    document.title = originalTitle;
    if (!gate) return;
    var g = gate;
    gate = null;
    card = null;
    inputs = [];
    submitBtn = null;
    errorEl = null;
    hintEl = null;
    g.setAttribute("aria-hidden", "true");
    if (!animate || reduceMotion) {
      if (g.parentNode) g.parentNode.removeChild(g);
      return;
    }
    g.classList.add("gate-leaving");
    setTimeout(function () {
      if (g.parentNode) g.parentNode.removeChild(g);
    }, 340);
  }

  /* держим фокус внутри карточки, пока сайт закрыт */
  function trapFocus(e) {
    if (e.key !== "Tab" || !card) return;
    var f = Array.prototype.slice.call(card.querySelectorAll("input:not([disabled]), button:not([disabled])"));
    if (!f.length) { e.preventDefault(); return; }
    var first = f[0], last = f[f.length - 1];
    var active = document.activeElement;
    if (!card.contains(active)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    } else if (e.shiftKey && active === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function mount() {
    if (gate) return;
    gate = document.createElement("div");
    gate.id = "patan-gate";
    gate.className = "gate";
    gate.setAttribute("role", "dialog");
    gate.setAttribute("aria-modal", "true");
    gate.setAttribute("aria-labelledby", "gate-title");
    card = document.createElement("div");
    card.className = "gate-card";
    gate.appendChild(card);
    gate.addEventListener("keydown", trapFocus);
    document.body.appendChild(gate);
    if (state.f >= MAX_ATTEMPTS) renderBlocked();
    else renderEntry();
  }

  function init() {
    if (!document.body) return;
    // между разбором <head> и загрузкой DOM состояние могло измениться в другой вкладке
    var fresh = readState();
    if (fresh.u) {
      state = fresh;
      root.classList.remove("gate-locked");
      return;
    }
    state = fresh;
    root.classList.add("gate-locked");
    mount();
  }

  // не DOMContentLoaded: он ждёт данные сайта (скрипты с defer), а окно ввода нужно сразу, как разобрана страница
  if (document.readyState === "loading") {
    document.addEventListener("readystatechange", function ready() {
      document.removeEventListener("readystatechange", ready);
      init();
    });
  } else init();

  // другие вкладки того же браузера: успешный вход открывает сайт и там, а неудачная попытка уменьшает остаток
  window.addEventListener("storage", function (e) {
    if (e.key !== LS_KEY) return;
    if (state.u) return;
    var next = readState();
    if (next.u) {
      state = next;
      unlockUI(true);
      return;
    }
    if (next.f !== state.f) {
      state.f = next.f;
      if (!gate) return;
      if (state.f >= MAX_ATTEMPTS) renderBlocked();
      else { updateHint(); clearError(); updateSubmit(); }
    }
  });
})();
