// ===== KRESBY: slepice, vejce, ikony, nebe =====
// Všechny obrázky appky jsou SVG = kreslené matematikou, takže jsou ostré
// na každém displeji (HD i na tom nejlepším telefonu) a všude vypadají stejně.
// Na rozdíl od emoji, které má každý telefon nakreslené jinak.
//
// „Sprite“ = jedno neviditelné SVG se zásobou kreseb (<symbol>).
// Kdekoli v appce pak stačí napsat <use href="#egg"/> a kresba se tam ukáže.

const SPRITE = `
<svg id="sprite" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden">
  <defs>
    <!-- přechody barev = světlo a stín (světlo svítí zleva shora) -->
    <radialGradient id="g-egg" cx="35%" cy="28%" r="80%">
      <stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#fbf3e4"/><stop offset="1" stop-color="#d9c29c"/>
    </radialGradient>
    <radialGradient id="g-egg-brown" cx="35%" cy="28%" r="80%">
      <stop offset="0" stop-color="#f8e0bf"/><stop offset=".5" stop-color="#e2b27c"/><stop offset="1" stop-color="#a26a37"/>
    </radialGradient>
    <linearGradient id="g-wicker" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e6b062"/><stop offset="1" stop-color="#a5692b"/>
    </linearGradient>
    <linearGradient id="g-hen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e8dcc6"/>
    </linearGradient>
    <linearGradient id="g-comb" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f45a42"/><stop offset="1" stop-color="#c22f22"/>
    </linearGradient>
    <linearGradient id="g-cloud" x1="0" y1="0" x2="0" y2="1">
      <stop offset=".45" stop-color="#ffffff"/><stop offset="1" stop-color="#dde8f1"/>
    </linearGradient>
    <!-- proutěné pletivo košíku: opakující se „dlaždice“ -->
    <pattern id="p-weave" width="16" height="12" patternUnits="userSpaceOnUse">
      <g fill="#f3c47e" fill-opacity=".45" stroke="#7d4b1d" stroke-opacity=".45" stroke-width="1">
        <rect x="1" y="1" width="12" height="4.5" rx="2.2"/>
        <rect x="-7" y="7" width="12" height="4.5" rx="2.2"/>
        <rect x="9" y="7" width="12" height="4.5" rx="2.2"/>
      </g>
    </pattern>

    <!-- vejce: bílé a hnědé (s pihami) -->
    <symbol id="egg" viewBox="0 0 20 26" overflow="visible">
      <path d="M10 1C15.5 1 19 10 19 16.2 19 21.6 15 25 10 25S1 21.6 1 16.2C1 10 4.5 1 10 1Z" fill="url(#g-egg)"/>
      <ellipse cx="6.4" cy="8.6" rx="1.8" ry="3.4" fill="#fff" opacity=".9" transform="rotate(22 6.4 8.6)"/>
    </symbol>
    <symbol id="egg-brown" viewBox="0 0 20 26" overflow="visible">
      <path d="M10 1C15.5 1 19 10 19 16.2 19 21.6 15 25 10 25S1 21.6 1 16.2C1 10 4.5 1 10 1Z" fill="url(#g-egg-brown)"/>
      <g fill="#7a4a22" opacity=".35"><circle cx="12" cy="11" r=".7"/><circle cx="14.5" cy="17" r=".6"/><circle cx="8" cy="19" r=".8"/><circle cx="11" cy="21.5" r=".5"/></g>
      <ellipse cx="6.4" cy="8.6" rx="1.8" ry="3.4" fill="#fff" opacity=".55" transform="rotate(22 6.4 8.6)"/>
    </symbol>

    <!-- malá slepice z boku (kurník, farma); barvu dávají --hen a --wing -->
    <symbol id="hen-shape" viewBox="0 0 24 22" overflow="visible">
      <path d="M10 16 V21 M14 16 V21 M8.6 21 H11.4 M12.6 21 H15.4" stroke="#e0962a" stroke-width="1.1" stroke-linecap="round" fill="none"/>
      <path d="M16.5 10 Q18 2.5 22.5 4 Q21 8 23 12 Q21 15.5 17 14 Z" style="fill:var(--wing)"/>
      <path d="M4.2 8.5 Q3.8 17 11.5 17.2 Q19 17.4 19.3 11 Q19 7.5 15 9 Q11.5 10.5 8.8 8.4 Z" style="fill:var(--hen)"/>
      <circle cx="6.2" cy="6.6" r="3.4" style="fill:var(--hen)"/>
      <path d="M9.5 11.5 Q14 9.2 17.3 12 Q15.5 15.4 11 14.2 Z" style="fill:var(--wing)"/>
      <path d="M4.3 4 Q4.6 1.6 5.9 3 Q6.6 0.9 7.8 3 Q9.2 2 9 4.4 Z" fill="#d93a2b"/>
      <path d="M3.1 6.3 L0.6 7.4 L3 8.4 Z" fill="#f2a51a"/>
      <path d="M3.4 8.6 Q2.6 10.8 3.9 10.9 Q4.6 10 4.2 8.6 Z" fill="#d93a2b"/>
      <circle cx="5.3" cy="5.9" r="0.75" fill="#2a1a10"/>
      <circle cx="5.5" cy="5.6" r="0.25" fill="#fff"/>
    </symbol>

    <!-- IKONY: obrys v barvě textu (currentColor), sem tam žloutková výplň -->
    <symbol id="i-egg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round">
      <path d="M12 2.5C16.5 2.5 19.5 10 19.5 14.5 19.5 19 16.2 21.5 12 21.5S4.5 19 4.5 14.5C4.5 10 7.5 2.5 12 2.5Z" fill="#fffaf0"/>
      <path d="M8.3 9.5Q9 7 10.5 6" stroke-linecap="round" stroke-width="1.6" opacity=".6"/>
    </symbol>
    <symbol id="i-chart" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 20.5H21"/>
      <path d="M4 16L9 10.5 13 13.5 20 6" />
      <path d="M15.5 6H20V10.5"/>
    </symbol>
    <symbol id="i-trophy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M7 3.5H17V9A5 5 0 0 1 7 9Z" fill="#f4b63c"/>
      <path d="M7 5.5H4.2Q3.8 10.5 7.6 11.2M17 5.5H19.8Q20.2 10.5 16.4 11.2"/>
      <path d="M12 14V17.5"/>
      <path d="M8 21H16V18.5H8Z" fill="#f4b63c"/>
    </symbol>
    <symbol id="i-sound" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3.5 9H7.5L12.5 5V19L7.5 15H3.5Z" fill="#f4b63c"/>
      <path d="M15.8 9.2Q17.6 12 15.8 14.8M18.6 6.6Q22.4 12 18.6 17.4"/>
    </symbol>
    <symbol id="i-mute" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3.5 9H7.5L12.5 5V19L7.5 15H3.5Z" fill="#e8dcc6"/>
      <path d="M16 9.5L21 14.5M21 9.5L16 14.5"/>
    </symbol>
    <symbol id="i-basket" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
      <path d="M6 10.5Q12 1.5 18 10.5"/>
      <path d="M2.5 10.5H21.5L19.3 20.5H4.7Z" fill="#f4b63c"/>
      <path d="M9 10.5V20.5M15 10.5V20.5M3.5 15.3H20.5" stroke-width="1.6"/>
    </symbol>
    <symbol id="i-note" viewBox="0 0 24 24" fill="currentColor">
      <path d="M9 17.5V5.5L19 3.5V15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
      <ellipse cx="6.5" cy="17.8" rx="3.2" ry="2.5" transform="rotate(-20 6.5 17.8)"/>
      <ellipse cx="16.5" cy="15.3" rx="3.2" ry="2.5" transform="rotate(-20 16.5 15.3)"/>
    </symbol>
    <symbol id="i-gear" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
      <path d="M10.3 2.5H13.7L14.3 5.2 16.4 6.4 19 5.5 20.7 8.5 18.7 10.3V13.7L20.7 15.5 19 18.5 16.4 17.6 14.3 18.8 13.7 21.5H10.3L9.7 18.8 7.6 17.6 5 18.5 3.3 15.5 5.3 13.7V10.3L3.3 8.5 5 5.5 7.6 6.4 9.7 5.2Z" fill="#f4b63c"/>
      <circle cx="12" cy="12" r="3.2" fill="#fffaf0"/>
    </symbol>
    <symbol id="i-lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 10.5V7.5A4 4 0 0 1 16 7.5V10.5"/>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="#f4b63c"/>
      <circle cx="12" cy="15.3" r="1.2" fill="currentColor" stroke="none"/>
    </symbol>
    <symbol id="i-unlock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 10.5V7.5A4 4 0 0 1 15.6 5.6"/>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="#bfe08f"/>
      <circle cx="12" cy="15.3" r="1.2" fill="currentColor" stroke="none"/>
    </symbol>
  </defs>
</svg>`;
document.body.insertAdjacentHTML("afterbegin", SPRITE);

