// ===== ACHIEVEMENTY: pravidla, kdy se který odemkne =====
// Vyhodnocuje je server (Worker), ne telefon. Je to tak spravedlivé:
// každý achievement se zapíše do databáze jen jednou a všichni vidí to samé.
// Názvy a ikonky pro zobrazení jsou v public/achievements.js (id musí sedět).

const MILESTONES = [100, 500, 1000, 2000, 3000, 5000, 10000, 20000, 50000, 100000];
const STREAKS = [10, 20, 30, 40, 50];

export async function checkAchievements(env, { day, delta, who }) {
  const db = env.DB;
  const found = []; // { id, detail }

  if (delta === 1) {
    const total = (await db.prepare("SELECT COALESCE(SUM(delta), 0) AS n FROM eggs").first()).n;
    const dayCount = (await db
      .prepare("SELECT COALESCE(SUM(delta), 0) AS n FROM eggs WHERE day = ?")
      .bind(day).first()).n;

    // 👑 Unikátní (pořadí v seznamu = pořadí odemčení)
    found.push({ id: "prvni-vejce" });

    const [y, m, d] = day.split("-").map(Number);
    if (m === 1 && d === 1) found.push({ id: `novy-rok-${y}` });
    if (m === 12 && d === 24) found.push({ id: `stedry-den-${y}` });
    const sunday = easterSunday(y);
    const thisDay = Date.UTC(y, m - 1, d);
    if (thisDay === sunday || thisDay === sunday + DAY) found.push({ id: `velikonoce-${y}` });

    // 🙋 Osobní
    if (who) {
      const { hour, minute } = pragueTime();
      const minutes = hour * 60 + minute;
      // 4:00 až 6:30 (půlnoc se nepočítá, to není ranní ptáče 😄)
      if (minutes >= 240 && minutes < 390) found.push({ id: `ranni-ptace:${who}` });
      if (d === 13 && new Date(thisDay).getUTCDay() === 5) found.push({ id: `patek-13:${who}` });
    }

    // 👨‍👩‍👧 Týmové (detail = kolikáté vejce to bylo)
    for (const n of MILESTONES) if (total >= n) found.push({ id: `celkem-${n}`, detail: String(n) });
    if (dayCount >= 12) found.push({ id: "plny-kurnik" });
    if (dayCount >= 15) found.push({ id: "anomalie" });

    const month = (await db
      .prepare("SELECT COALESCE(SUM(delta), 0) AS n FROM eggs WHERE day LIKE ?")
      .bind(day.slice(0, 8) + "%").first()).n;
    if (month >= 300) found.push({ id: "mesic-300" });

    // Série: kolik dní v kuse (končících dneškem) mělo aspoň 10 vajec
    const rows = (await db
      .prepare("SELECT day, SUM(delta) AS n FROM eggs WHERE day >= ? GROUP BY day")
      .bind(shiftDay(day, -60)).all()).results;
    const perDay = Object.fromEntries(rows.map((r) => [r.day, r.n]));
    let streak = 0;
    while ((perDay[shiftDay(day, -streak)] || 0) >= 10) streak++;
    for (const n of STREAKS) if (streak >= n) found.push({ id: `serie-${n}` });
  }

  if (delta === -1 && who) {
    const ups = (await db
      .prepare("SELECT COUNT(*) AS n FROM eggs WHERE delta = -1 AND who = ?")
      .bind(who).first()).n;
    if (ups >= 10) found.push({ id: `ups-mistr:${who}` });
  }

  // Zapíšeme jen ty, které ještě nemáme. Každý achievement existuje jen jednou.
  const have = new Set((await db.prepare("SELECT id FROM achievements").all()).results.map((r) => r.id));
  for (const a of found) {
    if (have.has(a.id)) continue;
    await db
      .prepare("INSERT OR IGNORE INTO achievements (id, who, detail) VALUES (?, ?, ?)")
      .bind(a.id, who, a.detail ?? null).run();
  }
}

// ===== TAJNÉ ODZNAKY za objevení easter eggu v appce =====
// Telefon jen řekne „našel jsem kvok“. Povolené jsou jen id z tohohle seznamu.
const SECRETS = ["kvok", "nota"];
export async function unlockSecret(env, id, who) {
  if (!SECRETS.includes(id) || !who) return false;
  await env.DB
    .prepare("INSERT OR IGNORE INTO achievements (id, who) VALUES (?, ?)")
    .bind(`${id}:${who}`, who).run();
  return true;
}

// ===== Pomocníci s datem =====
const DAY = 24 * 60 * 60 * 1000;

// Posune den "2026-12-04" o n dní
function shiftDay(day, n) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + n * DAY).toISOString().slice(0, 10);
}

// Kolik je hodin v Česku (server běží v UTC čase)
function pragueTime() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Prague", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return { hour: get("hour"), minute: get("minute") };
}

// Velikonoční neděle: známý „Gaussův“ výpočet (anonymní gregoriánský algoritmus)
function easterSunday(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(y, month - 1, day);
}
