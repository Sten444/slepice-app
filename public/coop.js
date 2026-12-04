// ===== KURNÍK: otevřeno / zavřeno =====
// Obrázek kurníku je SVG. Otevřeno nebo zavřeno přepíná CSS třída
// (is-open / is-closed) a animace dělá CSS: dvířka vyjedou nahoru,
// vykoukne slepice, ve výběhu se pasou holky, v noci se rozsvítí okýnko
// a nad střechou poletují „Zzz“.

// Slepice ve výběhu: jedna kresba (symbol #hen-shape z art.js) orazítkovaná přes <use>
// v různých barvách a velikostech, s jinou animací (zobání / procházka).
const YARD_HENS = [
  // x, y = kde stojí nohama, s = velikost, c = peří, w = křídlo, a = animace, d = zpoždění
  { x: 120, y: 82, s: 1.25, c: "#c46a2c", w: "#9a4f1f", a: "peck", d: 0 },
  { x: 160, y: 77, s: 1.1,  c: "#fbf6ec", w: "#ddd2bf", a: "walk", d: 0.8 },
  { x: 188, y: 84, s: 1.15, c: "#4a3a32", w: "#2e231e", a: "peck", d: 1.3 },
  { x: 140, y: 101, s: 1.45, c: "#e0a24e", w: "#b97a2c", a: "peck", d: 0.5 },
  { x: 180, y: 103, s: 1.35, c: "#fbf6ec", w: "#ddd2bf", a: "walk", d: 2.1 },
];
const henUse = (h, i) => `
  <g class="yard-hen" style="--d:${h.d}s; --i:${i}" transform="translate(${h.x - 12 * h.s} ${h.y - 22 * h.s}) scale(${h.s})">
    <ellipse cx="12" cy="21.5" rx="7" ry="1.6" fill="#3e5e22" opacity=".35"/>
    <g class="hen-${h.a}"><use href="#hen-shape" width="24" height="22" style="--hen:${h.c}; --wing:${h.w}"/></g>
  </g>`;
// zrníčka na zemi
const GRAINS = [[110, 88], [126, 83], [143, 98], [158, 86], [164, 90], [178, 92], [188, 86], [121, 97], [148, 81]]
  .map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.2" ry=".8" fill="#e9c46a"/>`).join("");

const COOP_SVG = `
<svg viewBox="0 0 200 104" aria-hidden="true">
  <!-- tráva a výběh s plotem -->
  <ellipse cx="100" cy="98" rx="100" ry="8" fill="#6b8f3a"/>
  <path d="M96 62 H198 M96 74 H198" stroke="#c8954b" stroke-width="2.2"/>
  <path d="M110 58 V88 M140 58 V86 M170 58 V86 M197 58 V90" stroke="#a47a50" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M100 88 Q150 80 200 87 V101 Q150 106 100 101 Q94 94 100 88 Z" fill="#7ca246"/>
  <g class="yard-grain">${GRAINS}</g>
  <!-- kurník (původní kresba, jen zmenšená doleva) -->
  <g transform="translate(-6 8) scale(.9)">
  <ellipse cx="60" cy="94" rx="54" ry="6" fill="#5c7d31"/>
  <!-- stěna s prkny -->
  <rect x="20" y="38" width="80" height="54" fill="#b5402f"/>
  <path d="M20 50 H100 M20 64 H100 M20 78 H100" stroke="#9c3626" stroke-width="2"/>
  <!-- okýnko (svítí, když je zavřeno = slepice spí) -->
  <circle class="coop-window" cx="83" cy="52" r="7" stroke="#fbf3e2" stroke-width="3"/>
  <!-- otvor, slepice uvnitř a posuvná dvířka -->
  <path d="M44 92 V66 Q60 52 76 66 V92 Z" fill="#3b2a1e"/>
  <g class="coop-hen"><use href="#hen-shape" x="49" y="72" width="22" height="20" style="--hen:#fbf6ec; --wing:#ddd2bf"/></g>
  <g class="coop-door">
    <path d="M44 92 V66 Q60 52 76 66 V92 Z" fill="#a47a50" stroke="#7a5534" stroke-width="2"/>
    <path d="M47 89 L73 66 M47 66 L73 89" stroke="#7a5534" stroke-width="3"/>
    <use class="coop-lock" href="#i-lock" x="52" y="72" width="16" height="16" style="color:#5e4027"/>
  </g>
  <!-- střecha -->
  <path d="M10 42 L60 8 L110 42 Z" fill="#7a5534"/>
  <path d="M60 8 L110 42 L92 42 Z" fill="#5e4027" opacity=".5"/>
  <path d="M10 42 L60 8 L110 42" stroke="#5e4027" stroke-width="4" fill="none" stroke-linejoin="round"/>
  <!-- rampa pro slepice (jen když je otevřeno) -->
  <path class="coop-ramp" d="M48 92 L40 100 M72 92 L80 100" stroke="#c8954b" stroke-width="3"/>
  <!-- Zzz (jen když je zavřeno) -->
  <g class="coop-zzz" fill="#7a5534" font-weight="bold">
    <text x="92" y="20" font-size="10">z</text>
    <text x="100" y="12" font-size="13">Z</text>
  </g>
  </g>
  <!-- holky ve výběhu (jen když je otevřeno) -->
  ${YARD_HENS.map(henUse).join("")}
</svg>`;

