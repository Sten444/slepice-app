// ===== WORKER = náš „vrátný“ na Cloudflare =====
// Telefon mu pošle požadavek (request), on sáhne do databáze D1
// a pošle zpátky odpověď (response). Běží jen pro adresy /api/...
// Všechno ostatní (HTML, CSS, ikony) posílá Cloudflare rovnou ze složky public.

// Kdo smí zapisovat vejce (stejné id jako v public/characters.js)
const PEOPLE = ["monca", "emilka", "dan"];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // GET /api/eggs → kolik vajec bylo který den
    if (url.pathname === "/api/eggs" && request.method === "GET") {
      return json(await loadDays(env));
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
        if (row.count <= 0) return json(await loadDays(env));
      }

      // ? jsou „místa na hodnoty“. Hodnoty dosadí bind(), je to ochrana proti útokům (SQL injection)
      await env.DB
        .prepare("INSERT INTO eggs (day, delta, who) VALUES (?, ?, ?)")
        .bind(day, delta, who).run();

      return json(await loadDays(env));
    }

    return json({ error: "Nenalezeno" }, 404);
  },
};

// Sečte záznamy po dnech → { "2026-12-04": 5, ... }
async function loadDays(env) {
  const { results } = await env.DB
    .prepare("SELECT day, SUM(delta) AS count FROM eggs GROUP BY day")
    .all();
  const days = {};
  for (const r of results) if (r.count > 0) days[r.day] = r.count;
  return { days };
}

// Pomocník: odpověď ve formátu JSON
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
