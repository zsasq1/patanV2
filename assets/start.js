/*
  Служебное, после загрузки страницы: счётчик посещений и кэш для быстрых заходов и работы без сети (sw.js).
  Подключается последним; если что-то здесь недоступно, сайт работает как обычно.
*/
(function () {
  "use strict";

  var src = document.currentScript && document.currentScript.src;
  var root = src ? src.replace(/assets\/[^\/]*$/, "") : "";

  // не мешаем странице: ждём, пока она загрузится вместе с фото рядом с экраном (но не дольше 30 с) и браузер освободится
  function photosPending() {
    return Array.prototype.some.call(document.images, function (img) {
      var r = img.getBoundingClientRect();
      return !img.complete && r.width > 0 && r.bottom > -r.height && r.top < window.innerHeight * 2;
    });
  }
  function later(fn) {
    var tries = 0, started = false;
    function check() {
      if (tries++ < 60 && photosPending()) setTimeout(check, 500);
      else if (window.requestIdleCallback) window.requestIdleCallback(fn, { timeout: 3000 });
      else fn();
    }
    function start() {
      if (!started) { started = true; setTimeout(check, 500); }
    }
    if (document.readyState === "complete") start();
    else {
      window.addEventListener("load", start);
      setTimeout(start, 8000); // какой-то файл застрял
    }
  }

  later(function () {
    var s = document.createElement("script");
    s.async = true;
    s.setAttribute("data-goatcounter", "https://zebalka.goatcounter.com/count");
    s.src = "https://gc.zgo.at/count.js";
    document.head.appendChild(s);
  });

  var sw = null;
  try { sw = navigator.serviceWorker; } catch (e) {}
  if (!sw || !root || !window.caches || !window.Promise) return;

  function saveData() {
    var c = navigator.connection;
    return !!(c && c.saveData);
  }
  // просим sw.js запастись страницами и данными обоих коллоквиумов; уже показанные фото — из кэша браузера
  function warm() {
    if (!sw.controller) return;
    var photos = [];
    try {
      photos = performance.getEntriesByType("resource").filter(function (r) {
        return r.name.indexOf(root) === 0 && /\.(jpe?g|png|webp|avif)$/.test(r.name);
      }).map(function (r) { return r.name.slice(root.length); });
    } catch (e) {}
    sw.controller.postMessage({ warm: true, save: saveData(), k2: location.href.indexOf(root + "k2/") === 0, photos: photos });
  }
  later(function () {
    try {
      sw.addEventListener("controllerchange", warm);
      sw.register(root + "sw.js").catch(function () {});
      warm();
    } catch (e) {}
  });

  // Safari не отличает в sw.js переход по ссылке от обновления страницы — подсказываем
  if (!(window.Request && "isReloadNavigation" in window.Request.prototype)) {
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      var url = a ? a.href.replace(/#.*/, "") : "";
      if (sw.controller && url.indexOf(root) === 0 && url !== location.href.replace(/#.*/, "")) sw.controller.postMessage({ click: url });
    });
  }
})();
