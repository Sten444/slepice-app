// ===== WORKER = náš „vrátný“ na Cloudflare =====
// Telefon mu pošle požadavek (request), on sáhne do databáze D1
// a pošle zpátky odpověď (response). Běží jen pro adresy /api/...
// Všechno ostatní (HTML, CSS, ikony) posílá Cloudflare rovnou ze složky public.

import { checkAchievements, unlockSecret } from "./achievements.js";
import { validSubscription, sendPush, checkCoopAtNight, notifyNewEggs } from "./push.js";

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

    // POST /api/secret → objevený easter egg (třeba ťuknutí na slepici)
    if (url.pathname === "/api/secret" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const who = PEOPLE.includes(body.who) ? body.who : null;
      if (!(await unlockSecret(env, body.id, who))) return json({ error: "Špatná data" }, 400);
      return json(await loadState(env));
    }

    // POST /api/settings → změna jednoho nastavení { key, value }
    if (url.pathname === "/api/settings" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const value = cleanSetting(body.key, body.value);
      if (value === null) return json({ error: "Špatná data" }, 400);
      // INSERT … ON CONFLICT = když klíč už existuje, jen přepiš hodnotu („upsert“)
      await env.DB
        .prepare("INSERT INTO settings (flock, key, value) VALUES (?, ?, ?) ON CONFLICT (flock, key) DO UPDATE SET value = excluded.value")
        .bind(FLOCK, body.key, value).run();
      return json(await loadState(env));
    }

    // POST /api/sales → prodej vajec: add (nový), pay (kupec zaplatil vše), delete (smazat omyl)
    if (url.pathname === "/api/sales" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const who = PEOPLE.includes(body.who) ? body.who : null;
      const buyer = typeof body.buyer === "string" ? body.buyer.trim().slice(0, 40) : "";

      if (body.action === "add") {
        const count = Number(body.count), price = Math.round(Number(body.price) * 100) / 100;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(body.day) || !buyer || !Number.isInteger(count) || count < 1 || count > 1000 ||
            !(price >= 0 && price <= 1000)) {
          return json({ error: "Špatná data" }, 400);
        }
        await env.DB
          .prepare("INSERT INTO sales (flock, day, buyer, count, price, paid, who) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .bind(FLOCK, body.day, buyer, count, price, body.paid ? 1 : 0, who).run();
      } else if (body.action === "pay" && buyer) {
        await env.DB
          .prepare("UPDATE sales SET paid = 1 WHERE flock = ? AND buyer = ? AND paid = 0")
          .bind(FLOCK, buyer).run();
      } else if (body.action === "delete" && Number.isInteger(body.id)) {
        await env.DB.prepare("DELETE FROM sales WHERE flock = ? AND id = ?").bind(FLOCK, body.id).run();
      } else {
        return json({ error: "Špatná data" }, 400);
      }
      return json(await loadState(env));
    }

    // POST /api/push → upozornění na telefon: subscribe (zapnout), unsubscribe (vypnout), test
    if (url.pathname === "/api/push" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const sub = body.subscription;
      if (!sub || !validSubscription(sub)) return json({ error: "Špatná data" }, 400);
      if (body.action === "subscribe") {
        // subscribe = zapnout i změnit, co chci dostávat (kurník / vejce) a kdo jsem
        const who = PEOPLE.includes(body.who) ? body.who : null;
        const coop = body.coop === false ? 0 : 1, eggs = body.eggs === false ? 0 : 1;
        const known = await env.DB.prepare("SELECT 1 FROM push_subs WHERE endpoint = ?").bind(sub.endpoint).first();
        await env.DB
          .prepare("INSERT INTO push_subs (endpoint, flock, p256dh, auth, who, coop, eggs) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, who = excluded.who, coop = excluded.coop, eggs = excluded.eggs")
          .bind(sub.endpoint, FLOCK, sub.keys.p256dh, sub.keys.auth, who, coop, eggs).run();
        if (known) return json({ ok: true });
        // nový telefon: zkušební zpráva, ať je hned vidět, že to funguje
        const result = await sendPush(env, sub, { title: "Upozornění zapnuto", body: "Ozvu se, až někdo přinese vejce nebo zapomene zavřít kurník.", tag: "test" }).catch(() => "error");
        return json({ ok: true, test: result });
      }
      if (body.action === "unsubscribe") {
        await env.DB.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(sub.endpoint).run();
        return json({ ok: true });
      }
      return json({ error: "Špatná data" }, 400);
    }

    return json({ error: "Nenalezeno" }, 404);
  },

  // Časovač (cron) každou minutu: nová vejce → souhrn.
  // Jednou za 15 minut navíc: není kurník po setmění pořád otevřený?
  async scheduled(event, env, ctx) {
    ctx.waitUntil(notifyNewEggs(env, FLOCK).catch((e) => console.log("cron vejce chyba", e)));
    if (new Date(event.scheduledTime).getUTCMinutes() % 15 === 0) {
      ctx.waitUntil(checkCoopAtNight(env, FLOCK).catch((e) => console.log("cron kurník chyba", e)));
    }
  },
};

// Hejno: zatím jedno společné. Až půjde appka do světa, přijde z kódu hejna.
const FLOCK = "domov";

// Kontrola nastavení: vrátí bezpečnou hodnotu jako text, nebo null (= odmítnout)
function cleanSetting(key, value) {
  if (key === "setup") return value === "done" ? "done" : null;
  if (key === "sales") return value === "1" || value === "0" ? value : null;
  if (key === "place") {
    if (value === "") return "";                    // prázdné = průměr pro ČR
    const p = typeof value === "object" && value ? value : {};
    const lat = Number(p.lat), lon = Number(p.lon);
    if (typeof p.name !== "string" || !p.name || p.name.length > 80) return null;
    if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180)) return null;
    return JSON.stringify({ name: p.name, lat: +lat.toFixed(4), lon: +lon.toFixed(4) });
  }
  return null;
}

// Načte nastavení hejna. Když tabulka ještě neexistuje, vrátí null
// (appka pak jen nezobrazí úvodní otázky, ale jinak funguje dál).
async function loadSettings(env) {
  try {
    const rows = (await env.DB.prepare("SELECT key, value FROM settings WHERE flock = ?").bind(FLOCK).all()).results;
    const s = {};
    for (const r of rows) s[r.key] = r.key === "place" && r.value ? JSON.parse(r.value) : r.value;
    return s;
  } catch {
    return null;
  }
}

// Prodeje hejna, nejnovější první. Bez tabulky (nebo s vypnutým prodejem) null.
async function loadSales(env, settings) {
  if (!settings || settings.sales !== "1") return null;
  try {
    return (await env.DB
      .prepare("SELECT id, day, buyer, count, price, paid, who FROM sales WHERE flock = ? ORDER BY id DESC")
      .bind(FLOCK).all()).results;
  } catch {
    return null;
  }
}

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

  const settings = await loadSettings(env);

  const sales = await loadSales(env, settings);

  return { days, achievements, stats: { record, board }, coop, settings, sales };
}

// Pomocník: odpověď ve formátu JSON
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
