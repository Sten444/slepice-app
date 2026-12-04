// ===== POSTAVIČKY =====
// Každá postavička je obrázek SVG: obrázek popsaný tvary (kruhy, cesty…).
// Výhoda: je ostrý v každé velikosti a dá se snadno přebarvit.
// Kreslí se zezadu dopředu: vlasy vzadu → tělo → hlava → obličej → vlasy vpředu → doplňky.

const SKIN = "#f5cba7";

// Společné části všech postaviček
const face = `
  <circle cx="60" cy="62" r="28" fill="${SKIN}"/>
  <circle cx="50" cy="63" r="3.3" fill="#3b2a1e"/>
  <circle cx="70" cy="63" r="3.3" fill="#3b2a1e"/>
  <circle cx="51" cy="62" r="1" fill="#fff"/>
  <circle cx="71" cy="62" r="1" fill="#fff"/>
  <ellipse cx="43" cy="72" rx="5" ry="3" fill="#f19a8b" opacity=".7"/>
  <ellipse cx="77" cy="72" rx="5" ry="3" fill="#f19a8b" opacity=".7"/>
  <path d="M52 74 Q60 82 68 74" stroke="#3b2a1e" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
const body = (color) =>
  `<path d="M20 140 Q20 98 60 96 Q100 98 100 140 Z" fill="${color}"/>`;

const CHARACTERS = {
  // ---- MONČA: blondýnka, farmářka (červený šátek, lacláče) ----
  monca: {
    name: "Monča",
    role: "farmářka",
    svg: `
      <!-- dlouhé blond vlasy vzadu a copánky -->
      <ellipse cx="60" cy="70" rx="36" ry="36" fill="#f2c94c"/>
      <ellipse cx="27" cy="102" rx="8" ry="14" fill="#f2c94c"/>
      <ellipse cx="93" cy="102" rx="8" ry="14" fill="#f2c94c"/>
      <circle cx="27" cy="116" r="4" fill="#b5402f"/>
      <circle cx="93" cy="116" r="4" fill="#b5402f"/>
      <!-- košile a modré lacláče -->
      ${body("#fbf3e2")}
      <rect x="40" y="108" width="40" height="32" rx="4" fill="#4a78b5"/>
      <rect x="42" y="96" width="6" height="16" fill="#4a78b5"/>
      <rect x="72" y="96" width="6" height="16" fill="#4a78b5"/>
      <circle cx="45" cy="111" r="2.5" fill="#f4b63c"/>
      <circle cx="75" cy="111" r="2.5" fill="#f4b63c"/>
      <rect x="52" y="116" width="16" height="10" rx="2" fill="#3d6699"/>
      ${face}
      <!-- ofina -->
      <path d="M32 60 Q40 42 60 46 Q80 42 88 60 Q80 50 60 52 Q40 50 32 60 Z" fill="#f2c94c"/>
      <!-- červený šátek s puntíky -->
      <path d="M30 56 Q60 18 90 56 Q60 42 30 56 Z" fill="#b5402f"/>
      <circle cx="48" cy="40" r="2" fill="#fff"/>
      <circle cx="60" cy="33" r="2" fill="#fff"/>
      <circle cx="72" cy="40" r="2" fill="#fff"/>
      <path d="M88 50 L100 44 L98 58 Z" fill="#b5402f"/>`,
  },

  // ---- EMILKA: brunetka, zahradnice (drdol, kytka, zelená zástěra) ----
  emilka: {
    name: "Emilka",
    role: "zahradnice",
    svg: `
      <!-- hnědé vlasy a drdol -->
      <circle cx="60" cy="30" r="13" fill="#6b3e26"/>
      <ellipse cx="60" cy="62" rx="33" ry="33" fill="#6b3e26"/>
      <!-- žlutá halenka a zelená zástěra s kapsou -->
      ${body("#f7d488")}
      <path d="M42 104 L78 104 L82 140 L38 140 Z" fill="#6b8f3a"/>
      <rect x="52" y="118" width="16" height="11" rx="3" fill="#56752d"/>
      <path d="M60 118 L60 129" stroke="#6b8f3a" stroke-width="1.5"/>
      <path d="M42 104 Q60 96 78 104" stroke="#56752d" stroke-width="3" fill="none"/>
      <!-- malá konvička -->
      <rect x="88" y="118" width="16" height="14" rx="3" fill="#5b9bd5"/>
      <path d="M104 122 L113 114" stroke="#5b9bd5" stroke-width="3" stroke-linecap="round"/>
      <path d="M90 118 Q96 108 102 118" stroke="#5b9bd5" stroke-width="2.5" fill="none"/>
      ${face}
      <!-- ofina s pěšinkou -->
      <path d="M32 62 Q34 36 60 34 Q86 36 88 62 Q82 46 66 44 Q52 54 32 62 Z" fill="#6b3e26"/>
      <!-- kytička ve vlasech -->
      <g transform="translate(84 42)">
        <circle cx="0" cy="-6" r="4.5" fill="#f19a8b"/>
        <circle cx="6" cy="0" r="4.5" fill="#f19a8b"/>
        <circle cx="0" cy="6" r="4.5" fill="#f19a8b"/>
        <circle cx="-6" cy="0" r="4.5" fill="#f19a8b"/>
        <circle cx="0" cy="0" r="3.5" fill="#f4b63c"/>
      </g>`,
  },

  // ---- DAN: farmář s velkým kloboukem (kostkovaná košile, stéblo v puse) ----
  dan: {
    name: "Dan",
    role: "farmář",
    svg: `
      <!-- kostkovaná červená košile -->
      ${body("#b5402f")}
      <path d="M36 102 V140 M52 97 V140 M68 97 V140 M84 102 V140" stroke="#8e2f22" stroke-width="4"/>
      <path d="M22 116 H98 M20 130 H100" stroke="#8e2f22" stroke-width="4"/>
      <path d="M50 97 L60 110 L70 97" fill="#fbf3e2"/>
      ${face}
      <!-- krátké vlasy po stranách -->
      <path d="M32 58 Q32 44 40 42 L40 60 Z M88 58 Q88 44 80 42 L80 60 Z" fill="#7a5534"/>
      <!-- knírek a stéblo -->
      <path d="M52 72 Q56 69 60 72 Q64 69 68 72" stroke="#7a5534" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M66 77 L84 70" stroke="#e8c36a" stroke-width="2.5" stroke-linecap="round"/>
      <!-- velký slaměný klobouk -->
      <ellipse cx="60" cy="42" rx="50" ry="10" fill="#d9a55b"/>
      <path d="M36 42 Q36 12 60 12 Q84 12 84 42 Z" fill="#e8bd73"/>
      <rect x="36" y="32" width="48" height="8" fill="#7a5534"/>
      <ellipse cx="60" cy="42" rx="50" ry="10" fill="none" stroke="#b8863f" stroke-width="2"/>`,
  },
};

// Vrátí celé SVG postavičky; "faceOnly" = výřez jen hlavy (pro malou ikonku)
function characterSVG(id, faceOnly = false) {
  const viewBox = faceOnly ? "18 8 84 92" : "0 0 120 140";
  return `<svg viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${CHARACTERS[id].svg}</svg>`;
}
