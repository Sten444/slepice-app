// ===== NASTAVENÍ a ÚVODNÍ OTÁZKY =====
// Jedno okno, dva režimy:
// - poprvé (setup) se ptá na obec a prodej vajec, s tlačítkem „Hotovo“,
// - pak se otevírá ozubeným kolečkem v hlavičce.
// Nastavení je v databázi, takže platí pro celou rodinu (state.settings).
// Zvuk je výjimka: ten je jen v tomhle telefonu.

const settingsEl = document.getElementById("settings");
const placeSearchEl = document.getElementById("place-search");
const placeInput = document.getElementById("place-input");
const placeResults = document.getElementById("place-results");
let setupMode = false;
let setupAnswered = false; // ať se otázky neukážou znovu, než server potvrdí uložení

// Pošle jedno nastavení na server. Na obrazovce ho změníme hned.
async function saveSetting(key, value) {
  state.settings = { ...(state.settings || {}), [key]: value };
  renderSettings();
  try {
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    });
    if (!res.ok) throw new Error(res.status);
    remember(await res.json());
  } catch {
    showOffline();
  }
}

// Přepínače „Ano | Ne“: zvýrazní tlačítko, které odpovídá hodnotě
function setSeg(id, value) {
  // (zvuk přepínače hraje jen kliknutí, ne překreslení)
  document.querySelectorAll(`#${id} button`).forEach((b) =>
    b.classList.toggle("is-on", b.dataset.v === value));
}

function renderSettings() {
  const s = state.settings || {};
  const place = s.place && s.place.name ? s.place : null;
  setSeg("seg-place", place ? "town" : "cz");
  document.getElementById("place-text").textContent = place
    ? `Západ slunce přesně pro: ${place.name}`
    : "Západ slunce podle průměru pro Česko";
  setSeg("seg-sales", s.sales === "1" ? "1" : "0");
  setSeg("seg-sound", muted ? "0" : "1");
  if (typeof renderSalesVisibility === "function") renderSalesVisibility();
}

function openSettings(firstTime = false) {
  setupMode = firstTime;
  document.getElementById("settings-title").textContent = firstTime ? "Ještě dvě otázky" : "Nastavení";
  document.getElementById("settings-intro").hidden = !firstTime;
  document.getElementById("row-sound").hidden = firstTime;
  document.getElementById("row-push").hidden = firstTime;
  document.getElementById("row-install").hidden = firstTime || isStandalone;
  renderPush();
  placeSearchEl.hidden = true;
  renderSettings();
  settingsEl.hidden = false;
}

document.getElementById("btn-settings").addEventListener("click", () => openSettings(false));

document.getElementById("settings-done").addEventListener("click", () => {
  settingsEl.hidden = true;
  if (setupMode) {
    setupAnswered = true;
    // uložíme i výchozí odpovědi, ať je to v databázi jasně zapsané
    const s = state.settings || {};
    if (s.sales !== "1") saveSetting("sales", "0");
    if (!s.place) saveSetting("place", "");
    saveSetting("setup", "done");
  }
});

// --- Kde je kurník ---
document.getElementById("seg-place").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  playToggleSound();
  if (b.dataset.v === "cz") {
    placeSearchEl.hidden = true;
    saveSetting("place", "");
  } else {
    placeSearchEl.hidden = false;
    setSeg("seg-place", "town");
    placeInput.focus();
  }
});

