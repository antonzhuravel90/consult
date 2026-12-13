/* Рух поза першим екраном: стан шапки, п'ять днів за прокруткою, поява блоків на пружині. */
(function () {
  "use strict";

  var mm = window.matchMedia ? window.matchMedia.bind(window) : function () { return { matches: false }; };
  var reduce = mm("(prefers-reduced-motion: reduce)").matches;
  var wide = mm("(min-width: 900px)");

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  /* Прокрутка: стан шапки, смуга п'яти днів, дні загоряються по черзі */
  var header = document.querySelector(".site-header");
  var steps = document.querySelector(".steps");
  var days = steps ? Array.prototype.slice.call(steps.children) : [];
  var ticking = false;

  if (steps && !reduce) steps.classList.add("is-live");

  function onScroll() {
    ticking = false;
    var vh = window.innerHeight;
    if (header) header.classList.toggle("is-stuck", window.scrollY > 24);
    if (steps) {
      var s = steps.getBoundingClientRect();
      var q = reduce ? 1 : clamp01((vh * 0.85 - s.top) / (vh * 0.45));
      steps.style.setProperty("--prog", q.toFixed(3));
      if (!reduce) {
        days.forEach(function (li) {
          var on = wide.matches
            ? q > 0 && q >= li.offsetLeft / (steps.offsetWidth || 1)
            : li.getBoundingClientRect().top < vh * 0.78;
          li.classList.toggle("is-on", on);
        });
      }
    }
  }
  function requestScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }
  window.addEventListener("scroll", requestScroll, { passive: true });
  window.addEventListener("resize", requestScroll);
  onScroll();

  if (reduce || !("IntersectionObserver" in window)) return;

  /* Поява блоків. Ті, що входять у кадр разом, ідуть один за одним. */
  var STEP = 80;
  var io = new IntersectionObserver(function (entries) {
    var n = 0;
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      var el = en.target;
      io.unobserve(el);
      var delay = Math.min(n, 6) * STEP;
      n += 1;
      el.style.setProperty("--md", delay + "ms");
      el.classList.add("m-go");
      el.classList.remove("m-out", "chips-out");
      setTimeout(function () {
        el.classList.remove("m-go", "m-self", "m-kids");
        el.style.removeProperty("--md");
      }, delay + 1500);
    });
  }, { threshold: 0.01, rootMargin: "0px 0px -7% 0px" });

  function watch(selector, kind) {
    document.querySelectorAll(selector).forEach(function (el) {
      el.classList.add(kind, "m-out");
      io.observe(el);
    });
  }

  /* Блок підіймається цілим */
  watch(".band:not(.hero):not(.page):not(.final) h2, .lede, .note, .sheet, .dl, .price, .about__text, .systems, .final__in", "m-self");
  /* Лінія малюється, вміст рядка підіймається */
  watch(".duo > div, .impl > div, .faq details, .steps li, .xp > div, .tbl:not(.tbl--report) tbody tr", "m-kids");

  /* Плашки розмірів у прикладі звіту вискакують, коли рядок входить у кадр */
  document.querySelectorAll(".tbl--report tbody tr").forEach(function (tr) {
    tr.querySelectorAll(".sz").forEach(function (sz, i) { sz.style.setProperty("--ci", i); });
    tr.classList.add("chips-out");
    io.observe(tr);
  });
})();
