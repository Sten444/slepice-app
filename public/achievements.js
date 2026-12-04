// ===== ACHIEVEMENTY: jak vypadají (ikonky, názvy, popisy) =====
// Pravidla, KDY se odemknou, jsou na serveru ve worker/achievements.js.
// Tady je jen „katalog“ pro zobrazení. Id musí sedět s workerem.
//
// type:  unique   = získá jen jeden člověk
//        yearly   = každý rok jeden člověk (id má na konci rok, např. novy-rok-2027)
//        personal = každý sám za sebe (id má na konci jméno, např. ranni-ptace:dan)
//        team     = patří všem
// secret: true = dokud ho nikdo nezíská, ukazuje se jako „???“

const ACHIEVEMENTS = [
  { id: "prvni-vejce", icon: "🥚", name: "První vejce", desc: "Úplně první vejce v appce", type: "unique" },
  { id: "novy-rok", icon: "🎆", name: "Novoroční", desc: "První vejce na Nový rok", type: "yearly" },
  { id: "stedry-den", icon: "🎄", name: "Štědrovečerní snůška", desc: "První vejce na Štědrý den", type: "yearly" },
  { id: "velikonoce", icon: "🐣", name: "Velikonoční vajíčko", desc: "První vejce o Velikonocích. Doslova easter egg!", type: "yearly", secret: true },

  { id: "ranni-ptace", icon: "🌅", name: "Ranní ptáče", desc: "Zapsat vejce mezi 4:00 a 6:30", type: "personal", secret: true },
  { id: "patek-13", icon: "🐈‍⬛", name: "Pátek třináctého", desc: "Zapsat vejce v pátek 13.", type: "personal" },
  { id: "kvok", icon: "🐔", name: "Kvok!", desc: "Ťuknout na slepici v hlavičce. Řekla ti KVOK.", type: "personal", secret: true },
  { id: "nota", icon: "🎵", name: "Starý farmář", desc: "Najít notu schovanou v cedulce. Ijá ijá jó!", type: "personal", secret: true },
  { id: "ups-mistr", icon: "🙈", name: "Ups mistr", desc: "10× ťuknout na „Ups, o jedno míň“", type: "personal" },

  { id: "celkem-100", icon: "💯", name: "Stovka", desc: "100 vajec celkem", type: "team", goal: 100 },
  { id: "celkem-500", icon: "🪺", name: "Pětistovka", desc: "500 vajec celkem", type: "team", goal: 500 },
  { id: "celkem-1000", icon: "🥇", name: "Tisícovka", desc: "1 000 vajec celkem", type: "team", goal: 1000 },
  { id: "celkem-2000", icon: "🚜", name: "Dva tisíce", desc: "2 000 vajec celkem", type: "team", goal: 2000 },
  { id: "celkem-3000", icon: "🏅", name: "Tři tisíce", desc: "3 000 vajec celkem", type: "team", goal: 3000 },
  { id: "celkem-5000", icon: "🌟", name: "Pět tisíc", desc: "5 000 vajec celkem", type: "team", goal: 5000 },
  { id: "celkem-10000", icon: "🏆", name: "Deset tisíc", desc: "10 000 vajec celkem", type: "team", goal: 10000 },
  { id: "celkem-20000", icon: "💎", name: "Dvacet tisíc", desc: "20 000 vajec celkem", type: "team", goal: 20000 },
  { id: "celkem-50000", icon: "👑", name: "Padesát tisíc", desc: "50 000 vajec celkem", type: "team", goal: 50000 },
  { id: "celkem-100000", icon: "🐉", name: "Legenda kurníku", desc: "100 000 vajec celkem", type: "team", goal: 100000 },
  { id: "plny-kurnik", icon: "🧺", name: "Plný kurník", desc: "12 vajec za jeden den", type: "team" },
  { id: "anomalie", icon: "🌀", name: "Anomálie", desc: "15 vajec za jeden den. Jak?!", type: "team" },
  { id: "serie-10", icon: "🔥", name: "Série 10", desc: "10 dní v kuse aspoň 10 vajec denně", type: "team" },
  { id: "serie-20", icon: "🔥", name: "Série 20", desc: "20 dní v kuse aspoň 10 vajec denně", type: "team" },
  { id: "serie-30", icon: "🔥", name: "Série 30", desc: "30 dní v kuse aspoň 10 vajec denně", type: "team" },
  { id: "serie-40", icon: "🔥", name: "Série 40", desc: "40 dní v kuse aspoň 10 vajec denně", type: "team" },
  { id: "serie-50", icon: "☄️", name: "Série 50", desc: "50 dní v kuse aspoň 10 vajec denně", type: "team" },
  { id: "mesic-300", icon: "📅", name: "Měsíc jako z kopce", desc: "300 vajec za jeden měsíc", type: "team" },
];