// Hledání obce: Open-Meteo zdarma najde místo a vrátí jeho souřadnice.
// Posíláme jen to, co člověk napsal (název obce), nic dalšího.
async function searchPlace() {
  const q = placeInput.value.trim();
  if (q.length < 2) return;
  placeResults.innerHTML = "<li>Hledám…</li>";
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?count=5&language=cs&name=${encodeURIComponent(q)}`;
    const data = await (await fetch(url)).json();
    const found = data.results || [];
    placeResults.innerHTML = found.length
      ? found.map((p, i) => `<li><button data-i="${i}">${escapeHtml(p.name)}<small>${escapeHtml([p.admin1, p.country].filter(Boolean).join(", "))}</small></button></li>`).join("")
      : "<li>Nic jsem nenašla, zkus jiný název.</li>";
    placeResults.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const p = found[b.dataset.i];
      playToggleSound();
      placeSearchEl.hidden = true;
      placeResults.innerHTML = "";
      placeInput.value = "";
      saveSetting("place", { name: p.name, lat: p.latitude, lon: p.longitude });
    };
  } catch {
    placeResults.innerHTML = "<li>Nejde internet, zkus to za chvilku.</li>";
  }
}
document.getElementById("place-go").addEventListener("click", searchPlace);
placeInput.addEventListener("keydown", (e) => { if (e.key === "Enter") searchPlace(); });

// Text z cizího serveru nikdy nevkládáme jako HTML: nejdřív „zneškodníme“ znaky < > & "
function escapeHtml(t) {
  return String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// --- Prodej vajec ---
document.getElementById("seg-sales").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b) { playToggleSound(); saveSetting("sales", b.dataset.v); }
});

// --- Zvuk (jen tenhle telefon) ---
document.getElementById("seg-sound").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if ((b.dataset.v === "0") !== muted) toggleMute();
  playToggleSound();     // při vypnutí už nezazní, při zapnutí jako ukázka
  renderSettings();
});

// --- Upozornění na telefon (jen tenhle telefon) ---
// Telefon si u prohlížeče vyžádá „schránku“ pro zprávy a pošle ji našemu serveru.
// Veřejný klíč appky (stejný jako ve worker/push.js). Tajná polovina je jen v Cloudflare.
const VAPID_PUBLIC_KEY = "BOomN-z6nt1nRMfs0i9jv3XiNoagO_fg-SV7bIa2w0sWE2ls_MpmR1f55xM4dVxHldyKK25OfNXoJzY1UkEtHcY";
const pushSupported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const isStandalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
// Co chce tenhle telefon dostávat: kurník a/nebo vejce (pamatujeme si to v telefonu i na serveru)
const PUSH_PREFS_KEY = "slepice-upozorneni";
let pushPrefs = JSON.parse(localStorage.getItem(PUSH_PREFS_KEY) || '{"coop":true,"eggs":true}');
let pushOn = false;

function setPushText(t) { document.getElementById("push-text").textContent = t; }

async function renderPush() {
  if (!pushSupported) {
    setSeg("seg-push-coop", "0");
    setSeg("seg-push-eggs", "0");
    setPushText(isIOS && !isStandalone
      ? "Na iPhonu nejdřív: Sdílet, Přidat na plochu. Pak appku otevři z plochy."
      : "Tenhle prohlížeč upozornění neumí.");
    return;
  }
  const reg = await navigator.serviceWorker.ready;
  pushOn = !!(await reg.pushManager.getSubscription()) && Notification.permission === "granted";
  setSeg("seg-push-coop", pushOn && pushPrefs.coop ? "1" : "0");
  setSeg("seg-push-eggs", pushOn && pushPrefs.eggs ? "1" : "0");
  // zakázáno: v prohlížeči poradíme ikonu na ploše, v appce z plochy nastavení telefonu
  const deniedText = !isStandalone
    ? "Upozornění fungují jen z ikony na ploše. Přidej si appku na plochu (níž) a otevři ji odtamtud."
    : isIOS
      ? "Upozornění jsou vypnutá. Zapni je v telefonu: Nastavení, Oznámení, Slepičky."
      : "Upozornění jsou vypnutá. Podrž prst na ikoně Slepičky, Informace o aplikaci, Oznámení, zapnout.";
  setPushText(Notification.permission === "denied" ? deniedText : "Platí jen pro tenhle telefon");
}

// klíč z textu (base64url) na bajty, tak ho chce prohlížeč
function keyBytes(s) {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

async function sendPushSub(action, sub) {
  const res = await fetch("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, subscription: sub.toJSON(), who: profile, ...pushPrefs }),
  });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

async function turnPushOn() {
  setPushText("Zapínám…");
  if ((await Notification.requestPermission()) !== "granted") return renderPush();
  const reg = await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  const sub = existing ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }));
  await sendPushSub("subscribe", sub);
  await renderPush();
  setPushText(existing ? "Uloženo." : "Zapnuto. Za chvilku by mělo přijít zkušební upozornění.");
}

async function turnPushOff() {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    await sendPushSub("unsubscribe", sub).catch(() => {});
    await sub.unsubscribe();
  }
  renderPush();
}

// Přepínač Kurník / Vejce: aspoň jedno zapnuté = odběr na serveru, obojí vypnuté = odhlásit
async function changePush(kind, on) {
  if (!pushSupported) return;
  playToggleSound();
  // když upozornění zatím nejsou zapnutá, „Ano“ zapne jen tenhle druh
  pushPrefs = pushOn ? { ...pushPrefs, [kind]: on } : { coop: false, eggs: false, [kind]: on };
  localStorage.setItem(PUSH_PREFS_KEY, JSON.stringify(pushPrefs));
  try {
    if (pushPrefs.coop || pushPrefs.eggs) await turnPushOn();
    else if (pushOn) await turnPushOff();
    else renderPush();
  } catch {
    setPushText("Nepovedlo se, zkus to za chvilku.");
  }
}
for (const kind of ["coop", "eggs"]) {
  document.getElementById(`seg-push-${kind}`).addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) changePush(kind, b.dataset.v === "1");
  });
}

// Při každém spuštění tiše pošleme serveru, kdo je na tomhle telefonu a co chce dostávat
// (kdyby si někdo změnil postavičku, ať mu nechodí upozornění na jeho vlastní vejce)
if (pushSupported) {
  navigator.serviceWorker.ready.then(async (reg) => {
    const sub = await reg.pushManager.getSubscription();
    if (sub && Notification.permission === "granted" && profile) sendPushSub("subscribe", sub).catch(() => {});
  });
}

// Po každých čerstvých datech ze serveru: nejsou ještě úvodní otázky?
// (settings === null znamená, že tabulka v databázi ještě není, pak se neptáme)
function afterState() {
  const s = state.settings;
  if (s && !s.setup && !setupAnswered && profile && welcomeEl.hidden && settingsEl.hidden) openSettings(true);
  else if (typeof maybeOfferInstall === "function") maybeOfferInstall();
}
