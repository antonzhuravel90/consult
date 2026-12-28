/* Лічильник відвідувань Google Analytics 4. Працює без запиту при першому відкритті;
   вимкнути його можна на сторінці «Конфіденційність», відмова зберігається в браузері.
   Текст заявки, ім'я й бренд сюди не передаються: події містять тільки назву дії та місце на сторінці. */
(function () {
  "use strict";

  var site = window.SITE || {};
  var id = site.ga;
  if (!id || location.hostname !== site.gaHost) return;

  var KEY = "consent-ga";
  var started = false;

  /* Якщо сховище недоступне, вибір діє до закриття сторінки */
  var mem = null;
  function get() { try { var v = localStorage.getItem(KEY); return v === null ? mem : v; } catch (e) { return mem; } }
  function set(v) { mem = v; try { localStorage.setItem(KEY, v); } catch (e) { /* лишається mem */ } }

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }

  function start() {
    window["ga-disable-" + id] = false;
    if (started) return;
    started = true;
    gtag("consent", "default", {
      analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied"
    });
    gtag("js", new Date());
    gtag("config", id, { allow_google_signals: false, allow_ad_personalization_signals: false });
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(id);
    document.head.appendChild(s);
  }

  /* Відмова: лічильник замовкає, його cookie видаляються */
  function stop() {
    window["ga-disable-" + id] = true;
    document.cookie.split(";").forEach(function (c) {
      var name = c.split("=")[0].trim();
      if (!/^_ga/.test(name)) return;
      ["", "; domain=" + location.hostname, "; domain=." + location.hostname].forEach(function (d) {
        document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + d;
      });
    });
  }

  function track(name, params) {
    if (started && !window["ga-disable-" + id]) gtag("event", name, params || {});
  }

  /* Де на сторінці натиснули */
  function place(el) {
    if (el.closest(".site-header")) return "header";
    if (el.closest(".site-footer")) return "footer";
    var s = el.closest("section, .book");
    return s ? (s.id || s.className.split(" ").pop() || "page") : "page";
  }

  /* bryf.js скасовує перехід, коли форма порожня: такі натискання не рахуємо */
  document.addEventListener("click", function (e) {
    var a = e.target.closest("a, button");
    if (!a || e.defaultPrevented) return;
    var href = a.getAttribute("href") || "";
    if (href.indexOf("https://calendar.app.google/") === 0) track("book_click", { place: place(a) });
    else if (a.id === "btn-tg") track("telegram_click");
    else if (a.id === "calc-add") track("calc_add");
    else if (/(^|\/)bryf\.html$/.test(href)) track("brief_open", { place: place(a) });
    else if (/\.pdf$/.test(href)) track("report_open");
  });

  /* Перша дія в калькуляторі й формі: один раз за відкриття сторінки, без самих значень */
  function once(sel, name) {
    var el = document.querySelector(sel);
    if (!el) return;
    el.addEventListener("input", function () { track(name); }, { once: true });
  }
  once(".calc", "calc_use");
  once("#form", "brief_start");
  document.addEventListener("lead-sent", function () { track("lead_sent"); });

  /* Вимкнення на сторінці «Конфіденційність»: кнопка перемикає лічильник і показує його стан */
  var toggle = document.getElementById("consent-again");
  var state = document.getElementById("consent-state");
  function show() {
    var off = get() === "no";
    if (state) state.textContent = off ? "Зараз лічильник вимкнено в цьому браузері." : "Зараз лічильник увімкнено.";
    if (toggle) toggle.textContent = off ? "Увімкнути лічильник" : "Вимкнути лічильник";
  }
  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener("click", function () {
      if (get() === "no") { set("yes"); start(); } else { set("no"); stop(); }
      show();
    });
  }
  show();

  /* Запиту при першому відкритті немає (рішення власника, 2026-12-21): рахуємо всіх, хто не відмовився */
  if (get() !== "no") start();
})();
