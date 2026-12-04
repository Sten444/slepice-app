// ===== 1) DATA =====
// Vejce ukládáme jako objekt "den: počet", např. { "2026-12-04": 5 }.
// localStorage je malá paměť v prohlížeči: přežije zavření appky,
// ale je jen v TOMHLE telefonu. Ve fázi 3 ji nahradíme databází.
const STORAGE_KEY = "slepice-vejce";
let eggs = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(eggs));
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

// ===== 5) KLIKÁNÍ =====
btnAdd.addEventListener("click", (event) => {
  const key = dayKey();
  eggs[key] = (eggs[key] || 0) + 1;
  save();
  render();
  bounceNumber();
  flyEgg(event.clientX, event.clientY);
});

btnUndo.addEventListener("click", () => {
  const key = dayKey();
  if (!eggs[key]) return;          // pod nulu nejdeme
  eggs[key] -= 1;
  save();
  render();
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

// Hned po načtení stránky všechno vykreslíme
render();

// ===== 7) PWA: zaregistrujeme service worker (sw.js) =====
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
