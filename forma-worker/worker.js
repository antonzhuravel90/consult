// Обробник форми «Описати задачу» (Cloudflare Worker): приймає текст заявки й надсилає його в Telegram.
// Секрети задаються в налаштуваннях Worker, у коді їх немає: BOT_TOKEN і CHAT_ID.
const ORIGIN = "https://zhuravel.win";
const MAX_BODY = 20000;
const MAX_TEXT = 3500;

// Просте обмеження частоти: до 5 заявок з однієї адреси за 10 хвилин у межах одного екземпляра
const WINDOW = 10 * 60 * 1000;
const LIMIT = 5;
const seen = new Map();
function tooOften(ip) {
  const now = Date.now();
  if (seen.size > 5000) seen.clear();
  const list = (seen.get(ip) || []).filter((t) => now - t < WINDOW);
  list.push(now);
  seen.set(ip, list);
  return list.length > LIMIT;
}

function reply(status, body) {
  return new Response(body ? JSON.stringify(body) : null, {
    status,
    headers: {
      "Access-Control-Allow-Origin": ORIGIN,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      Vary: "Origin",
    },
  });
}

export default {
  async fetch(request, env) {
    if (request.headers.get("Origin") !== ORIGIN) return reply(403, { ok: false });
    if (request.method === "OPTIONS") return reply(204);
    if (request.method !== "POST") return reply(405, { ok: false });
    if (tooOften(request.headers.get("CF-Connecting-IP") || "")) return reply(429, { ok: false });

    let data;
    try {
      const raw = await request.text();
      if (raw.length > MAX_BODY) return reply(413, { ok: false });
      data = JSON.parse(raw);
    } catch {
      return reply(400, { ok: false });
    }
    // Приховане поле заповнюють лише боти: відповідаємо «прийнято», але нічого не надсилаємо
    if (data && data.site2) return reply(200, { ok: true });
    const text = data && typeof data.text === "string" ? data.text.trim() : "";
    if (!text) return reply(400, { ok: false });

    try {
      const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: env.CHAT_ID,
          text: "Заявка із сайту\n\n" + (text.length > MAX_TEXT ? text.slice(0, MAX_TEXT) + "…" : text),
          link_preview_options: { is_disabled: true },
        }),
      });
      const out = await res.json();
      return out.ok ? reply(200, { ok: true }) : reply(502, { ok: false });
    } catch {
      return reply(502, { ok: false });
    }
  },
};
