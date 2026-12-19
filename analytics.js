/* Лічильник відвідувань Google Analytics 4. Вмикається лише після згоди відвідувача.
   Текст заявки, ім'я й бренд сюди не передаються: події містять тільки назву дії та місце на сторінці. */
(function () {
  "use strict";

  var site = window.SITE || {};
  var id = site.ga;
  if (!id || location.hostname !== site.gaHost) return;

  var KEY = "consent-ga";
  var started = false;

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* сховище недоступне: спитаємо ще раз */ } }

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

  /* Відмова після згоди: лічильник замовкає, його cookie видаляються */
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
    if (started && get() === "yes") gtag("event", name, params || {});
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

  /* Запит згоди: дві однакові кнопки, сторінку не перекриває */
  var box = null;
  function ask() {
    if (box) return;
    box = document.createElement("section");
    box.className = "consent";
    box.setAttribute("aria-label", "Згода на лічильник відвідувань");
    box.innerHTML =
      '<p>Можна порахувати ваш візит? Google Analytics поставить cookie, щоб я бачив, які розділи корисні. ' +
      '<a href="pryvatnist.html">Що збирається</a></p>' +
      '<div class="consent__act"><button type="button" class="btn btn--line btn--sm" data-v="no">Не рахувати</button>' +
      '<button type="button" class="btn btn--line btn--sm" data-v="yes">Дозволити</button></div>';
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      set(b.getAttribute("data-v"));
      box.remove();
      box = null;
      if (b.getAttribute("data-v") === "yes") start(); else stop();
    });
    document.body.appendChild(box);
  }

  /* Кнопка зміни рішення на сторінці «Конфіденційність» */
  var again = document.getElementById("consent-again");
  if (again) {
    again.hidden = false;
    again.addEventListener("click", ask);
  }

  var v = get();
  if (v === "yes") start();
  else if (v !== "no") ask();
})();