const coopPicEl = document.getElementById("coop-pic");
const coopStatusEl = document.getElementById("coop-status");
const btnCoop = document.getElementById("btn-coop");
const coopDialog = document.getElementById("coop-dialog");
const coopTimeEl = document.getElementById("coop-time");
coopPicEl.innerHTML = COOP_SVG;

function renderCoop(coop) {
  const open = coop?.action === "open";
  coopPicEl.className = "coop-pic " + (open ? "is-open" : "is-closed");
  btnCoop.innerHTML = open ? `${icon("lock")} Zavřít` : `${icon("unlock")} Otevřít`;

  if (!coop) {
    coopStatusEl.innerHTML = "Zatím nikdo nezapsal";
    return;
  }
  const verb = coop.who
    ? `${coop.action === "open" ? "otevřel" : "zavřel"}${coop.who === "dan" ? "" : "a"} ${CHARACTERS[coop.who].name}`
    : "";
  const when = coop.day === dayKey() ? "" : ` (${new Date(coop.day).toLocaleDateString("cs-CZ")})`;
  coopStatusEl.innerHTML = `
    <b>${open ? "Otevřeno" : "Zavřeno"} od ${coop.time}${when}</b>
    <small>${verb}</small>`;
}

// Ťuknutí na tlačítko → dialog s časem (předvyplněný „teď“)
btnCoop.addEventListener("click", () => {
  const open = state.coop?.action === "open";
  document.getElementById("coop-dialog-title").innerHTML = open ? `${icon("lock")} Zavřít kurník` : `${icon("unlock")} Otevřít kurník`;
  coopTimeEl.value = new Date().toTimeString().slice(0, 5);
  coopDialog.hidden = false;
});
document.getElementById("coop-cancel").addEventListener("click", () => (coopDialog.hidden = true));

document.getElementById("coop-confirm").addEventListener("click", async () => {
  const action = state.coop?.action === "open" ? "close" : "open";
  const body = { action, day: dayKey(), time: coopTimeEl.value || new Date().toTimeString().slice(0, 5), who: profile };
  coopDialog.hidden = true;

  // hned ukážeme změnu (dvířka se pohnou) a pak uložíme do databáze
  state.coop = body;
  renderCoop(state.coop);
  playDoorSound(action === "open");
  try {
    const res = await fetch("/api/coop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(res.status);
    remember(await res.json());
  } catch {
    showOffline();
    loadEggs();
  }
});

// Hned po načtení ukážeme poslední známý stav kurníku
renderCoop(state.coop);