// Pomocník: icon("egg") vrátí malé SVG s ikonou, které jde vložit do textu tlačítka
function icon(name, cls = "ico") {
  return `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}
// Vejce jako samostatný obrázek (tlačítko, létající vajíčka)
function eggSVG(brown = false) {
  return `<svg class="egg-svg" viewBox="0 0 20 26" aria-hidden="true"><use href="#${brown ? "egg-brown" : "egg"}"/></svg>`;
}

// ===== VELKÁ SLEPICE V HLAVIČCE =====
// Kreslíme ji přímo (ne přes <use>), aby jí šlo animovat oko: mrká.
const HEN_BIG_SVG = `
<svg viewBox="0 0 60 56" aria-hidden="true">
  <ellipse cx="31" cy="53.5" rx="16" ry="2.6" fill="#000" opacity=".15"/>
  <path d="M26 43V52.5M36 43V52.5M23 52.5H29M33 52.5H39" stroke="#e0962a" stroke-width="2.4" stroke-linecap="round" fill="none"/>
  <!-- ocas: tři pera, tmavší vzadu -->
  <path d="M40 27Q42 8 55 7Q51 17 58 24Q55 36 44 36Z" fill="#d9ccb4"/>
  <path d="M41 28Q46 13 54.5 14Q51 22 55 28Q51 35 44 35Z" fill="#efe6d6"/>
  <!-- tělo a hlava -->
  <path d="M11 22Q6 45 30 45.5Q50 46 50.5 30Q50 22 41 24.5Q32 27.5 24 20Z" fill="url(#g-hen)"/>
  <circle cx="16.5" cy="16.5" r="9.5" fill="url(#g-hen)"/>
  <!-- křídlo s pírky -->
  <path d="M24 30.5Q36 21.5 46.5 31Q42.5 41.5 30 39.5Z" fill="#e3d6bf"/>
  <path d="M30 37Q35 33 41 34.5M28 33.5Q34 28.5 42 30" stroke="#cbbb9e" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  <!-- hřebínek, zobák, lalůček -->
  <path d="M9.5 10Q9 3 13.5 6Q15.5 0 19 5.5Q23.5 2.5 23 10Z" fill="url(#g-comb)"/>
  <path d="M8.6 14.5L1.5 17.5 8.4 20.3Z" fill="#f4a91c"/>
  <path d="M8.5 17.5L2.5 17.6 8.4 20.3Z" fill="#d9881a"/>
  <path d="M9 21Q6.5 28 10.5 28.2Q13.5 25.5 12 20.5Z" fill="url(#g-comb)"/>
  <!-- tvářička a oko (mrká) -->
  <circle cx="17.5" cy="19.5" r="2.6" fill="#f6a7a0" opacity=".55"/>
  <g class="hen-eye">
    <circle cx="13.5" cy="14.2" r="2.7" fill="#fff"/>
    <circle cx="13" cy="14.4" r="1.8" fill="#2a1a10"/>
    <circle cx="12.4" cy="13.6" r=".6" fill="#fff"/>
  </g>
</svg>`;
const henSlot = document.getElementById("hen");
if (henSlot) henSlot.innerHTML = HEN_BIG_SVG;

// ===== NEBE: hvězdy a mraky =====
// Hvězdy rozházíme „náhodně“, ale pokaždé stejně (pevné semínko),
// aby neposkakovaly při každém otevření appky.
(function buildSky() {
  const sky = document.querySelector(".sky");
  if (!sky) return;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let stars = "";
  for (let i = 0; i < 46; i++) {
    const size = 1 + rnd() * 2.2;
    stars += `<i class="star" style="left:${(rnd() * 100).toFixed(1)}%;top:${(rnd() * 62).toFixed(1)}%;` +
      `width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;animation-delay:${(-rnd() * 4).toFixed(2)}s"></i>`;
  }
  const cloud = `<svg viewBox="0 0 120 50"><path d="M14 44Q0 44 2 34Q4 25 15 27Q16 12 32 13Q40 2 56 7Q66 0 78 9Q94 6 98 20Q114 19 116 32Q118 44 104 44Z" fill="url(#g-cloud)"/></svg>`;
  sky.insertAdjacentHTML("beforeend", stars +
    `<div class="cloud c1">${cloud}</div><div class="cloud c2">${cloud}</div><div class="cloud c3">${cloud}</div>`);
})();
