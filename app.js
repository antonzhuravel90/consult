(function () {
  "use strict";

  var NB = " ";
  var ROWS = ["XS", "S", "M", "L", "XL"];
  var COLS = 20;

  var nf = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 });
  function fmt(n) {
    return nf.format(Math.round(n)).replace(/[\s ]/g, NB);
  }

  /* S склад, P план, d частка (%), L = S*(1-d) ходовий товар, r = P/L */
  function compute(S, P, d) {
    var slow = Math.round(d);
    var L = Math.round(S * (1 - d / 100));
    var r = L > 0 ? P / L : Infinity;
    var sell = Math.min(100 - slow, Math.round(P / S * 100));
    var rest = 100 - slow - sell;
    var out = { S: S, P: P, d: d, L: L, r: r, slow: slow, sell: sell, rest: rest };
    if (r <= 1) {
      out.short = false;
      out.val = Math.round(r * 100);
      out.unit = "%";
      out.num = out.val + NB + "%";
      var months = (L / P).toFixed(1).replace(".", ",");
      out.text = "Стільки ходового товару треба продати за місяць, щоб виконати план. Його на складі на " +
        fmt(L) + NB + "грн, тобто на " + months + NB + "міс. таких продажів.";
    } else {
      out.short = true;
      out.val = P - L;
      out.unit = "грн";
      out.num = "−" + fmt(P - L) + NB + "грн";
      out.text = "Стільки товару бракує до плану, навіть якщо розпродати весь ходовий склад. " +
        "Потрібна дозакупівля, передзамовлення або інший план.";
    }
    return out;
  }

  /* Детермінований порядок клітинок */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildOrders() {
    var rnd = mulberry32(20260611);
    var colW = [];
    var c, r, i;
    for (c = 0; c < COLS; c++) colW.push(rnd());
    var rowSlow = [0.7, 0.25, 0, 0.25, 0.7];
    var rowSell = [0, 0.45, 0.7, 0.45, 0];
    var slowScore = [];
    var sellScore = [];
    for (i = 0; i < ROWS.length * COLS; i++) {
      r = Math.floor(i / COLS);
      c = i % COLS;
      slowScore.push(rowSlow[r] + colW[c] * 1.2 + rnd() * 0.4);
      sellScore.push(rowSell[r] + rnd() * 0.8);
    }
    function order(scores) {
      var idx = [];
      for (var k = 0; k < scores.length; k++) idx.push(k);
      idx.sort(function (a, b) { return scores[b] - scores[a] || a - b; });
      return idx;
    }
    return { slow: order(slowScore), sell: order(sellScore) };
  }

  if (typeof document === "undefined") {
    if (typeof module !== "undefined") module.exports = { compute: compute, fmt: fmt, buildOrders: buildOrders };
    return;
  }

  var elStock = document.getElementById("c-stock");
  if (!elStock) return;
  var elPlan = document.getElementById("c-plan");
  var elSlow = document.getElementById("c-slow");
  var outStock = document.getElementById("o-stock");
  var outPlan = document.getElementById("o-plan");
  var outSlow = document.getElementById("o-slow");
  var boardEl = document.getElementById("board");
  var labsEl = document.getElementById("rowlabs");
  var stageEl = document.getElementById("stage");
  var sceneEl = document.getElementById("scene");
  var numEl = document.getElementById("res-num");
  var unitEl = document.getElementById("res-unit");
  var textEl = document.getElementById("res-text");
  var liveEl = document.getElementById("res-live");
  var addLink = document.getElementById("calc-add");

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var orders = buildOrders();
  var cells = [];
  var states = [];

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  /* Стовпчики складу: 5 розмірів × 20 моделей, у кожного три видимі грані */
  function buildBoard() {
    var rnd = mulberry32(77);
    for (var r = 0; r < ROWS.length; r++) {
      labsEl.appendChild(el("span", "", ROWS[r]));
      for (var c = 0; c < COLS; c++) {
        var p = el("span", "pl");
        p.style.setProperty("--k", (0.78 + rnd() * 0.5).toFixed(2));
        p.style.setProperty("--d", (c * 34 + r * 22) + "ms");
        p.appendChild(el("i", "t"));
        p.appendChild(el("i", "f"));
        p.appendChild(el("i", "s"));
        cells[r * COLS + c] = p;
        boardEl.appendChild(p);
      }
    }
  }

  function paintBoard(res) {
    var st = [];
    var i;
    for (i = 0; i < cells.length; i++) st.push("rest");
    for (i = 0; i < res.slow; i++) st[orders.slow[i]] = "slow";
    var n = 0;
    for (i = 0; i < orders.sell.length && n < res.sell; i++) {
      var idx = orders.sell[i];
      if (st[idx] === "slow") continue;
      st[idx] = "sell";
      n++;
    }
    for (i = 0; i < cells.length; i++) {
      if (states[i] !== st[i]) {
        states[i] = st[i];
        cells[i].className = "pl pl--" + st[i];
      }
    }
  }

  /* Число у висновку плавно дораховується до нового значення */
  var shown = { val: 0, unit: "", short: false };
  var tween = null;
  function drawNum(val, res) {
    numEl.textContent = res.short ? "−" + fmt(val) : String(Math.round(val));
  }
  function setNum(res, instant) {
    unitEl.textContent = res.unit;
    numEl.parentNode.classList.toggle("is-short", res.short);
    if (tween) cancelAnimationFrame(tween);
    if (instant || reduce || shown.short !== res.short) {
      shown = { val: res.val, unit: res.unit, short: res.short };
      drawNum(res.val, res);
      return;
    }
    var from = shown.val;
    var to = res.val;
    var t0 = performance.now();
    (function step(now) {
      var k = Math.min(1, (now - t0) / 380);
      var e = 1 - Math.pow(1 - k, 3);
      shown.val = from + (to - from) * e;
      drawNum(shown.val, res);
      if (k < 1) tween = requestAnimationFrame(step);
      else { shown.val = to; tween = null; }
    })(t0);
  }

  var liveTimer = null;

  function read() {
    return {
      S: Number(elStock.value),
      P: Number(elPlan.value),
      d: Number(elSlow.value)
    };
  }

  function fill(inp) {
    var min = Number(inp.min), max = Number(inp.max);
    inp.style.setProperty("--p", ((Number(inp.value) - min) / (max - min) * 100).toFixed(2) + "%");
  }

  function update(first) {
    var v = read();
    var res = compute(v.S, v.P, v.d);

    outStock.textContent = fmt(v.S) + NB + "грн";
    outPlan.textContent = fmt(v.P) + NB + "грн";
    outSlow.textContent = v.d + NB + "%";
    elStock.setAttribute("aria-valuetext", fmt(v.S) + " гривень");
    elPlan.setAttribute("aria-valuetext", fmt(v.P) + " гривень на місяць");
    elSlow.setAttribute("aria-valuetext", v.d + " відсотків");
    fill(elStock); fill(elPlan); fill(elSlow);

    setNum(res, first);
    textEl.textContent = res.text;
    paintBoard(res);

    var announce = res.num + ". " + res.text +
      " Клітинок складу: треба продати " + res.sell + ", лишиться " + res.rest +
      ", майже не продається " + res.slow + " зі ста.";
    clearTimeout(liveTimer);
    if (first) {
      liveEl.textContent = announce;
    } else {
      liveTimer = setTimeout(function () { liveEl.textContent = announce; }, 300);
    }
  }

  [elStock, elPlan, elSlow].forEach(function (inp) {
    inp.addEventListener("input", function () { update(false); });
  });

  function saveCalc() {
    var v = read();
    try {
      sessionStorage.setItem("calc", JSON.stringify({ stock: v.S, plan: v.P, slow: v.d }));
    } catch (e) { /* сховище недоступне */ }
  }
  addLink.addEventListener("click", saveCalc);
  addLink.addEventListener("auxclick", saveCalc);

  buildBoard();

  if (reduce) {
    update(true);
  } else {
    /* Спершу стовпчики лежать на підлозі, потім хвилею виростають */
    var v0 = read();
    var r0 = compute(v0.S, v0.P, v0.d);
    outStock.textContent = fmt(v0.S) + NB + "грн";
    setNum(r0, true);
    textEl.textContent = r0.text;
    fill(elStock); fill(elPlan); fill(elSlow);
    /* Таймер, а не кадр анімації: у фоновій вкладці кадри не йдуть, а склад має намалюватися */
    setTimeout(function () {
      update(true);
      setTimeout(function () {
        for (var i = 0; i < cells.length; i++) {
          cells[i].style.setProperty("--d", ((i % COLS) * 6) + "ms");
        }
      }, 1900);
    }, 80);
  }

  /* Сцена повертається за курсором і трохи погойдується сама */
  if (!reduce && sceneEl && stageEl) {
    var base = { rx: 58, rz: 38 };
    var target = { rx: base.rx, rz: base.rz };
    var cur = { rx: 66, rz: 24 };
    var visible = true;
    var raf = null;
    var hero = stageEl.closest(".hero") || stageEl;

    hero.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var nx = e.clientX / window.innerWidth - 0.5;
      var ny = e.clientY / window.innerHeight - 0.5;
      target.rz = base.rz + nx * 18;
      target.rx = base.rx - ny * 9;
    });
    hero.addEventListener("pointerleave", function () {
      target.rx = base.rx; target.rz = base.rz;
    });
    /* На дотик: проведіть по сцені, щоб повернути її */
    stageEl.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "touch") return;
      var r = stageEl.getBoundingClientRect();
      target.rz = base.rz + ((e.clientX - r.left) / r.width - 0.5) * 34;
    });

    function frame(now) {
      raf = null;
      if (!visible) return;
      var idle = Math.sin(now / 2600) * 2.4;
      var sc = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.9)));
      cur.rx += (target.rx + sc * 6 - cur.rx) * 0.06;
      cur.rz += (target.rz + idle + sc * 8 - cur.rz) * 0.06;
      sceneEl.style.setProperty("--rx", cur.rx.toFixed(2) + "deg");
      sceneEl.style.setProperty("--rz", cur.rz.toFixed(2) + "deg");
      raf = requestAnimationFrame(frame);
    }
    function start() { if (!raf) raf = requestAnimationFrame(frame); }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) {
        visible = en[0].isIntersecting;
        if (visible) start();
      }).observe(stageEl);
    }
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && visible) start();
    });
    start();

    /* Раз на кілька секунд по складу проходить хвиля: стовпчики на мить підростають */
    var wave = function () {
      if (!visible || document.hidden) return;
      cells.forEach(function (p, i) {
        var delay = ((i % COLS) + Math.floor(i / COLS) * 1.5) * 38;
        setTimeout(function () {
          p.classList.add("is-bump");
          setTimeout(function () { p.classList.remove("is-bump"); }, 300);
        }, delay);
      });
    };
    setTimeout(function () { wave(); setInterval(wave, 9000); }, 4800);
  }
})();
