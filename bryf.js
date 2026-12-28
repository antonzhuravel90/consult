(function () {
  "use strict";

  var NB = " ";
  var nf = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 });
  function fmt(n) { return nf.format(Math.round(n)).replace(/[\s ]/g, NB); }

  var nick = String((window.SITE && window.SITE.telegram) || "").replace(/^@/, "").trim();

  /* Адреса обробника заявок. Поки порожня, форма працює як раніше: через Telegram. */
  var leadUrl = String((window.SITE && window.SITE.leadUrl) || "").trim();

  var form = document.getElementById("form");
  var brand = document.getElementById("f-brand");
  var name = document.getElementById("f-name");
  var orders = document.getElementById("f-orders");
  var task = document.getElementById("f-task");
  var calcBox = document.getElementById("calc-box");
  var calcChk = document.getElementById("f-calc");
  var calcLine = document.getElementById("calc-line");
  var contact = document.getElementById("f-contact");
  var trap = document.getElementById("f-site2");
  var btnSend = document.getElementById("btn-send");
  var preview = document.getElementById("preview");
  var btnTg = document.getElementById("btn-tg");
  var btnCopy = document.getElementById("btn-copy");
  var tgNote = document.getElementById("tg-note");
  var statusEl = document.getElementById("status");

  var calcText = "";

  function readCalc() {
    try {
      var raw = sessionStorage.getItem("calc");
      if (!raw) return "";
      var c = JSON.parse(raw);
      var stock = Number(c.stock), plan = Number(c.plan), slow = Number(c.slow);
      if (!isFinite(stock) || !isFinite(plan) || !isFinite(slow)) return "";
      return "склад " + fmt(stock) + NB + "грн, план " + fmt(plan) + NB + "грн на місяць, майже не продається " +
        slow + NB + "%";
    } catch (e) {
      return "";
    }
  }

  calcText = readCalc();
  if (calcText) {
    calcBox.hidden = false;
    calcLine.textContent = calcText;
  }

  function build() {
    var lines = ["Добрий день! Хочу обговорити задачу."];
    function add(label, value) {
      value = String(value || "").trim();
      if (value) lines.push(label + ": " + value);
    }
    add("Бренд", brand.value);
    add("Мене звати", name.value);
    if (leadUrl) add("Контакт", contact.value);
    var systems = [];
    var boxes = form.querySelectorAll('input[name="system"]:checked');
    for (var i = 0; i < boxes.length; i++) systems.push(boxes[i].value);
    add("Облік", systems.join(", "));
    add("Замовлень на місяць", ordersOk() ? orders.value : "");
    add("Задача", task.value);
    var interest = form.querySelector('input[name="interest"]:checked');
    add("Цікавить", interest ? interest.value : "");
    if (calcText && calcChk.checked) add("Мій розрахунок", calcText);
    return lines.join("\n");
  }

  /* Кнопка Telegram — звичайне посилання: воно відкривається і у вбудованих браузерах
     Instagram чи Telegram, де window.open часто блокується. Адресу оновлюємо разом із текстом. */
  function tgUrl(msg) {
    return "https://t.me/" + encodeURIComponent(nick) + "?text=" + encodeURIComponent(msg);
  }

  function renderPreview() {
    var msg = build();
    preview.textContent = msg;
    if (nick) btnTg.href = tgUrl(msg);
  }

  /* Кількість замовлень необов'язкова, але якщо вона є, то ціла й не від'ємна: поле типу number пропускає «-5» і «1e5» */
  function ordersOk() {
    return !(orders.validity && orders.validity.badInput) && /^\d*$/.test(orders.value.trim());
  }

  /* Валідація */
  var rules = [
    { input: brand, err: document.getElementById("f-brand-err"), msg: "Впишіть назву бренду або адресу сайту" },
    { input: orders, err: document.getElementById("f-orders-err"), msg: "Впишіть ціле число, наприклад 300", ok: ordersOk },
    { input: task, err: document.getElementById("f-task-err"), msg: "Опишіть задачу хоча б одним реченням" }
  ];

  if (leadUrl) {
    rules.splice(1, 0, { input: contact, err: document.getElementById("f-contact-err"), msg: "Впишіть телефон, email або нік у Telegram" });
  }

  function isBad(rule) { return rule.ok ? !rule.ok() : !rule.input.value.trim(); }

  function setError(rule, on) {
    if (on) {
      rule.err.textContent = rule.msg;
      rule.err.hidden = false;
      rule.input.setAttribute("aria-invalid", "true");
      var ids = (rule.input.getAttribute("data-desc") || "").split(" ").filter(Boolean);
      if (ids.indexOf(rule.err.id) < 0) ids.push(rule.err.id);
      rule.input.setAttribute("aria-describedby", ids.join(" "));
    } else {
      rule.err.textContent = "";
      rule.err.hidden = true;
      rule.input.removeAttribute("aria-invalid");
      var base = rule.input.getAttribute("data-desc");
      if (base) rule.input.setAttribute("aria-describedby", base);
      else rule.input.removeAttribute("aria-describedby");
    }
  }

  rules.forEach(function (rule) {
    rule.input.setAttribute("data-desc", rule.input.getAttribute("aria-describedby") || "");
    rule.input.addEventListener("input", function () {
      if (!isBad(rule)) setError(rule, false);
    });
  });

  function validate() {
    var first = null;
    rules.forEach(function (rule) {
      var bad = isBad(rule);
      setError(rule, bad);
      if (bad && !first) first = rule.input;
    });
    if (first) {
      first.focus();
      say(first === orders ? "Виправте кількість замовлень і спробуйте ще раз." : "Заповніть поля із зірочкою, і кнопка спрацює.");
      return false;
    }
    return true;
  }

  /* Копіювання */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        return navigator.clipboard.writeText(text);
      } catch (e) {
        return Promise.reject(e);
      }
    }
    return Promise.reject(new Error("clipboard unavailable"));
  }

  function selectPreview() {
    var sel = window.getSelection();
    if (!sel) return;
    var range = document.createRange();
    range.selectNodeContents(preview);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function say(text) { statusEl.textContent = text; }

  /* Запасний шлях для браузерів, де буфер закритий: виділити текст і скопіювати старою командою */
  function legacyCopy() {
    selectPreview();
    try {
      return document.execCommand("copy");
    } catch (e) {
      return false;
    }
  }

  function failCopy(okText) {
    if (legacyCopy()) {
      say(okText);
      return true;
    }
    say("Не вдалося скопіювати автоматично. Текст виділено, скопіюйте його вручну.");
    return false;
  }

  /* «Скопійовано» на самій кнопці: лише після справжнього копіювання, на дві секунди.
     Номер спроби відсікає запізнілі відповіді від попередніх натискань */
  var copyNo = 0;
  var copyTimer = null;
  function resetCopy() {
    copyNo++;
    clearTimeout(copyTimer);
    btnCopy.classList.remove("is-ok");
    say("");
  }
  function showCopied() {
    btnCopy.classList.add("is-ok");
    copyTimer = setTimeout(function () { btnCopy.classList.remove("is-ok"); }, 2000);
  }

  function onCopy() {
    if (!validate()) return;
    renderPreview();
    resetCopy();
    var ok = "Текст скопійовано.";
    var n = copyNo;
    copyText(build()).then(function () { if (n === copyNo) { say(ok); showCopied(); } }, function () {
      if (n === copyNo && failCopy(ok)) showCopied();
    });
  }

  function onTelegram(e) {
    if (!validate()) {
      if (e) e.preventDefault();
      return;
    }
    renderPreview();
    var ok = "Текст скопійовано. Якщо в чаті він не з'явився сам, вставте його й надішліть.";
    copyText(build()).then(function () { say(ok); }, function () { failCopy(ok); });
    /* далі браузер сам переходить за посиланням */
  }

  /* Власне надсилання: «надіслано» пишемо лише після підтвердження від обробника */
  var sending = false;
  var sentMsg = "";
  function onSend() {
    if (sending || !validate()) return;
    var msg = build();
    if (msg === sentMsg) { say("Цю заявку вже надіслано. Відповім протягом робочого дня."); return; }
    renderPreview();
    resetCopy();
    sending = true;
    btnSend.setAttribute("aria-disabled", "true");
    say("Надсилаю…");
    var ctl = "AbortController" in window ? new AbortController() : null;
    var timer = ctl && setTimeout(function () { ctl.abort(); }, 15000);
    fetch(leadUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: msg, site2: trap.value }),
      signal: ctl ? ctl.signal : undefined
    }).then(function (res) {
      if (!res.ok) throw new Error("status " + res.status);
      return res.json();
    }).then(function (data) {
      if (!data || data.ok !== true) throw new Error("not delivered");
      sentMsg = msg;
      say("Заявку надіслано. Відповім протягом робочого дня.");
      document.dispatchEvent(new CustomEvent("lead-sent"));
    }).catch(function () {
      say(nick ? "Не вдалося надіслати. Спробуйте ще раз або надішліть текст у Telegram." :
        "Не вдалося надіслати. Спробуйте ще раз або скопіюйте текст.");
    }).then(function () {
      clearTimeout(timer);
      sending = false;
      btnSend.removeAttribute("aria-disabled");
    });
  }

  if (leadUrl) {
    document.getElementById("contact-box").hidden = false;
    document.getElementById("lead").textContent =
      "Заповніть форму й натисніть «Надіслати заявку». Відповім письмово протягом робочого дня.";
    btnSend.hidden = false;
    btnSend.addEventListener("click", onSend);
    btnTg.className = "btn btn--line";
    btnTg.textContent = "Або в Telegram";
  }

  btnCopy.addEventListener("click", onCopy);
  btnTg.addEventListener("click", onTelegram);

  if (nick) {
    btnTg.hidden = false;
  } else if (!leadUrl) {
    tgNote.hidden = false;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (leadUrl) onSend(); else if (nick) btnTg.click(); else onCopy();
  });
  /* Після правки старий статус уже неправда: скопійовано попередній текст */
  function onEdit() { if (sending) return; resetCopy(); renderPreview(); }
  form.addEventListener("input", onEdit);
  form.addEventListener("change", onEdit);

  renderPreview();
})();
