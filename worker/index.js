// ===== WORKER = náš „vrátný“ na Cloudflare =====
// Telefon mu pošle požadavek (request), on sáhne do databáze D1
// a pošle zpátky odpověď (response). Běží jen pro adresy /api/...
// Všechno ostatní (HTML, CSS, ikony) posílá Cloudflare rovnou ze složky public.

import { checkAchievements } from "./achievements.js";

// Kdo smí zapisovat vejce (stejné id jako v public/characters.js)
const PEOPLE = ["monca", "emilka", "dan"];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // GET /api/eggs → celý stav appky
    if (url.pathname === "/api/eggs" && request.method === "GET") {
      return json(await loadState(env));
    }

    // POST /api/eggs → zapiš +1 nebo -1 vejce
    if (url.pathname === "/api/eggs" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const { day, delta } = body;
      // Kdo vejce zapsal. Neznámé jméno uložíme jako prázdné (null).
      const who = PEOPLE.includes(body.who) ? body.who : null;

      // Kontrola vstupu: nikdy nevěř tomu, co přijde zvenku
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || (delta !== 1 && delta !== -1)) {
        return json({ error: "Špatná data" }, 400);
      }

      if (delta === -1) {
        // Ubrat jde jen tehdy, když ten den nějaké vejce je
        const row = await env.DB
          .prepare("SELECT COALESCE(SUM(delta), 0) AS count FROM eggs WHERE day = ?")
          .bind(day).first();
        if (row.count <= 0) return json(await loadState(env));
      }

      // ? jsou „místa na hodnoty“. Hodnoty dosadí bind(), je to ochrana proti útokům (SQL injection)
      await env.DB
        .prepare("INSERT INTO eggs (day, delta, who) VALUES (?, ?, ?)")
        .bind(day, delta, who).run();

      // Po každém zápisu zkontrolujeme, jestli se neodemkl nějaký achievement
      await checkAchievements(env, { day, delta, who });

      return json(await loadState(env));
    }

    // POST /api/coop → kurník otevřen / zavřen (s časem, který zadal člověk)
    if (url.pathname === "/api/coop" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const { action, day, time } = body;
      const who = PEOPLE.includes(body.who) ? body.who : null;
      if (!["open", "close"].includes(action) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) {
        return json({ error: "Špatná data" }, 400);
      }
      await env.DB
        .prepare("INSERT INTO coop (action, day, time, who) VALUES (?, ?, ?, ?)")
        .bind(action, day, time, who).run();
      return json(await loadState(env));
    }

    return json({ error: "Nenalezeno" }, 404);
  },
};

// Celý stav appky: vejce po dnech, achievementy, rekord a žebříček
async function loadState(env) {
  const daysRows = (await env.DB
    .prepare("SELECT day, SUM(delta) AS count FROM eggs GROUP BY day")
    .all()).results;
  const days = {};
  for (const r of daysRows) if (r.count > 0) days[r.day] = r.count;

  const achievements = (await env.DB
    .prepare("SELECT id, who, unlocked_at, detail FROM achievements ORDER BY rowid")
    .all()).results;

  // Žebříček: kolik vajec kdo zapsal (po odečtení „Ups“)
  const board = {};
  const boardRows = (await env.DB
    .prepare("SELECT who, SUM(delta) AS count FROM eggs WHERE who IS NOT NULL GROUP BY who")
    .all()).results;
  for (const r of boardRows) board[r.who] = Math.max(0, r.count);

  // Rekordní den: nejvíc vajec za den (při shodě platí ten dřívější)
  let record = null;
  for (const [day, count] of Object.entries(days).sort()) {
    if (!record || count > record.count) record = { day, count };
  }
  if (record) {
    // kdo zapsal poslední vejce toho dne = kdo rekord „dotáhl“
    const row = await env.DB
      .prepare("SELECT who FROM eggs WHERE day = ? AND delta = 1 ORDER BY id DESC LIMIT 1")
      .bind(record.day).first();
    record.who = row ? row.who : null;
  }

  // Kurník: poslední záznam říká, jestli je teď otevřeno, nebo zavřeno
  const coop = await env.DB
    .prepare("SELECT action, day, time, who FROM coop ORDER BY id DESC LIMIT 1")
    .first();

  return { days, achievements, stats: { record, board }, coop };
}

// Pomocník: odpověď ve formátu JSON
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
