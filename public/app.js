// ===== 1) DATA =====
// Vejce máme jako objekt "den: počet", např. { "2026-12-04": 5 }.
// Pravda je v databázi na Cloudflare (přes /api/eggs), společná pro všechny.
// Do localStorage si dáváme jen KOPII, aby appka hned něco ukázala
// i bez signálu, než přijdou čerstvá data.
const CACHE_KEY = "slepice-vejce";
let eggs = JSON.parse(localStorage.getItem(CACHE_KEY)) || {};

function remember(days) {
  eggs = days;
  localStorage.setItem(CACHE_KEY, JSON.stringify(eggs));
  render();
}

// Stáhne aktuální stav z databáze
async function loadEggs() {
  try {
    const res = await fetch("/api/eggs");
    if (!res.ok) throw new Error(res.status);
    remember((await res.json()).days);
  } catch {
    showOffline();
  }
}

// Pošle +1 nebo -1 do databáze a převezme nový stav
async function sendEgg(delta) {
  try {
    const res = await fetch("/api/eggs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ day: dayKey(), delta, who: profile }),
    });
    if (!res.ok) throw new Error(res.status);
    remember((await res.json()).days);
  } catch {
    showOffline();
    loadEggs(); // vrátíme čísla na skutečný stav
  }
}

function showOffline() {
  messageEl.textContent = "Kdák, nejde internet 📵 Zkus to za chvilku.";
}

// Dnešní datum ve tvaru 2026-12-04 (podle místního času)
function dayKey(date = new Date()) {
  return date.toLocaleDateString("sv-SE");
}

// ===== 2) PRVKY ZE STRÁNKY =====
// Najdeme si prvky z index.html podle jejich id
const todayEl = document.getElementById("today-count");
const totalEl = document.getElementById("total-count");
const weekEl = document.getElementById("week-count");
const messageEl = document.getElementById("message");
const chartEl = document.getElementById("chart");
const btnAdd = document.getElementById("btn-add");
const btnUndo = document.getElementById("btn-undo");

// ===== PROFIL: kdo drží tenhle telefon =====
// Uloží se do telefonu, takže se appka ptá jen poprvé.
const PROFILE_KEY = "slepice-profil";
let profile = localStorage.getItem(PROFILE_KEY); // "monca" | "emilka" | "dan" | null
const GREETING = { monca: "Ahoj Mončo! 👋", emilka: "Ahoj Emilko! 👋", dan: "Ahoj Dane! 👋" };

const welcomeEl = document.getElementById("welcome");
const pickEl = document.getElementById("pick");
const btnProfile = document.getElementById("btn-profile");

function showWelcome() {
  // Pro každou postavičku jedno tlačítko s obrázkem, jménem a rolí
  pickEl.innerHTML = Object.entries(CHARACTERS).map(([id, c]) => `
    <button data-id="${id}" class="${id === profile ? "is-me" : ""}">
      ${characterSVG(id)}
      <strong>${c.name}</strong>
    </button>
  `).join("");
  welcomeEl.hidden = false;
}

// Jeden posluchač na celý výběr: zjistí, na které tlačítko se ťuklo
pickEl.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  profile = button.dataset.id;
  localStorage.setItem(PROFILE_KEY, profile);
  welcomeEl.hidden = true;
  updateProfileButton();
  messageEl.textContent = GREETING[profile];
});

function updateProfileButton() {
  btnProfile.innerHTML = profile ? characterSVG(profile, true) : "❔";
}
btnProfile.addEventListener("click", showWelcome);

// ===== 3) VTIPNÉ HLÁŠKY podle dnešního počtu =====
function messageFor(count) {
  if (count === 0) return "Holky se teprve rozcvičujou…";
  if (count < 4) return "Dobrý začátek, kdák! 🐣";
  if (count < 8) return "Kurník jede na plný výkon 💪";
  if (count < 12) return "To je ale snůška! 🌾";
  if (count === 12) return "Všech 12 holek makalo! 🏆";
  return "Víc vajec než slepic?! Někdo podvádí 🕵️";
}

// ===== 4) VYKRESLENÍ: přepíše čísla a graf podle dat =====
function render() {
  const today = eggs[dayKey()] || 0;
  const total = Object.values(eggs).reduce((sum, n) => sum + n, 0);

  // Posledních 7 dní (od nejstaršího po dnešek)
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    week.push({ date: d, count: eggs[dayKey(d)] || 0 });
  }
  const weekTotal = week.reduce((sum, day) => sum + day.count, 0);
  const max = Math.max(12, ...week.map((day) => day.count));

  todayEl.textContent = today;
  renderBasket(today);
  totalEl.textContent = total;
  weekEl.textContent = weekTotal;
  messageEl.textContent = messageFor(today);

  // Graf: pro každý den jeden sloupeček
  chartEl.innerHTML = week.map((day, i) => `
    <div class="bar-wrap ${i === 6 ? "is-today" : ""}">
      <span class="bar-value">${day.count}</span>
      <div class="bar" style="height:${(day.count / max) * 100}%"></div>
      <span>${day.date.toLocaleDateString("cs-CZ", { weekday: "short" })}</span>
    </div>
  `).join("");
}

// ===== KOŠÍK: 12 míst na vejce (6 vpředu, 6 vzadu) =====
const basketEl = document.getElementById("basket");
let basketShown = 0; // kolik vajec bylo v košíku minule (kvůli animaci nového)

// Pozice vajec: nejdřív přední řada, pak zadní
const SLOTS = [
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ x: 30 + i * 22, y: 46 })),
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ x: 41 + i * 22, y: 34 })),
];

