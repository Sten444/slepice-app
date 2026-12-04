// ===== 1) DATA =====
// Vejce máme jako objekt "den: počet", např. { "2026-12-04": 5 }.
// Pravda je v databázi na Cloudflare (přes /api/eggs), společná pro všechny.
// Do localStorage si dáváme jen KOPII, aby appka hned něco ukázala
// i bez signálu, než přijdou čerstvá data.
// Server posílá celý „stav“: { days, achievements, stats }
const CACHE_KEY = "slepice-stav";
let state = JSON.parse(localStorage.getItem(CACHE_KEY)) ||
  { days: {}, achievements: [], stats: { record: null, board: {} } };
let eggs = state.days;

// Ťuknutí, která server ještě nepotvrdil: { "2026-12-04": 3 }.
// Přičítají se k číslům ze serveru, takže při rychlém klikání číslo neposkakuje zpátky.
const pending = {};
// Fronta: požadavky na server jdou jeden po druhém, ve stejném pořadí jako ťuknutí
let queue = Promise.resolve();
const enqueue = (job) => (queue = queue.then(job, job));

function remember(newState) {
  localStorage.setItem(CACHE_KEY, JSON.stringify(newState));
  state = newState;
  eggs = state.days;
  for (const [day, n] of Object.entries(pending)) {
    if (n) eggs[day] = Math.max(0, (eggs[day] || 0) + n);
  }
  render();
  checkNewAchievements();
  // čerstvá data ze serveru: settings.js se podívá, jestli nechybí úvodní otázky
  if (typeof afterState === "function") afterState();
}

// Stáhne aktuální stav z databáze
function loadEggs() {
  return enqueue(fetchState);
}
async function fetchState() {
  try {
    const res = await fetch("/api/eggs");
    if (!res.ok) throw new Error(res.status);
    remember(await res.json());
  } catch {
    showOffline();
  }
}

// Pošle +1 nebo -1 do databáze a převezme nový stav
// (číslo na obrazovce už je změněné, tady se jen zařadí do fronty)
function sendEgg(delta) {
  const day = dayKey();
  pending[day] = (pending[day] || 0) + delta;
  enqueue(async () => {
    try {
      const res = await fetch("/api/eggs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day, delta, who: profile }),
      });
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      pending[day] -= delta;           // server to potvrdil
      remember(data);
    } catch {
      pending[day] -= delta;           // nepovedlo se: vrátíme čísla na skutečný stav
      showOffline();
      await fetchState();
    }
  });
}

function showOffline() {
  messageEl.textContent = "Kdák, nejde internet. Zkus to za chvilku.";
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
const GREETING = { monca: "Ahoj Mončo!", emilka: "Ahoj Emilko!", dan: "Ahoj Dane!" };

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
  playToggleSound();
  updateProfileButton();
  messageEl.textContent = GREETING[profile];
  if (typeof afterState === "function") afterState();
});

function updateProfileButton() {
  btnProfile.innerHTML = profile ? characterSVG(profile, true) : "?";
}
btnProfile.addEventListener("click", showWelcome);

