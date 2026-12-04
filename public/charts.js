// ===== GRAFY =====
// Všechno se počítá z state.days ({ "2026-12-04": 5, ... }) přímo v telefonu.
// Grafy kreslíme sami jako SVG, bez knihoven, ať je vidět, jak to funguje.

let stockRange = 365;                 // vybraný rozsah: 7 / 30 / 90 / 365 dní
const MONTHS = ["led", "úno", "bře", "dub", "kvě", "čvn", "čvc", "srp", "zář", "říj", "lis", "pro"];
const WEEKDAYS = ["po", "út", "st", "čt", "pá", "so", "ne"];

// Pomocník: den posunutý o n dní zpátky → "2026-12-04"
function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return dayKey(d);
}
const fmtNum = (n) => n.toLocaleString("cs-CZ", { maximumFractionDigits: 1 });
const fmtDay = (key) => new Date(key).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric" });

function renderCharts() {
  renderTiles();
  renderStock();
  renderMonths();
  renderWeekdays();
  renderPeople();
}

// ---- 4 rychlá čísla nahoře ----
function renderTiles() {
  const entries = Object.entries(state.days);
  const total = entries.reduce((s, [, n]) => s + n, 0);
  const first = entries.map(([d]) => d).sort()[0];
  const daysSince = first ? Math.round((new Date(dayKey()) - new Date(first)) / 864e5) + 1 : 0;
  const thisMonth = entries.filter(([d]) => d.startsWith(dayKey().slice(0, 7))).reduce((s, [, n]) => s + n, 0);
  const best = state.stats.record;

  const tile = (label, value, sub = "") =>
    `<div class="card tile"><p class="label">${label}</p><p class="stat-number">${value}</p><small>${sub}</small></div>`;
  document.getElementById("tiles").innerHTML =
    tile("Celkem", fmtNum(total)) +
    tile("Průměr za den", daysSince ? fmtNum(total / daysSince) : 0, daysSince ? `za ${daysSince} dní` : "") +
    tile("Tento měsíc", fmtNum(thisMonth)) +
    tile("Nejlepší den", best ? best.count : 0, best ? fmtDay(best.day) : "");
}

// ---- VELKÝ GRAF „JAKO AKCIE“ ----
// Čára = vejce za den (u delších rozsahů 7denní průměr, ať je čára hladká jako u burzy).
// Nahoře: součet za období a změna proti předchozímu stejně dlouhému období (▲ zeleně / ▼ červeně).
function renderStock() {
  const n = stockRange;
  const raw = [];
  for (let i = n - 1; i >= 0; i--) raw.push({ day: daysAgo(i), v: state.days[daysAgo(i)] || 0 });

  const smooth = n >= 90;
  const points = raw.map((p, i) => {
    if (!smooth) return { ...p, y: p.v };
    // klouzavý průměr: průměr tohoto dne a 6 dní před ním
    let sum = 0, cnt = 0;
    for (let k = 0; k < 7; k++) {
      const key = daysAgo(n - 1 - i + k);
      sum += state.days[key] || 0;
      cnt++;
    }
    return { ...p, y: sum / cnt };
  });

  const sum = raw.reduce((s, p) => s + p.v, 0);
  let prev = 0;
  for (let i = n; i < 2 * n; i++) prev += state.days[daysAgo(i)] || 0;
  const change = prev ? ((sum - prev) / prev) * 100 : null;
  const up = change === null || change >= 0;

  document.getElementById("stock-value").textContent = `${fmtNum(sum)} vajec`;
  const changeEl = document.getElementById("stock-change");
  changeEl.className = "stock-change " + (up ? "up" : "down");
  changeEl.textContent = change === null
    ? "nové období"
    : `${up ? "▲" : "▼"} ${up ? "+" : ""}${fmtNum(change)} % proti předchozímu období`;

  // Souřadnice: šířka 340, výška 160
  const W = 340, H = 160, top = 10, bottom = 140;
  const max = Math.max(1, ...points.map((p) => p.y)) * 1.15;
  const x = (i) => (n === 1 ? W / 2 : (i / (n - 1)) * W);
  const y = (v) => bottom - (v / max) * (bottom - top);

  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.y).toFixed(1)}`).join(" ");
  const area = `${line} L${W} ${bottom} L0 ${bottom} Z`;
  const color = up ? "#3ddc84" : "#ff5c5c";
  const grid = [0.25, 0.5, 0.75].map((f) => {
    const gy = bottom - f * (bottom - top);
    return `<line x1="0" x2="${W}" y1="${gy}" y2="${gy}" class="grid"/>
            <text x="${W - 2}" y="${gy - 3}" class="axis" text-anchor="end">${fmtNum((max * f))}</text>`;
  }).join("");
  const labels = [0, Math.floor((n - 1) / 2), n - 1].map((i) =>
    `<text x="${x(i)}" y="${H - 4}" class="axis" text-anchor="${i === 0 ? "start" : i === n - 1 ? "end" : "middle"}">${fmtDay(points[i].day)}</text>`).join("");

  const chartEl = document.getElementById("stock-chart");
  chartEl.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}">
      <defs>
        <linearGradient id="stock-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="${color}" stop-opacity="0.45"/>
          <stop offset="1" stop-color="${color}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${grid}
      <path d="${area}" fill="url(#stock-fill)"/>
      <path d="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>
      ${labels}
      <line id="scrub-line" y1="${top}" y2="${bottom}" class="scrub" visibility="hidden"/>
      <circle id="scrub-dot" r="4.5" fill="${color}" stroke="#fff" stroke-width="2" visibility="hidden"/>
    </svg>`;

  // Posuvník: prst/myš po grafu ukáže den a hodnotu (jako v aplikaci na akcie)
  const svg = chartEl.querySelector("svg");
  const tip = document.getElementById("stock-tip");
  const lineEl = svg.getElementById("scrub-line");
  const dotEl = svg.getElementById("scrub-dot");
  const scrub = (event) => {
    const rect = svg.getBoundingClientRect();
    const i = Math.round(((event.clientX - rect.left) / rect.width) * (n - 1));
    const p = points[Math.max(0, Math.min(n - 1, i))];
    const px = x(points.indexOf(p));
    lineEl.setAttribute("x1", px); lineEl.setAttribute("x2", px);
    dotEl.setAttribute("cx", px); dotEl.setAttribute("cy", y(p.y));
    lineEl.setAttribute("visibility", "visible");
    dotEl.setAttribute("visibility", "visible");
    tip.textContent = `${new Date(p.day).toLocaleDateString("cs-CZ")}: ${p.v} vajec` +
      (smooth ? ` · 7denní průměr ${fmtNum(p.y)}` : "");
  };
  svg.addEventListener("pointerdown", scrub);
  svg.addEventListener("pointermove", scrub);
  svg.addEventListener("pointerleave", () => {
    lineEl.setAttribute("visibility", "hidden");
    dotEl.setAttribute("visibility", "hidden");
    tip.textContent = "Přejeď prstem po grafu 👆";
  });
}

