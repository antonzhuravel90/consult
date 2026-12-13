(function () {
  "use strict";

  var NB = " ";

  var nf = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 });
  function fmt(n) {
    return nf.format(Math.round(n)).replace(/[\s ]/g, NB);
  }

  /* S склад, P план, d частка (%), L = S*(1-d) ходовий товар, r = P/L */
  function compute(S, P, d) {
    var L = Math.round(S * (1 - d / 100));
    var r = L > 0 ? P / L : Infinity;
    var out = { S: S, P: P, d: d, L: L, r: r };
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

    /* Куля на першому екрані реагує на результат */
    try {
      document.dispatchEvent(new CustomEvent("calc", { detail: { short: res.short, first: !!first } }));
    } catch (e) { /* старий браузер без CustomEvent */ }

    var announce = res.num + ". " + res.text;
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

  update(true);
})();