// ===== 3) VTIPNÉ HLÁŠKY podle dnešního počtu =====
function messageFor(count) {
  if (count === 0) return "Holky se teprve rozcvičujou…";
  if (count < 4) return "Dobrý začátek, kdák!";
  if (count < 8) return "Kurník jede na plný výkon!";
  if (count < 12) return "To je ale snůška!";
  if (count === 12) return "Všech 12 holek makalo!";
  return "Víc vajec než slepic?! Někdo podvádí.";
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
  renderGoal(total);
  // kurník je v souboru coop.js, který se načítá až po app.js
  if (typeof renderCoop === "function") renderCoop(state.coop);
  if (typeof renderSalesVisibility === "function") renderSalesVisibility();
  if (typeof renderCurrentPage === "function") renderCurrentPage();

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
  // Plné místo = kresba vejce (každé třetí hnědé), prázdné = čárkovaný obrys
  const egg = (slot, i) => {
    if (i >= count) {
      return `<ellipse cx="${slot.x}" cy="${slot.y}" rx="9" ry="12"
        fill="none" stroke="rgba(122,85,52,.3)" stroke-width="1.5" stroke-dasharray="3 3"/>`;
    }
    const isNew = i >= basketShown;   // právě přibylo → spadne shora
    return `<use href="#${i % 3 === 1 ? "egg-brown" : "egg"}" class="${isNew ? "new-egg" : ""}"
      x="${slot.x - 10}" y="${slot.y - 13}" width="20" height="26"/>`;
  };
  // Zadní řadu kreslíme dřív, aby ji přední překryla
  const back = SLOTS.slice(6).map((s, i) => egg(s, i + 6)).join("");
  const front = SLOTS.slice(0, 6).map((s, i) => egg(s, i)).join("");
  const extra = count > 12
    ? `<circle cx="156" cy="20" r="15" fill="#b5402f" stroke="#fffaf0" stroke-width="2.5"/>
       <text x="156" y="25" text-anchor="middle" font-size="14" font-weight="bold" fill="#fff">+${count - 12}</text>`
    : "";

  basketEl.innerHTML = `
    <svg viewBox="0 0 170 104" aria-label="Košík: ${count} vajec">
      <ellipse cx="85" cy="99" rx="72" ry="4.5" fill="#7a5534" opacity=".15"/>
      <!-- ucho: tmavý prut a světlejší oplétání -->
      <path d="M26 54 Q85 -14 144 54" stroke="#8a5623" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M26 54 Q85 -14 144 54" stroke="#d39a52" stroke-width="3" fill="none" stroke-dasharray="5 4"/>
      ${back}${front}
      <!-- tělo košíku: barva, proutěné pletivo a stín na pravé straně -->
      <path d="M8 54 H162 L148 97 Q85 102 22 97 Z" fill="url(#g-wicker)"/>
      <path d="M8 54 H162 L148 97 Q85 102 22 97 Z" fill="url(#p-weave)"/>
      <path d="M124 54 H162 L148 97 Q138 98.5 128 99 Z" fill="#5a3311" opacity=".14"/>
      <!-- okraj: spletený věnec -->
      <rect x="4" y="47" width="162" height="12" rx="6" fill="#b97a36"/>
      <path d="M10 53 H160" stroke="#7d4b1d" stroke-width="7" stroke-dasharray="3.5 4" opacity=".4"/>
      <path d="M12 49.6 H158" stroke="#f3c47e" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>
      ${extra}
    </svg>`;
  basketShown = count;
}

// ===== SLEPICE REAGUJE na každé vejce =====
const henEl = document.getElementById("hen");
const bubbleEl = document.getElementById("bubble");
const PHRASES = [
  "Kdák!", "To jsem byla já!", "Ještě jedno?", "Kdo-kdák!", "Čerstvé!",
  "Nemáš červíka?", "Dneska makám!", "Pro tebe!", "Bio kvalita!", "Kdák kdák!",
];
let bubbleTimer;

function henReact(dance = false) {
  henEl.classList.remove("jump");
  void henEl.offsetWidth;          // restart animace
  henEl.classList.add("jump");
  if (dance) return;               // při písničce jen poskočí, text řídí písnička
  bubbleEl.textContent = PHRASES[Math.floor(Math.random() * PHRASES.length)];
  bubbleEl.hidden = false;
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => (bubbleEl.hidden = true), 1400);
}

// ===== EASTER EGG: ťukni na slepici a ona řekne KVOK =====
// Poprvé to navíc odemkne tajný odznak „Kvok!“ (zapisuje ho server).
const KVOK = ["Kvok!", "Kvo-kvok!", "KVÓÓÓK!", "Neštípej!", "Lechtá to!", "Kvok kvok?"];
henEl.addEventListener("click", async () => {
  playKvokSound();
  henEl.classList.remove("jump");
  void henEl.offsetWidth;
  henEl.classList.add("jump");
  bubbleEl.textContent = KVOK[Math.floor(Math.random() * KVOK.length)];
  bubbleEl.hidden = false;
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => (bubbleEl.hidden = true), 1400);

  findSecret("kvok");
});

// Objevený easter egg: server zapíše tajný odznak (jen poprvé pro každého)
async function findSecret(id) {
  if (!profile || state.achievements.some((a) => a.id === `${id}:${profile}`)) return;
  try {
    const res = await fetch("/api/secret", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, who: profile }),
    });
    if (res.ok) remember(await res.json());
  } catch { /* bez internetu nevadí, zkusí se to příště */ }
}