// Přepínač rozsahu 1T / 1M / 3M / 1R
document.getElementById("ranges").addEventListener("click", (event) => {
  const b = event.target.closest("button");
  if (!b) return;
  stockRange = Number(b.dataset.range);
  document.querySelectorAll("#ranges button").forEach((x) => x.classList.toggle("is-active", x === b));
  renderStock();
});

// ---- Sloupcový graf (stejný vzhled jako týden na hlavní stránce) ----
function bars(el, items, highlight) {
  const max = Math.max(1, ...items.map((it) => it.value));
  el.innerHTML = items.map((it, i) => `
    <div class="bar-wrap ${i === highlight ? "is-today" : ""}">
      <span class="bar-value">${fmtNum(it.value)}</span>
      <div class="bar" style="height:${(it.value / max) * 100}%"></div>
      <span>${it.label}</span>
    </div>`).join("");
}

// ---- Letos po měsících ----
function renderMonths() {
  const year = dayKey().slice(0, 4);
  const sums = Array(12).fill(0);
  for (const [d, n] of Object.entries(state.days)) {
    if (d.startsWith(year)) sums[Number(d.slice(5, 7)) - 1] += n;
  }
  bars(document.getElementById("chart-months"),
    sums.map((value, i) => ({ value, label: MONTHS[i] })), new Date().getMonth());
}

// ---- Průměr podle dne v týdnu (od prvního vejce, počítají se i dny s nulou) ----
function renderWeekdays() {
  const keys = Object.keys(state.days).sort();
  const sums = Array(7).fill(0), counts = Array(7).fill(0);
  if (keys.length) {
    const d = new Date(keys[0]);
    const end = new Date(dayKey());
    while (d <= end) {
      const wd = (d.getDay() + 6) % 7;        // pondělí = 0
      sums[wd] += state.days[dayKey(d)] || 0;
      counts[wd]++;
      d.setDate(d.getDate() + 1);
    }
  }
  bars(document.getElementById("chart-weekdays"),
    sums.map((s, i) => ({ value: counts[i] ? s / counts[i] : 0, label: WEEKDAYS[i] })),
    (new Date().getDay() + 6) % 7);
}

// ---- Kdo zapsal kolik: vodorovné pruhy s obličejem ----
function renderPeople() {
  const board = state.stats.board || {};
  const people = Object.keys(CHARACTERS).map((p) => ({ p, n: board[p] || 0 })).sort((a, b) => b.n - a.n);
  const max = Math.max(1, ...people.map((x) => x.n));
  document.getElementById("chart-people").innerHTML = people.map(({ p, n }) => `
    <div class="hbar">
      <span class="mini-face">${characterSVG(p, true)}</span>
      <span class="hbar-name">${CHARACTERS[p].name}</span>
      <span class="hbar-track"><span style="width:${(n / max) * 100}%"></span></span>
      <b>${n}</b>
    </div>`).join("");
}
