/* Рух поза першим екраном: смуга прокрутки, смуга п'яти днів, стрічка систем, плашки розмірів. І меню на телефоні. */
(function () {
  "use strict";

  var mm = window.matchMedia ? window.matchMedia.bind(window) : function () { return { matches: false }; };
  var reduce = mm("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  /* Прокрутка: стан шапки, смуга сторінки, смуга п'яти днів */
  var header = document.querySelector(".site-header");
  var steps = document.querySelector(".steps");
  var ticking = false;
  var bar = null;

  if (!reduce) {
    bar = document.createElement("div");
    bar.className = "progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
  }

  function onScroll() {
    ticking = false;
    var vh = window.innerHeight;
    if (header) header.classList.toggle("is-stuck", window.scrollY > 24);
    if (bar) {
      var max = root.scrollHeight - vh;
      bar.style.setProperty("--sp", (max > 0 ? clamp01(window.scrollY / max) : 0).toFixed(4));
    }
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

  /* Меню на телефоні: закривається після вибору, дотику поза ним і клавіші Esc */
  var menu = document.querySelector(".menu");
  if (menu) {
    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) menu.open = false;
    });
    document.addEventListener("pointerdown", function (e) {
      if (menu.open && !menu.contains(e.target)) menu.open = false;
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !menu.open) return;
      menu.open = false;
      menu.querySelector("summary").focus();
    });
    menu.addEventListener("focusout", function (e) {
      if (menu.open && e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false;
    });
  }

  if (reduce) return;

  /* Стрічка систем: список дублюється, щоб рух був безперервним */
  document.querySelectorAll(".ticker").forEach(function (t) {
    var track = t.querySelector(".ticker__track");
    var list = track && track.querySelector("ul");
    if (!list) return;
    var copy = list.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    copy.removeAttribute("aria-labelledby");
    track.appendChild(copy);
    t.classList.add("is-run");
  });

  /* Плашки розмірів у прикладі звіту вискакують, коли рядок входить у кадр */
  if (!("IntersectionObserver" in window)) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      en.target.classList.remove("chips-out");
    });
  }, { threshold: 0.01, rootMargin: "0px 0px -3% 0px" });
  document.querySelectorAll(".tbl--report tbody tr").forEach(function (tr) {
    tr.querySelectorAll(".sz").forEach(function (sz, i) { sz.style.setProperty("--ci", i); });
    tr.classList.add("chips-out");
    io.observe(tr);
  });
})();
