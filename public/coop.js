// ===== KURNÍK: otevřeno / zavřeno =====
// Obrázek kurníku je SVG. Otevřeno nebo zavřeno přepíná CSS třída
// (is-open / is-closed) a animace dělá CSS: dvířka vyjedou nahoru,
// vykoukne slepice, v noci se rozsvítí okýnko a nad střechou poletují „Zzz“.

const COOP_SVG = `
<svg viewBox="0 0 120 100" aria-hidden="true">
  <ellipse cx="60" cy="94" rx="54" ry="6" fill="#6b8f3a"/>
  <!-- stěna s prkny -->
  <rect x="20" y="38" width="80" height="54" fill="#b5402f"/>
  <path d="M20 50 H100 M20 64 H100 M20 78 H100" stroke="#9c3626" stroke-width="2"/>
  <!-- okýnko (svítí, když je zavřeno = slepice spí) -->
  <circle class="coop-window" cx="83" cy="52" r="7" stroke="#fbf3e2" stroke-width="3"/>
  <!-- otvor, slepice uvnitř a posuvná dvířka -->
  <path d="M44 92 V66 Q60 52 76 66 V92 Z" fill="#3b2a1e"/>
  <text class="coop-hen" x="60" y="90" font-size="22" text-anchor="middle">🐔</text>
  <g class="coop-door">
    <path d="M44 92 V66 Q60 52 76 66 V92 Z" fill="#a47a50" stroke="#7a5534" stroke-width="2"/>
    <path d="M47 89 L73 66 M47 66 L73 89" stroke="#7a5534" stroke-width="3"/>
    <text class="coop-lock" x="60" y="84" font-size="12" text-anchor="middle">🔒</text>
  </g>
  <!-- střecha -->
  <path d="M10 42 L60 8 L110 42 Z" fill="#7a5534"/>
  <path d="M10 42 L60 8 L110 42" stroke="#5e4027" stroke-width="4" fill="none"/>
  <!-- rampa pro slepice (jen když je otevřeno) -->
  <path class="coop-ramp" d="M46 92 L30 99 M74 92 L90 99" stroke="#c8954b" stroke-width="3"/>
  <!-- Zzz (jen když je zavřeno) -->
  <g class="coop-zzz" fill="#7a5534" font-weight="bold">
    <text x="92" y="20" font-size="10">z</text>
    <text x="100" y="12" font-size="13">Z</text>
  </g>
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
  btnCoop.textContent = open ? "🔒 Zavřít" : "🔓 Otevřít";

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
  document.getElementById("coop-dialog-title").textContent = open ? "🔒 Zavřít kurník" : "🔓 Otevřít kurník";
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
  playDoorSound();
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