// ===== EASTER EGG 2: tajná nota vyřezaná do cedule =====
// Zahraje celou sloku a slepice k tomu „zpívá“ v bublině.
const LYRICS = [
  [0, "Starý farmář farmu měl…"], [3.6, "ijá ijá jó!"],
  [4.6, "A na farmě slepice měl…"], [8.0, "ijá ijá jó!"],
  [9.0, "Tady kvok kvok…"], [10.4, "…tam kvok kvok!"],
  [11.8, "Starý farmář farmu měl…"], [15.2, "IJÁ IJÁ JÓ!"],
];
let songPlaying = false;
document.getElementById("secret-note").addEventListener("click", (e) => {
  e.stopPropagation();
  if (songPlaying) return;
  const length = playSecretSong();
  if (!length) { bubbleEl.textContent = "Zapni si zvuk!"; bubbleEl.hidden = false; return; }
  songPlaying = true;
  clearTimeout(bubbleTimer);
  for (const [at, text] of LYRICS) {
    setTimeout(() => { bubbleEl.textContent = text; bubbleEl.hidden = false; henReact(true); }, at * 1000);
  }
  setTimeout(() => { bubbleEl.hidden = true; songPlaying = false; }, length * 1000 + 600);
  findSecret("nota");
});

// Jemné „tik“ pro tlačítka, která nemají vlastní zvuk
document.addEventListener("click", (e) => {
  if (e.target.closest(".tab, #btn-settings, #btn-profile, #btn-coop, #coop-cancel, #settings-done, #place-go, .chips button, .stepper button")) {
    playTapSound();
  }
});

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

  // Nový rekord = dnes o jedno víc, než byl dosavadní nejlepší den
  const best = state.stats.record;
  const newRecord = best && best.day !== key && eggs[key] === best.count + 1;

  // Každé vejce zahraje o tón vyšší kalimbu (až do 12.).
  // 12. vejce (plný košík) = cinknutí a déšť vajíček, rekord = déšť vajíček.
  playEggSound(eggs[key]);
  if (eggs[key] === 12) playSparkle();
  if (eggs[key] === 12 || newRecord) eggShower();
  if (eggs[key] === 12) bubbleEl.textContent = "Plný košík!";
  lastEggTap = Date.now();
  if (newRecord) messageEl.textContent = `Nový rekord! ${eggs[key]} vajec za den!`;
  sendEgg(1);
});