// Ze záznamu z databáze ("ranni-ptace:dan", "novy-rok-2027") najde položku katalogu
function achievementInfo(id) {
  const base = id.split(":")[0].replace(/-\d{4}$/, "");
  const info = ACHIEVEMENTS.find((a) => a.id === base);
  return info && { ...info, year: (id.match(/-(\d{4})$/) || [])[1] };
}

// „odemkla Monča“ / „odemkl Dan“
const WHO_VERB = { monca: "odemkla", emilka: "odemkla", dan: "odemkl" };
function whoText(who) {
  return who ? `${WHO_VERB[who]} ${CHARACTERS[who].name}` : "";
}

function formatDate(sqlDate) {
  // databáze ukládá čas v UTC ("2026-12-04 21:42:46"), převedeme na místní
  return new Date(sqlDate.replace(" ", "T") + "Z")
    .toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric" });
}

// ===== SÍŇ SLÁVY: seznam všech achievementů + rekord + žebříček =====
function renderHall(state) {
  const got = Object.fromEntries(state.achievements.map((a) => [a.id, a]));
  const people = Object.keys(CHARACTERS);
  const face = (p, on) => `<span class="mini-face ${on ? "" : "off"}">${characterSVG(p, true)}</span>`;

  const card = (a, unlocked, body) => `
    <div class="ach ${unlocked ? "" : "locked"}">
      <div class="ach-icon">${unlocked || !a.secret ? a.icon : "❓"}</div>
      <div class="ach-text">
        <strong>${unlocked || !a.secret ? a.name : "Tajný achievement"}</strong>
        <small>${unlocked || !a.secret ? a.desc : "???"}</small>
        ${body || ""}
      </div>
    </div>`;

  const section = (title, list) => `<h3>${title}</h3>` + list.map((a) => {
    if (a.type === "unique" || a.type === "team") {
      const row = got[a.id];
      const note = row ? `<em>${a.type === "team" && row.detail ? `${row.detail}. vejce ` : ""}${whoText(row.who)} · ${formatDate(row.unlocked_at)}</em>` : "";
      return card(a, !!row, note);
    }
    if (a.type === "yearly") {
      const years = state.achievements.filter((r) => r.id.startsWith(a.id + "-"));
      const note = years.map((r) => `<em>${r.id.slice(-4)}: ${whoText(r.who)}</em>`).join("");
      return card(a, years.length > 0, note);
    }
    // personal: tři obličeje, barevný = má ho
    const owners = people.filter((p) => got[`${a.id}:${p}`]);
    return card(a, owners.length > 0, `<div class="faces">${people.map((p) => face(p, owners.includes(p))).join("")}</div>`);
  }).join("");

  // Rekord a žebříček
  const { record, board } = state.stats;
  const ranking = people
    .map((p) => ({ p, n: board[p] || 0 }))
    .sort((a, b) => b.n - a.n);
  const king = ranking[0].n > 0 ? ranking[0].p : null;

  return `
    <div class="hall-top">
      <div class="card stat">
        <p class="label">🏆 Rekordní den</p>
        <p class="stat-number">${record ? record.count : 0}</p>
        <small>${record ? `${new Date(record.day).toLocaleDateString("cs-CZ")}${record.who ? " · " + CHARACTERS[record.who].name : ""}` : "zatím nic"}</small>
      </div>
      <div class="card stat">
        <p class="label">👑 ${king === "dan" ? "Král" : "Královna"} kurníku</p>
        ${ranking.map((r, i) => `
          <div class="rank ${r.p === king ? "is-king" : ""}">
            ${face(r.p, true)} <span>${CHARACTERS[r.p].name}</span> <b>${r.n}</b>
          </div>`).join("")}
      </div>
    </div>
    <p class="hall-count">Odemčeno ${state.achievements.length} odznaků</p>
    ${section("👑 Unikátní", ACHIEVEMENTS.filter((a) => a.type === "unique" || a.type === "yearly"))}
    ${section("🙋 Osobní", ACHIEVEMENTS.filter((a) => a.type === "personal"))}
    ${section("👨‍👩‍👧 Společné", ACHIEVEMENTS.filter((a) => a.type === "team"))}
  `;
}

// ===== LIŠTA „do dalšího achievementu“ (podle celkového počtu vajec) =====
function nextMilestone(total) {
  const goals = ACHIEVEMENTS.filter((a) => a.goal);
  const next = goals.find((a) => total < a.goal);
  if (!next) return null;
  const prevGoal = goals[goals.indexOf(next) - 1]?.goal || 0;
  return { ...next, left: next.goal - total, progress: (total - prevGoal) / (next.goal - prevGoal) };
}
