/* Рух поза першим екраном: смуга прокрутки, п'ять днів, поява блоків, лічильники, світло під курсором. */
(function () {
  "use strict";

  var mm = window.matchMedia ? window.matchMedia.bind(window) : function () { return { matches: false }; };
  var reduce = mm("(prefers-reduced-motion: reduce)").matches;
  var fine = mm("(hover: hover) and (pointer: fine)").matches;
  var wide = mm("(min-width: 900px)");
  var root = document.documentElement;

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  /* Прокрутка: стан шапки, смуга сторінки, смуга п'яти днів, дні загоряються по черзі */
  var header = document.querySelector(".site-header");
  var steps = document.querySelector(".steps");
  var days = steps ? Array.prototype.slice.call(steps.children) : [];
  var ticking = false;
  var bar = null;

  if (!reduce) {
    bar = document.createElement("div");
    bar.className = "progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
    if (steps) steps.classList.add("is-live");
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

  /* Світло під курсором на панелях */
  if (fine) {
    document.querySelectorAll(".price, .calc__fields, .calc__res, .final__in").forEach(function (el) {
      el.classList.add("spot");
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty("--sx", (e.clientX - r.left).toFixed(0) + "px");
        el.style.setProperty("--sy", (e.clientY - r.top).toFixed(0) + "px");
      });
    });
  }

  if (!("IntersectionObserver" in window)) return;

  /* Лічильник: числа в елементі дораховуються від нуля до свого значення */
  var NUM = /\d[\d  ]*\d|\d/g;
  function group(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }
  function countUp(el) {
    /* Кожен елемент рахується один раз: другий запуск узяв би за ціль проміжне число */
    if (el.hasAttribute("data-counted")) return;
    el.setAttribute("data-counted", "");
    var nodes = [];
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      if (/\d/.test(node.nodeValue)) nodes.push({ node: node, src: node.nodeValue });
    }
    if (!nodes.length) return;
    var D = 900;
    var t0 = performance.now();
    var done = false;
    function paint(e) {
      nodes.forEach(function (o) {
        o.node.nodeValue = e >= 1 ? o.src : o.src.replace(NUM, function (m) {
          return group(Math.round(Number(m.replace(/\D/g, "")) * e));
        });
      });
    }
    function finish() { if (!done) { done = true; paint(1); } }
    (function step(now) {
      if (done) return;
      var k = Math.min(1, (now - t0) / D);
      if (k >= 1) { finish(); return; }
      paint(1 - Math.pow(1 - k, 3));
      requestAnimationFrame(step);
    })(t0);
    /* Якщо кадри не йдуть (фонова вкладка), число однаково стає справжнім */
    setTimeout(finish, D + 400);
  }
  document.querySelectorAll('.price__sum, .tbl--report td[data-label^="Продано"]').forEach(function (el) {
    el.setAttribute("data-count", "");
  });

  /* Заголовки секцій розбиваються на слова */
  function splitWords(el) {
    if (el.children.length) return false;
    var words = el.textContent.trim().split(/\s+/);
    el.textContent = "";
    words.forEach(function (w, i) {
      var span = document.createElement("span");
      span.className = "hw";
      span.style.setProperty("--i", i);
      span.textContent = w;
      el.appendChild(span);
      if (i < words.length - 1) el.appendChild(document.createTextNode(" "));
    });
    return true;
  }

  /* Поява блоків. Ті, що входять у кадр разом, ідуть один за одним. */
  var STEP = 45;
  var io = new IntersectionObserver(function (entries) {
    var n = 0;
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      var el = en.target;
      io.unobserve(el);
      var delay = Math.min(n, 5) * STEP;
      n += 1;
      el.style.setProperty("--md", delay + "ms");
      el.classList.add("m-go");
      el.classList.remove("m-out", "chips-out");
      var counters = el.hasAttribute("data-count") ? [el] : Array.prototype.slice.call(el.querySelectorAll("[data-count]"));
      if (counters.length) setTimeout(function () { counters.forEach(countUp); }, delay + 120);
      setTimeout(function () {
        el.classList.remove("m-go", "m-self", "m-kids", "m-words");
        el.style.removeProperty("--md");
      }, delay + 1600);
    });
  }, { threshold: 0.01, rootMargin: "0px 0px -3% 0px" });

  function watch(selector, kind) {
    document.querySelectorAll(selector).forEach(function (el) {
      el.classList.add(kind, "m-out");
      io.observe(el);
    });
  }

  /* Заголовок по слову; якщо в ньому є розмітка, підіймається цілим */
  document.querySelectorAll(".band:not(.hero):not(.page) h2:not(.side__title)").forEach(function (h) {
    h.classList.add(splitWords(h) ? "m-words" : "m-self", "m-out");
    io.observe(h);
  });
  /* Блок підіймається цілим */
  watch(".lede, .note, .sheet, .dl, .price, .about__text, .ticker, .final__in", "m-self");
  /* Лінія малюється, вміст рядка підіймається */
  watch(".duo > div, .impl > div, .faq details, .steps li, .xp > div, .tbl:not(.tbl--report) tbody tr", "m-kids");

  /* Плашки розмірів у прикладі звіту вискакують, коли рядок входить у кадр */
  document.querySelectorAll(".tbl--report tbody tr").forEach(function (tr) {
    tr.querySelectorAll(".sz").forEach(function (sz, i) { sz.style.setProperty("--ci", i); });
    tr.classList.add("chips-out");
    io.observe(tr);
  });
})();