btnUndo.addEventListener("click", () => {
  const key = dayKey();
  if (!eggs[key]) return;          // pod nulu nejdeme
  eggs[key] -= 1;
  playUndoSound();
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
  egg.innerHTML = eggSVG(Math.random() < 0.35);
  egg.style.left = x - 14 + "px";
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

// ===== ACHIEVEMENTY V APPCE =====
// Lišta „do dalšího odznaku“
const goalText = document.getElementById("goal-text");
const goalFill = document.getElementById("goal-fill");
function renderGoal(total) {
  const next = nextMilestone(total);
  if (!next) {
    goalText.textContent = "Všechny milníky splněny. Legendy!";
    goalFill.style.width = "100%";
    return;
  }
  goalText.textContent = `${next.name}: zbývá ${next.left} ${next.left === 1 ? "vejce" : next.left < 5 ? "vejce" : "vajec"}`;
  goalFill.style.width = `${Math.round(next.progress * 100)}%`;
}

// ===== ZÁLOŽKY: Vejce / Grafy / Síň slávy =====
// Všechny „stránky“ jsou v jednom HTML. Záložka jen jednu ukáže a ostatní schová.
let currentPage = "home";

// dir = odkud nová stránka přijede: "left" / "right" (při swipu), jinak bez animace
function showPage(name, dir) {
  currentPage = name;
  document.querySelectorAll(".page").forEach((p) => {
    p.hidden = p.dataset.page !== name;
    p.classList.remove("slide-left", "slide-right");
    if (!p.hidden && dir) {
      void p.offsetWidth;            // restart animace
      p.classList.add("slide-" + dir);
    }
  });
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("is-active", t.dataset.page === name));
  renderCurrentPage();
  window.scrollTo(0, 0);
}

// Překreslí jen stránku, která je vidět (grafy a síň slávy se nepočítají zbytečně)
function renderCurrentPage() {
  renderPage(currentPage);
}
// Nakreslí obsah jedné stránky (i té, která teprve vyjíždí při swipu)
function renderPage(page) {
  if (page === "hall") document.getElementById("hall-body").innerHTML = renderHall(state);
  // (lišta „do dalšího odznaku“ je nahoře v Síni slávy, renderGoal ji aktualizuje)
  if (page === "charts" && typeof renderCharts === "function") renderCharts();
  if (page === "sales" && typeof renderSales === "function") renderSales();
}

document.querySelectorAll(".tab").forEach((tab) =>
  tab.addEventListener("click", () => showPage(tab.dataset.page)));

// ===== SWIPE: stránka jede přímo pod prstem =====
// Při tažení do strany se aktuální stránka posouvá s prstem a vedle ní
// vyjíždí sousední. Po puštění: když je táhnutí dost dlouhé NEBO rychlé
// (švih), stránka plynule dojede, jinak se pružně vrátí zpátky.
// Swipe se nepočítá v grafu (tam se jezdí po čarách), v políčkách a v oknech.
const GAP = 24;                        // mezera mezi stránkami při tažení
let drag = null;
const pageEl = (name) => document.querySelector(`.page[data-page="${name}"]`);
const pageOrder = () => [...document.querySelectorAll(".tab")].filter((t) => !t.hidden).map((t) => t.dataset.page);

function placePages(dx, animate) {
  const { cur, next, dir, width } = drag;
  const move = (el, x) => {
    el.style.transition = animate ? "transform 0.32s cubic-bezier(.2, .9, .25, 1)" : "none";
    el.style.transform = `translateX(${x}px)`;
  };
  move(cur, dx);
  if (next) move(next, dx + dir * (width + GAP));
}

function clearDrag() {
  for (const el of document.querySelectorAll(".page")) {
    el.style.transform = el.style.transition = el.style.position = el.style.top = el.style.left = el.style.width = "";
  }
}

document.addEventListener("touchstart", (e) => {
  if (drag?.settling) return;
  const t = e.touches[0];
  const blocked = e.touches.length > 1 || e.target.closest(".stock-chart, input, textarea, .welcome, .unlock");
  drag = blocked ? null : { x: t.clientX, y: t.clientY, axis: null, dx: 0, samples: [[Date.now(), t.clientX]] };
}, { passive: true });

document.addEventListener("touchmove", (e) => {
  if (!drag || drag.settling) return;
  const t = e.touches[0];
  const dx = t.clientX - drag.x, dy = t.clientY - drag.y;
  // Prvních pár pixelů rozhodne, jestli je to swipe (do strany), nebo scrollování
  if (!drag.axis) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    drag.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    if (drag.axis === "y") { drag = null; return; }
    drag.cur = pageEl(currentPage);
    drag.width = drag.cur.offsetWidth;
  }
  e.preventDefault();                  // při swipu stránka neskroluje nahoru/dolů

  const dir = dx < 0 ? 1 : -1;         // 1 = další stránka, -1 = předchozí
  if (dir !== drag.dir) {
    // změna směru: schováme starou sousední a připravíme novou
    if (drag.next) { drag.next.hidden = true; drag.next.style.transform = ""; }
    const order = pageOrder();
    drag.dir = dir;
    drag.nextName = order[order.indexOf(currentPage) + dir] || null;
    drag.next = drag.nextName ? pageEl(drag.nextName) : null;
    if (drag.next) {
      Object.assign(drag.next.style, {
        position: "absolute", top: drag.cur.offsetTop + "px",
        left: drag.cur.offsetLeft + "px", width: drag.width + "px",
      });
      drag.next.hidden = false;
      drag.next.classList.remove("slide-left", "slide-right");
      renderPage(drag.nextName);
    }
  }
  // na kraji (není kam jet) se stránka jen trochu „pruží“
  drag.dx = drag.next ? dx : dx * 0.25;
  drag.samples.push([Date.now(), t.clientX]);
  if (drag.samples.length > 6) drag.samples.shift();
  placePages(drag.dx, false);
}, { passive: false });

