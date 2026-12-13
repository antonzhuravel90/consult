/* Рух поза першим екраном: стан шапки, смуга п'яти днів, спокійна поява блоків. */
(function () {
  "use strict";

  var mm = window.matchMedia ? window.matchMedia.bind(window) : function () { return { matches: false }; };
  var reduce = mm("(prefers-reduced-motion: reduce)").matches;

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  /* Прокрутка: стан шапки, смуга п'яти днів */
  var header = document.querySelector(".site-header");
  var steps = document.querySelector(".steps");
  var ticking = false;

  function onScroll() {
    ticking = false;
    var vh = window.innerHeight;
    if (header) header.classList.toggle("is-stuck", window.scrollY > 24);
    if (steps) {
      var s = steps.getBoundingClientRect();
      var q = reduce ? 1 : clamp01((vh * 0.85 - s.top) / (vh * 0.45));
      steps.style.setProperty("--prog", q.toFixed(3));
    }
  }
  function requestScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }
  window.addEventListener("scroll", requestScroll, { passive: true });
  window.addEventListener("resize", requestScroll);
  onScroll();

  if (reduce || !("IntersectionObserver" in window)) return;

  /* Поява: заголовок секції та її головний блок, без каскаду по картках */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      en.target.classList.add("rv-in");
    });
  }, { threshold: 0.01, rootMargin: "0px 0px -6% 0px" });

  var sel = ".band:not(.hero):not(.page) h2, .duo, .tbl:not(.tbl--report), .sheet, .prices, .steps, .about, .faq, .impl, .bryf";
  document.querySelectorAll(sel).forEach(function (el) {
    el.classList.add("rv");
    el.addEventListener("transitionend", function done(ev) {
      if (ev.target !== el || ev.propertyName !== "transform") return;
      el.removeEventListener("transitionend", done);
      el.classList.remove("rv", "rv-in");
    });
    io.observe(el);
  });
})();
