/* Рух: світло від курсора, поява під час прокрутки, нахил карток, аркуш звіту в перспективі. */
(function () {
  "use strict";

  var root = document.documentElement;
  var mm = window.matchMedia ? window.matchMedia.bind(window) : function () { return { matches: false }; };
  var reduce = mm("(prefers-reduced-motion: reduce)").matches;
  var fine = mm("(hover: hover) and (pointer: fine)").matches;

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  /* Прокрутка: стан шапки, нахил аркуша, смуга п'яти днів */
  var header = document.querySelector(".site-header");
  var sheet = document.querySelector(".sheet");
  var steps = document.querySelector(".steps");
  var ticking = false;

  function onScroll() {
    ticking = false;
    var vh = window.innerHeight;
    if (header) header.classList.toggle("is-stuck", window.scrollY > 24);
    if (sheet && !reduce) {
      var r = sheet.getBoundingClientRect();
      var p = clamp01((vh - r.top) / (vh * 0.8));
      var e = 1 - Math.pow(1 - p, 2);
      sheet.style.setProperty("--tilt", ((1 - e) * 26).toFixed(2) + "deg");
      sheet.style.setProperty("--lift", ((1 - e) * 70).toFixed(1) + "px");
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

  /* Маленький склад у фінальному блоці */
  var art = document.getElementById("final-art");
  if (art) {
    var mini = document.createElement("div");
    mini.className = "mini";
    var kinds = "sell rest sell slow sell  rest sell sell rest slow  sell slow rest sell sell  slow rest sell rest sell".split(/\s+/);
    kinds.forEach(function (k, i) {
      var p = document.createElement("span");
      p.className = "pl pl--" + k;
      p.style.setProperty("--k", (0.7 + ((i * 37) % 10) / 14).toFixed(2));
      ["t", "f", "s"].forEach(function (cls) {
        var f = document.createElement("i");
        f.className = cls;
        p.appendChild(f);
      });
      mini.appendChild(p);
    });
    art.appendChild(mini);
  }

  if (reduce) return;

  /* Світло від курсора на тлі */
  if (fine) {
    var mx = 0, my = 0, spot = false;
    window.addEventListener("pointermove", function (e) {
      mx = e.clientX; my = e.clientY;
      if (!spot) {
        spot = true;
        requestAnimationFrame(function () {
          spot = false;
          root.style.setProperty("--mx", mx + "px");
          root.style.setProperty("--my", my + "px");
        });
      }
    }, { passive: true });
  }

  /* Поява блоків: піднімаються з нахилу, сусіди з невеликою затримкою */
  if ("IntersectionObserver" in window) {
    var groups = [
      [".band:not(.hero) h2", 0],
      [".duo > div", 90],
      [".svc", 80],
      [".ring", 0],
      [".tbl:not(.tbl--report) tbody tr", 70],
      [".price", 90],
      [".steps li", 90],
      [".about", 0],
      [".faq details", 60],
      [".final__in", 0],
      [".bryf__form, .bryf__side", 120],
      [".h1--sm, .page__lead, .lede, .note", 0]
    ];
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        en.target.classList.add("rv-in");
      });
    }, { threshold: 0.01, rootMargin: "0px 0px -8% 0px" });

    groups.forEach(function (g) {
      var seen = new Map();
      document.querySelectorAll(g[0]).forEach(function (el) {
        var n = seen.get(el.parentNode) || 0;
        seen.set(el.parentNode, n + 1);
        el.style.setProperty("--rd", (n * g[1]) + "ms");
        el.classList.add("rv");
        el.addEventListener("transitionend", function done(ev) {
          if (ev.target !== el || ev.propertyName !== "transform") return;
          el.removeEventListener("transitionend", done);
          el.classList.remove("rv", "rv-in");
        });
        io.observe(el);
      });
    });
  }

  if (!fine) return;

  /* Картки нахиляються до курсора */
  document.querySelectorAll(".duo > div, .svc, .price, .steps li").forEach(function (el) {
    el.classList.add("tilt");
    el.addEventListener("pointermove", function (e) {
      if (el.classList.contains("rv")) return;
      var r = el.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width;
      var y = (e.clientY - r.top) / r.height;
      el.classList.add("is-on");
      el.style.transform = "perspective(900px) rotateX(" + ((0.5 - y) * 9).toFixed(2) + "deg) rotateY(" +
        ((x - 0.5) * 11).toFixed(2) + "deg) translateZ(8px)";
      el.style.setProperty("--gx", (x * 100).toFixed(1) + "%");
      el.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
    });
    el.addEventListener("pointerleave", function () {
      el.classList.remove("is-on");
      el.style.transform = "";
    });
  });

  /* Головна кнопка трохи тягнеться за курсором */
  document.querySelectorAll(".btn--sky").forEach(function (btn) {
    btn.addEventListener("pointermove", function (e) {
      var r = btn.getBoundingClientRect();
      var dx = e.clientX - (r.left + r.width / 2);
      var dy = e.clientY - (r.top + r.height / 2);
      btn.style.transform = "translate(" + (dx * 0.18).toFixed(1) + "px," + (dy * 0.28).toFixed(1) + "px)";
    });
    btn.addEventListener("pointerleave", function () { btn.style.transform = ""; });
  });
})();
