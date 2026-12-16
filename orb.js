/* Куля агентів на першому екрані: напрями аудиту й системи бізнесу обмінюються сигналами. */
(function () {
  "use strict";

  var canvas = document.getElementById("orb");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var stage = canvas.parentNode;
  var mm = window.matchMedia ? window.matchMedia.bind(window) : function () { return { matches: false }; };
  var reduce = mm("(prefers-reduced-motion: reduce)").matches;

  /* Агенти двох видів: dir — що перевіряю, sys — системи бізнесу */
  var AGENTS = [
    { n: "Продажі", k: "dir" }, { n: "CRM", k: "sys" }, { n: "Склад", k: "dir" },
    { n: "Сайт", k: "sys" }, { n: "Реклама", k: "dir" }, { n: "Облік", k: "sys" },
    { n: "Клієнти", k: "dir" }, { n: "Доставка", k: "sys" }, { n: "Органіка", k: "dir" },
    { n: "Телефонія", k: "sys" }, { n: "Telegram", k: "sys" }
  ];
  var SKY = [169, 214, 245];
  var ROSE = [255, 157, 184];
  var TAU = Math.PI * 2;

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rand = mulberry32(2027);

  /* Рівномірні точки на сфері */
  function fib(n, off) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var y = 1 - (i + 0.5) * 2 / n;
      var r = Math.sqrt(1 - y * y);
      var a = i * 2.399963 + off;
      pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
    return pts;
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  var dots = fib(110, 0);
  var links = [];
  dots.forEach(function (p, i) {
    var near = [];
    dots.forEach(function (q, j) { if (i !== j) near.push([dot(p, q), j]); });
    near.sort(function (a, b) { return b[0] - a[0]; });
    for (var k = 0; k < 3; k++) if (near[k][1] > i) links.push([i, near[k][1]]);
  });
  var seats = fib(AGENTS.length, 1.1);
  AGENTS.forEach(function (a, i) { a.p = seats[i]; a.bump = 0; a.lab = 1; a.tw = 0; a.twKey = ""; });

  /* Сигнали між агентами й кільця на місці влучання */
  var msgs = [];
  var pings = [];
  function spawn(from) {
    if (msgs.length >= 9) return;
    var a = from != null ? from : (rand() * AGENTS.length) | 0;
    var b = a;
    for (var tries = 0; tries < 8 && (b === a || (tries < 4 && AGENTS[b].k === AGENTS[a].k)); tries++) {
      b = (rand() * AGENTS.length) | 0;
    }
    if (b === a) return;
    msgs.push({ a: a, b: b, t: 0, dur: 1300 + rand() * 900 });
  }

  /* Точка дуги між двома агентами: по поверхні й трохи над нею */
  function arc(pa, pb, s) {
    var c = Math.max(-1, Math.min(1, dot(pa, pb)));
    var om = Math.acos(c);
    var so = Math.sin(om);
    var ka = so < 1e-4 ? 1 - s : Math.sin((1 - s) * om) / so;
    var kb = so < 1e-4 ? s : Math.sin(s * om) / so;
    var lift = 1 + (0.08 + 0.14 * om / Math.PI) * Math.sin(Math.PI * s);
    return [(pa[0] * ka + pb[0] * kb) * lift, (pa[1] * ka + pb[1] * kb) * lift, (pa[2] * ka + pb[2] * kb) * lift];
  }

  var W = 0, H = 0, R = 0, cx = 0, cy = 0, fontEpoch = 0;
  var yaw = 0.6, pitch = 0.34, yawOff = 0, pitchOff = 0, tYaw = 0, tPitch = 0, drag = 0;
  var tint = 0, tintTo = 0;
  var cosY, sinY, cosP, sinP;

  function setRot() {
    var y = yaw + yawOff + drag, p = pitch + pitchOff;
    cosY = Math.cos(y); sinY = Math.sin(y); cosP = Math.cos(p); sinP = Math.sin(p);
  }
  /* Поворот і перспектива: [x, y, глибина -1..1, масштаб] */
  function proj(p, scale) {
    var x = p[0] * cosY + p[2] * sinY;
    var z = -p[0] * sinY + p[2] * cosY;
    var y = p[1] * cosP - z * sinP;
    z = p[1] * sinP + z * cosP;
    var k = 3.4 / (3.4 - z);
    return [cx + x * R * scale * k, cy - y * R * scale * k, z, k];
  }
  function rgba(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a.toFixed(3) + ")"; }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  function resize() {
    var r = stage.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = Math.min(W * 0.36, H * 0.43);
    cx = W / 2; cy = H / 2;
  }

  function draw(appear, snap) {
    var acc = [0, 1, 2].map(function (i) { return Math.round(SKY[i] + (ROSE[i] - SKY[i]) * tint); });
    var grow = 0.86 + 0.14 * (1 - Math.pow(1 - appear, 3));
    var i, a, b, al;
    setRot();
    ctx.clearRect(0, 0, W, H);

    /* м'яке світіння кулі */
    var g = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.25);
    g.addColorStop(0, rgba(acc, 0.10 * appear));
    g.addColorStop(0.7, rgba(acc, 0.035 * appear));
    g.addColorStop(1, rgba(acc, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, TAU); ctx.fill();

    /* сітка кулі */
    var P = dots.map(function (p) { return proj(p, grow); });
    ctx.lineWidth = 1;
    for (i = 0; i < links.length; i++) {
      a = P[links[i][0]]; b = P[links[i][1]];
      al = (0.06 + 0.17 * clamp01((a[2] + b[2]) / 2 * 0.5 + 0.5)) * appear;
      ctx.strokeStyle = "rgba(247,238,241," + al.toFixed(3) + ")";
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    for (i = 0; i < P.length; i++) {
      a = P[i];
      var show = clamp01((appear * 1.7 - i / P.length) * 4);
      if (!show) continue;
      al = (0.16 + 0.5 * (a[2] * 0.5 + 0.5)) * show;
      ctx.fillStyle = "rgba(247,238,241," + al.toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(a[0], a[1], (0.9 + 0.7 * (a[2] * 0.5 + 0.5)) * a[3], 0, TAU); ctx.fill();
    }

    /* сигнали: слід і яскрава голова */
    ctx.lineCap = "round";
    for (i = 0; i < msgs.length; i++) {
      var m = msgs[i];
      var pa = AGENTS[m.a].p, pb = AGENTS[m.b].p;
      var life = Math.sin(Math.PI * clamp01(m.t));
      var prev = proj(arc(pa, pb, 0), grow);
      for (var s = 1; s <= 28; s++) {
        var u = s / 28;
        var cur = proj(arc(pa, pb, u), grow);
        var depth = 0.35 + 0.65 * clamp01(cur[2] * 0.5 + 0.5);
        var trail = u <= m.t ? clamp01(1 - (m.t - u) / 0.38) : 0;
        al = (0.16 * life + 0.8 * trail) * depth;
        if (al > 0.01) {
          ctx.strokeStyle = rgba(acc, al);
          ctx.lineWidth = 1 + 2.2 * trail;
          ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(cur[0], cur[1]); ctx.stroke();
        }
        prev = cur;
      }
      var head = proj(arc(pa, pb, clamp01(m.t)), grow);
      ctx.save();
      ctx.shadowColor = rgba(acc, 0.9); ctx.shadowBlur = 14;
      ctx.fillStyle = "rgba(255,255,255," + (0.5 + 0.5 * clamp01(head[2] * 0.5 + 0.5)).toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(head[0], head[1], 3.4 * head[3], 0, TAU); ctx.fill();
      ctx.restore();
    }

    /* агенти: дальні спершу, ближні зверху */
    var fs = Math.max(11.5, Math.min(15, R * 0.078));
    var order = AGENTS.map(function (ag, idx) {
      var q = proj(ag.p, grow);
      var front = clamp01(q[2] * 0.5 + 0.5);
      var vis = clamp01((appear * 1.6 - 0.25 - idx / AGENTS.length * 0.5) * 3);
      var size = (ag.k === "dir" ? 9 : 7.5) * Math.max(0.72, Math.min(1, R / 200)) * q[3] * (0.7 + 0.3 * front) * (1 + ag.bump * 0.55) * (0.6 + 0.4 * vis);
      return { q: q, ag: ag, idx: idx, front: front, vis: vis, size: size, al: (0.4 + 0.6 * front) * vis, la: clamp01((q[2] + 0.25) / 0.45) * vis };
    });
    order.sort(function (x, y) { return x.q[2] - y.q[2]; });

    /* Підписи не накладаються: ближчий агент лишає підпис, дальший ховає свій, якщо їм тісно */
    var taken = [];
    for (i = order.length - 1; i >= 0; i--) {
      var o = order[i];
      if (!o.vis) continue;
      var font = (o.ag.k === "dir" ? "600 " : "500 ") + fs + "px Onest, system-ui, sans-serif";
      var key = font + fontEpoch;
      if (o.ag.twKey !== key) { ctx.font = font; o.ag.tw = ctx.measureText(o.ag.n).width; o.ag.twKey = key; }
      o.font = font;
      o.right = o.q[0] + o.size + 8 + o.ag.tw < W - 2;
      var x0 = o.right ? o.q[0] + o.size + 8 : o.q[0] - o.size - 8 - o.ag.tw;
      var box = [x0 - 5, o.q[1] + 1 - fs * 0.7, x0 + o.ag.tw + 5, o.q[1] + 1 + fs * 0.7];
      var free = o.la > 0.02;
      for (var t = 0; free && t < taken.length; t++) {
        var k = taken[t];
        if (box[0] < k[2] && box[2] > k[0] && box[1] < k[3] && box[3] > k[1]) free = false;
      }
      if (free) taken.push(box);
      /* сам значок ближчого агента теж займає місце */
      taken.push([o.q[0] - o.size - 2, o.q[1] - o.size - 2, o.q[0] + o.size + 2, o.q[1] + o.size + 2]);
      o.ag.lab = snap ? (free ? 1 : 0) : o.ag.lab + ((free ? 1 : 0) - o.ag.lab) * 0.14;
    }

    for (i = 0; i < order.length; i++) {
      var q = order[i].q, ag = order[i].ag, size = order[i].size;
      if (!order[i].vis) continue;
      al = order[i].al;

      for (var pi = 0; pi < pings.length; pi++) {
        if (pings[pi].i !== order[i].idx) continue;
        ctx.strokeStyle = rgba(acc, 0.6 * (1 - pings[pi].t) * al);
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(q[0], q[1], size + 4 + 24 * pings[pi].t, 0, TAU); ctx.stroke();
      }

      ctx.save();
      if (ag.k === "dir") {
        ctx.shadowColor = rgba(acc, 0.85 * al); ctx.shadowBlur = 18;
        ctx.fillStyle = rgba([Math.round(acc[0] + (255 - acc[0]) * 0.45), Math.round(acc[1] + (255 - acc[1]) * 0.45), Math.round(acc[2] + (255 - acc[2]) * 0.45)], al);
        ctx.beginPath(); ctx.arc(q[0], q[1], size, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = "rgba(18,8,12," + (0.92 * order[i].vis).toFixed(3) + ")";
        ctx.strokeStyle = "rgba(247,238,241," + al.toFixed(3) + ")";
        ctx.lineWidth = 1.5;
        var rr = size * 0.45;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(q[0] - size, q[1] - size, size * 2, size * 2, rr);
        else ctx.rect(q[0] - size, q[1] - size, size * 2, size * 2);
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();

      /* підпис лише в ближній півкулі */
      var la = order[i].la * ag.lab;
      if (la > 0.02) {
        ctx.font = order[i].font;
        ctx.textBaseline = "middle";
        ctx.textAlign = order[i].right ? "left" : "right";
        ctx.fillStyle = ag.k === "dir" ? "rgba(247,238,241," + la.toFixed(3) + ")" : "rgba(214,198,205," + la.toFixed(3) + ")";
        ctx.fillText(ag.n, order[i].right ? q[0] + size + 8 : q[0] - size - 8, q[1] + 1);
      }
    }
  }

  resize();

  /* Спокійний стан: один кадр із кількома сигналами в дорозі */
  function still() {
    msgs = [{ a: 0, b: 1, t: 0.62, dur: 1 }, { a: 2, b: 5, t: 0.45, dur: 1 }, { a: 4, b: 3, t: 0.7, dur: 1 }];
    draw(1, true);
    msgs = [];
  }
  still();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fontEpoch += 1; if (reduce || !running) still(); });

  var running = false;
  if ("ResizeObserver" in window) {
    new ResizeObserver(function () { resize(); if (reduce || !running) still(); }).observe(stage);
  } else {
    window.addEventListener("resize", function () { resize(); if (reduce || !running) still(); });
  }

  /* Калькулятор: дефіцит фарбує кулю в рожевий, кожна зміна повзунка запускає сигнали */
  var lastKick = 0;
  document.addEventListener("calc", function (e) {
    tintTo = e.detail && e.detail.short ? 1 : 0;
    if (reduce) { tint = tintTo; still(); return; }
    var now = performance.now();
    if (e.detail && !e.detail.first && now - lastKick > 260) { lastKick = now; spawn(2); spawn(0); }
  });

  if (reduce) return;

  var hero = stage.closest(".hero") || stage;
  hero.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    tYaw = (e.clientX / window.innerWidth - 0.5) * 0.7;
    tPitch = (e.clientY / window.innerHeight - 0.5) * 0.4;
  });
  hero.addEventListener("pointerleave", function () { tYaw = 0; tPitch = 0; });
  /* На дотик: проведіть по кулі, щоб повернути її */
  var lastX = null;
  stage.addEventListener("pointerdown", function (e) { if (e.pointerType === "touch") lastX = e.clientX; });
  stage.addEventListener("pointermove", function (e) {
    if (e.pointerType !== "touch" || lastX == null) return;
    drag += (e.clientX - lastX) / Math.max(120, R) * 0.9;
    lastX = e.clientX;
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (t) {
    stage.addEventListener(t, function () { lastX = null; });
  });

  var visible = true, raf = null, t0 = null, last = null, nextSpawn = 900;
  function frame(now) {
    raf = null;
    if (!visible || document.hidden) { running = false; last = null; return; }
    running = true;
    if (t0 == null) t0 = now;
    var dt = last == null ? 16 : Math.min(50, now - last);
    last = now;
    var age = now - t0;

    yaw += dt * 0.00016;
    yawOff += (tYaw - yawOff) * 0.05;
    pitchOff += (tPitch - pitchOff) * 0.05;
    tint += (tintTo - tint) * 0.06;

    nextSpawn -= dt;
    if (nextSpawn <= 0 && age > 900) { if (msgs.length < 6) spawn(); nextSpawn = 380 + rand() * 420; }
    for (var i = msgs.length - 1; i >= 0; i--) {
      var m = msgs[i];
      m.t += dt / m.dur;
      if (m.t >= 1) {
        msgs.splice(i, 1);
        AGENTS[m.b].bump = 1;
        pings.push({ i: m.b, t: 0 });
        if (rand() < 0.55) spawn(m.b);
      }
    }
    for (i = pings.length - 1; i >= 0; i--) {
      pings[i].t += dt / 650;
      if (pings[i].t >= 1) pings.splice(i, 1);
    }
    AGENTS.forEach(function (ag) { ag.bump *= Math.pow(0.9, dt / 16); });

    draw(clamp01(age / 1500));
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf) raf = requestAnimationFrame(frame); }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (en) {
      visible = en[0].isIntersecting;
      if (visible) start();
    }).observe(stage);
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && visible) start(); });
  start();
})();
