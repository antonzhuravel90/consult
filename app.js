(function () {
  "use strict";

  var NB = " ";

  var nf = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 });
  function fmt(n) {
    return nf.format(Math.round(n)).replace(/[\s ]/g, NB);
  }

  /* 1 місяць, 2 місяці, 5 місяців, 1,5 місяця */
  function monthWord(m) {
    if (m % 1) return "місяця";
    var a = m % 10, b = m % 100;
    if (a === 1 && b !== 11) return "місяць";
    if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return "місяці";
    return "місяців";
  }
  function dec(n) { return String(n).replace(".", ","); }

  var MAX_MONTHS = 24;

  /* S склад, P план, d частка (%), L = S*(1-d) ходовий товар, D = S-L неходовий.
     Висновок починається з грошей: скільки лежить у неходовому товарі
     або скільки товару бракує до плану. */
  function compute(S, P, d) {
    var L = Math.round(S * (1 - d / 100));
    var D = S - L;
    var out = { S: S, P: P, d: d, L: L, D: D, short: P > L, unit: "грн" };
    if (!out.short) {
      var months = L / P;
      var over = months > MAX_MONTHS;
      /* До 10 місяців — з десятою часткою, далі цілі; округлюємо вниз, щоб не обіцяти зайвого */
      var m = over ? MAX_MONTHS : months < 10 ? Math.floor(months * 10 + 1e-9) / 10 : Math.floor(months);
      out.months = m;
      out.val = D;
      out.label = "У неходовому товарі лежить";
      out.num = fmt(D) + NB + "грн";
      var pct = P / L * 100;
      out.text = "Ходового товару лишається на " + fmt(L) + NB + "грн, за вашого плану його вистачить " +
        (over ? "більш ніж " : "") + "на " + dec(m) + NB + monthWord(m) + ". Щоб виконати план, за місяць треба продати " +
        (pct < 1 ? "менш ніж 1" : fmt(pct)) + NB + "% від нього.";
    } else {
      out.val = P - L;
      out.label = "До плану бракує товару на";
      out.num = fmt(out.val) + NB + "грн";
      out.text = "Із " + fmt(S) + NB + "грн на складі ходового товару " + fmt(L) + NB + "грн, ще " +
        fmt(D) + NB + "грн лежить у товарі, що майже не продається. " +
        "Навіть якщо розпродати весь ходовий товар, план не виконати: " +
        "потрібна дозакупівля, передзамовлення або інший план.";
    }
    return out;
  }

  if (typeof document === "undefined") {
    if (typeof module !== "undefined") module.exports = { compute: compute, fmt: fmt };
    return;
  }

  var elStock = document.getElementById("c-stock");
  if (!elStock) return;
  var elPlan = document.getElementById("c-plan");
  var elSlow = document.getElementById("c-slow");
  var outStock = document.getElementById("o-stock");
  var outPlan = document.getElementById("o-plan");
  var outSlow = document.getElementById("o-slow");
  var labelEl = document.getElementById("res-label");
  var numEl = document.getElementById("res-num");
  var unitEl = document.getElementById("res-unit");
  var textEl = document.getElementById("res-text");
  var liveEl = document.getElementById("res-live");
  var addLink = document.getElementById("calc-add");

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Число у висновку плавно дораховується до нового значення */
  var shown = { val: 0, unit: "", short: false };
  var tween = null;
  function drawNum(val, res) {
    numEl.textContent = fmt(val);
  }
  function setNum(res, instant) {
    labelEl.textContent = res.label;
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

    var announce = res.label + " " + res.num + ". " + res.text;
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

  /* Найдовший можливий висновок: невидимо тримає висоту картки (див. .res__max у style.css) */
  document.getElementById("res-max").textContent = compute(19900000, 10000000, 90).text;

  update(true);
})();
