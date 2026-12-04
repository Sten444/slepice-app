// ===== PRODEJ VAJEC =====
// Záložka „Prodej“ je vidět jen tehdy, když si hejno prodej zapne v Nastavení.
// Data (state.sales) posílá server, nejnovější prodej je první.

const salesTab = document.querySelector('.tab[data-page="sales"]');
const saleBuyer = document.getElementById("sale-buyer");
const saleCount = document.getElementById("sale-count");
const salePrice = document.getElementById("sale-price");
const saleAdd = document.getElementById("sale-add");
let salePaid = "1";
let salePriceTouched = false;   // když cenu někdo přepíše, už mu ji neměníme

// Ukáže nebo schová záložku podle nastavení
function renderSalesVisibility() {
  const on = state.settings?.sales === "1";
  salesTab.hidden = !on;
  document.querySelector(".tabs").classList.toggle("four", on);
  if (!on && currentPage === "sales") showPage("home");
}

// Peníze hezky česky: 1 250 Kč, 4,50 Kč
const kc = (n) => n.toLocaleString("cs-CZ", { maximumFractionDigits: 2 }) + " Kč";
const pcs = (n) => `${n} ${n === 1 ? "vejce" : n < 5 ? "vejce" : "vajec"}`;

function renderSales() {
  const sales = state.sales || [];
  const year = String(new Date().getFullYear());
  const thisYear = sales.filter((s) => s.day.startsWith(year));
  const sum = (list) => list.reduce((t, s) => t + s.count * s.price, 0);
  const eggsYear = thisYear.reduce((t, s) => t + s.count, 0);
  const debt = sum(sales.filter((s) => !s.paid));
  const avg = eggsYear ? sum(thisYear) / eggsYear : 0;

  const tile = (label, value, sub = "", cls = "") =>
    `<div class="card tile ${cls}"><p class="label">${label}</p><p class="stat-number">${value}</p><small>${sub}</small></div>`;
  document.getElementById("sales-tiles").innerHTML =
    tile("Prodáno letos", eggsYear, eggsYear === 1 ? "vejce" : eggsYear > 1 && eggsYear < 5 ? "vejce" : "vajec") +
    tile("Utrženo letos", kc(sum(thisYear.filter((s) => s.paid)))) +
    tile("Dluží vám", kc(debt), "", debt > 0 ? "is-debt" : "") +
    tile("Průměrná cena", avg ? kc(avg) : "–", "za vejce");

  // Rychlá volba kupce: posledních 6 různých jmen
  const buyers = [...new Set(sales.map((s) => s.buyer))].slice(0, 6);
  document.getElementById("sale-buyers").innerHTML = buyers
    .map((b) => `<button data-buyer="${escapeHtml(b)}">${escapeHtml(b)}</button>`).join("");

  // Cena: předvyplníme poslední použitou
  if (!salePriceTouched && sales.length) salePrice.value = sales[0].price;

  // Dlužníci: součet nezaplacených prodejů pro každého kupce
  const debts = {};
  for (const s of sales.filter((x) => !x.paid)) debts[s.buyer] = (debts[s.buyer] || 0) + s.count * s.price;
  const debtRows = Object.entries(debts).sort((a, b) => b[1] - a[1]);
  document.getElementById("sale-debts").innerHTML = debtRows.length
    ? debtRows.map(([b, amount]) => `
        <div class="debt-row">
          <span><b>${escapeHtml(b)}</b> ${kc(amount)}</span>
          <button class="btn-pay" data-pay="${escapeHtml(b)}">Zaplatil/a</button>
        </div>`).join("")
    : `<p class="empty">Nikdo nic nedluží. Paráda!</p>`;

  // Historie: posledních 15 prodejů
  document.getElementById("sale-history").innerHTML = sales.length
    ? sales.slice(0, 15).map((s) => `
        <div class="sale-row">
          <span class="sale-day">${new Date(s.day).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric" })}</span>
          <span class="sale-what"><b>${escapeHtml(s.buyer)}</b><small>${pcs(s.count)} × ${kc(s.price)}</small></span>
          <span class="sale-sum ${s.paid ? "" : "is-debt"}">${kc(s.count * s.price)}<small>${s.paid ? "zaplaceno" : "dluží"}</small></span>
          <button class="sale-del" data-del="${s.id}" aria-label="Smazat prodej">×</button>
        </div>`).join("")
    : `<p class="empty">Zatím žádný prodej. První zapíšeš nahoře.</p>`;

  updateSaleButton();
}

// Tlačítko ukazuje rovnou, kolik to dělá dohromady
function updateSaleButton() {
  const total = (Number(saleCount.value) || 0) * (Number(salePrice.value) || 0);
  saleAdd.textContent = `Zapsat prodej (${kc(total)})`;
  document.querySelectorAll("#seg-paid button").forEach((b) => b.classList.toggle("is-on", b.dataset.v === salePaid));
}

async function sendSale(data) {
  saleAdd.disabled = true;
  try {
    const res = await fetch("/api/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, who: profile }),
    });
    if (!res.ok) throw new Error(res.status);
    remember(await res.json());
    return true;
  } catch {
    showOffline();
    alert("Nepovedlo se uložit, zkus to za chvilku.");
    return false;
  } finally {
    saleAdd.disabled = false;
  }
}

// --- ovládání formuláře ---
document.getElementById("sale-buyers").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  saleBuyer.value = b.dataset.buyer;
  // stálý zákazník: předvyplníme, kolik si bral minule
  const last = (state.sales || []).find((s) => s.buyer === b.dataset.buyer);
  if (last) saleCount.value = last.count;
  updateSaleButton();
});
document.getElementById("sale-presets").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b) { saleCount.value = b.dataset.n; updateSaleButton(); }
});
document.getElementById("sale-minus").addEventListener("click", () => {
  saleCount.value = Math.max(1, (Number(saleCount.value) || 1) - 1); updateSaleButton();
});
document.getElementById("sale-plus").addEventListener("click", () => {
  saleCount.value = (Number(saleCount.value) || 0) + 1; updateSaleButton();
});
saleCount.addEventListener("input", updateSaleButton);
salePrice.addEventListener("input", () => { salePriceTouched = true; updateSaleButton(); });
document.getElementById("seg-paid").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b) { salePaid = b.dataset.v; playToggleSound(); updateSaleButton(); }
});

saleAdd.addEventListener("click", async () => {
  const buyer = saleBuyer.value.trim();
  const count = Math.round(Number(saleCount.value));
  const price = Number(String(salePrice.value).replace(",", "."));
  if (!buyer) { saleBuyer.focus(); saleBuyer.placeholder = "Napiš, kdo kupuje"; return; }
  if (!(count >= 1) || !(price >= 0)) return;
  const ok = await sendSale({ action: "add", day: dayKey(), buyer, count, price, paid: salePaid === "1" });
  if (ok) {
    saleBuyer.value = "";
    playCoinSound();
  }
});

// Dlužníci a historie: jedno „poslouchání“ na celou kartu
document.getElementById("sale-debts").addEventListener("click", (e) => {
  const b = e.target.closest("[data-pay]");
  if (b && confirm(`${b.dataset.pay} zaplatil/a všechno, co dlužil/a?`)) {
    playPaySound();
    sendSale({ action: "pay", buyer: b.dataset.pay });
  }
});
document.getElementById("sale-history").addEventListener("click", (e) => {
  const b = e.target.closest("[data-del]");
  if (b && confirm("Smazat tenhle prodej?")) {
    playDeleteSound();
    sendSale({ action: "delete", id: Number(b.dataset.del) });
  }
});