document.addEventListener("touchend", () => {
  if (!drag || drag.axis !== "x" || drag.settling) { drag = null; return; }
  // rychlost švihu z posledních pohybů (pixely za milisekundu)
  const [t0, x0] = drag.samples[0], [t1, x1] = drag.samples[drag.samples.length - 1];
  const speed = (x1 - x0) / Math.max(1, t1 - t0);
  const flick = Math.abs(speed) > 0.35 && Math.sign(speed) === -drag.dir;
  const go = drag.next && (Math.abs(drag.dx) > drag.width * 0.3 || flick);

  drag.settling = true;
  placePages(go ? -drag.dir * (drag.width + GAP) : 0, true);
  const d = drag;
  setTimeout(() => {
    clearDrag();
    if (go) {
      playTapSound();
      showPage(d.nextName);
    } else if (d.next) {
      d.next.hidden = true;
    }
    drag = null;
  }, 330);
}, { passive: true });

// Vyskakovací odznak: ukáže každý achievement, který tenhle telefon ještě neviděl.
// Funguje to i pro cizí: když Emilka něco odemkne, Monča to uvidí při dalším otevření.
const SEEN_KEY = "slepice-videne";
const unlockEl = document.getElementById("unlock");
let popupQueue = [];

function checkNewAchievements() {
  const ids = state.achievements.map((a) => a.id);
  const seenRaw = localStorage.getItem(SEEN_KEY);
  if (seenRaw === null) {
    // úplně první spuštění: staré odznaky nevyskakují, jen si je zapamatujeme
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
    return;
  }
  // Zapomeneme odznaky, které server už nemá (třeba po resetu databáze),
  // jinak by se po resetu znovu získaný odznak neukázal
  const seen = new Set(JSON.parse(seenRaw).filter((id) => ids.includes(id)));
  localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
  for (const a of state.achievements) {
    if (!seen.has(a.id) && !popupQueue.some((q) => q.id === a.id)) popupQueue.push(a);
  }
  if (unlockEl.hidden) showNextPopup();
}

let lastEggTap = 0;
function showNextPopup() {
  if (!unlockEl.hidden) return;    // jeden odznak naráz, další počkají ve frontě
  // když někdo zrovna rychle ťuká vejce, počkáme, až přestane
  // (jinak by mu okno vyskočilo pod prst a omylem ho zavřel)
  if (Date.now() - lastEggTap < 1500) return setTimeout(showNextPopup, 500);
  const a = popupQueue.shift();
  if (!a) return;
  const info = achievementInfo(a.id);
  if (!info) return showNextPopup();
  document.getElementById("unlock-icon").innerHTML = medalSVG(info.id);
  document.getElementById("unlock-name").textContent = info.name + (info.year ? ` ${info.year}` : "");
  document.getElementById("unlock-desc").textContent = info.desc;
  document.getElementById("unlock-who").innerHTML = a.who
    ? `${characterSVG(a.who, true)} <span>${a.who === profile ? "Získáváš ty!" : whoText(a.who)}</span>`
    : "";
  unlockEl.hidden = false;
  playAchievementSound();
  confetti();
  // zapamatovat jako viděný
  const seen = new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"));
  seen.add(a.id);
  localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
}

document.getElementById("unlock-ok").addEventListener("click", () => {
  playKvokSound();
  unlockEl.hidden = true;
  setTimeout(showNextPopup, 250);  // další odznak ve frontě
});

// Konfety: barevné papírky padají z horního okraje
function confetti() {
  const colors = ["#b5402f", "#f4b63c", "#6b8f3a", "#5b9bd5", "#f19a8b", "#fffaf0"];
  for (let i = 0; i < 60; i++) {
    const piece = document.createElement("div");
    piece.className = "confetti";
    piece.style.left = Math.random() * 100 + "vw";
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = Math.random() * 0.6 + "s";
    piece.style.animationDuration = 1.8 + Math.random() * 1.4 + "s";
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 4000);
  }
}

// Zvuk se zapíná a vypíná v Nastavení (settings.js)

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