function renderBasket(count) {
  const egg = (slot, i) => {
    const filled = i < count;
    const isNew = filled && i >= basketShown;   // právě přibylo → spadne shora
    const color = i % 3 === 1 ? "#ecd0a8" : "#fffaf0"; // trochu hnědých vajec
    return filled
      ? `<ellipse class="${isNew ? "new-egg" : ""}" cx="${slot.x}" cy="${slot.y}" rx="9" ry="12"
           fill="${color}" stroke="#c9ab80" stroke-width="1.5"/>`
      : `<ellipse cx="${slot.x}" cy="${slot.y}" rx="9" ry="12"
           fill="none" stroke="rgba(122,85,52,.3)" stroke-width="1.5" stroke-dasharray="3 3"/>`;
  };
  // Zadní řadu kreslíme dřív, aby ji přední překryla
  const back = SLOTS.slice(6).map((s, i) => egg(s, i + 6)).join("");
  const front = SLOTS.slice(0, 6).map((s, i) => egg(s, i)).join("");
  const extra = count > 12
    ? `<circle cx="156" cy="20" r="15" fill="#b5402f"/>
       <text x="156" y="25" text-anchor="middle" font-size="14" font-weight="bold" fill="#fff">+${count - 12}</text>`
    : "";

  basketEl.innerHTML = `
    <svg viewBox="0 0 170 100" aria-label="Košík: ${count} vajec">
      <path d="M28 52 Q85 -10 142 52" stroke="#7a5534" stroke-width="6" fill="none"/>
      ${back}${front}
      <path d="M8 54 H162 L148 98 H22 Z" fill="#c8954b"/>
      <path d="M14 68 H156 M18 82 H152" stroke="#a47a50" stroke-width="3"/>
      <path d="M40 54 V98 M65 54 V98 M90 54 V98 M115 54 V98 M138 54 V98" stroke="#b8863f" stroke-width="2"/>
      <rect x="5" y="48" width="160" height="10" rx="5" fill="#a47a50"/>
      ${extra}
    </svg>`;
  basketShown = count;
}

// ===== SLEPICE REAGUJE na každé vejce =====
const henEl = document.getElementById("hen");
const bubbleEl = document.getElementById("bubble");
const PHRASES = [
  "Kdák!", "To jsem byla já!", "Ještě jedno?", "Kdo-kdák! 🎶", "Čerstvé!",
  "Nemáš červíka?", "Dneska makám!", "Pro tebe!", "Bio kvalita 🌿", "Kdák kdák!",
];
let bubbleTimer;

function henReact() {
  henEl.classList.remove("jump");
  void henEl.offsetWidth;          // restart animace
  henEl.classList.add("jump");
  bubbleEl.textContent = PHRASES[Math.floor(Math.random() * PHRASES.length)];
  bubbleEl.hidden = false;
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => (bubbleEl.hidden = true), 1400);
}

// ===== NEBE PODLE DENNÍ DOBY =====
function updateSky() {
  const h = new Date().getHours() + new Date().getMinutes() / 60;
  const phase = h >= 5 && h < 8 ? "dawn"
    : h >= 8 && h < 18 ? "day"
    : h >= 18 && h < 21 ? "dusk"
    : "night";
  document.body.className = phase;
}
updateSky();
setInterval(updateSky, 60000);

// ===== 5) KLIKÁNÍ =====
// Číslo změníme hned (ať appka působí rychle) a pak pošleme do databáze.
// Odpověď z databáze stav případně opraví.
btnAdd.addEventListener("click", (event) => {
  const key = dayKey();
  eggs[key] = (eggs[key] || 0) + 1;
  render();
  bounceNumber();
  flyEgg(event.clientX, event.clientY);
  henReact();

  // Desáté vejce dne = oslava, jinak běžný zvuk
  if (eggs[key] === 10) {
    playCelebrationSound();
    eggShower();
  } else {
    playEggSound();
  }
  sendEgg(1);
});

btnUndo.addEventListener("click", () => {
  const key = dayKey();
  if (!eggs[key]) return;          // pod nulu nejdeme
  eggs[key] -= 1;
  render();
  sendEgg(-1);
});

// ===== 6) ANIMACE =====
function bounceNumber() {
  todayEl.classList.remove("pop");
  void todayEl.offsetWidth;        // trik: restartuje animaci
  todayEl.classList.add("pop");
}

function flyEgg(x, y) {
  const egg = document.createElement("div");
  egg.className = "flying-egg";
  egg.textContent = "🥚";
  egg.style.left = x - 16 + "px";
  egg.style.top = y - 16 + "px";
  document.body.appendChild(egg);
  setTimeout(() => egg.remove(), 900);
}

// Oslava: 10 vajíček vyletí z různých míst obrazovky
function eggShower() {
  for (let i = 0; i < 10; i++) {
    setTimeout(() => {
      flyEgg(Math.random() * window.innerWidth, window.innerHeight * (0.5 + Math.random() * 0.4));
    }, i * 90);
  }
}

// Tlačítko 🔊 / 🔇
const btnSound = document.getElementById("btn-sound");
function updateSoundButton() {
  btnSound.textContent = muted ? "🔇" : "🔊";
  btnSound.setAttribute("aria-label", muted ? "Zapnout zvuk" : "Vypnout zvuk");
}
btnSound.addEventListener("click", () => {
  toggleMute();
  updateSoundButton();
});
updateSoundButton();

// Hned po načtení: ukážeme kopii a stáhneme čerstvá data
render();
loadEggs();
updateProfileButton();
if (!profile) showWelcome();   // poprvé: „Kdo jsi?“

// Když se appka znovu otevře (přepnutí z jiné appky), načteme novinky,
// třeba vejce, která mezitím zapsala teta
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) loadEggs();
});
// A pro jistotu každých 30 vteřin
setInterval(loadEggs, 30000);

// ===== 7) PWA: zaregistrujeme service worker (sw.js) =====
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
