// ===== PŘIDAT NA PLOCHU =====
// Android (Chrome): prohlížeč nám dá „pozvánku k instalaci“ (beforeinstallprompt),
//   kterou si schováme a spustíme tlačítkem. Jedno ťuknutí a ikona je na ploše.
// iPhone: Apple tlačítko nedovolí, ukážeme obrázkový návod (Sdílet, Přidat na plochu).
// Když už appka běží z plochy (isStandalone), nic z toho neukazujeme.
// isIOS a isStandalone jsou ze settings.js.

const installEl = document.getElementById("install");
const INSTALL_KEY = "slepice-plocha";      // „pozdeji“ = člověk dal Teď ne
let installPrompt = null;

function showInstall() {
  const android = !!installPrompt;
  document.getElementById("install-android").hidden = !android;
  document.getElementById("install-ios").hidden = android || !isIOS;
  document.getElementById("install-other").hidden = android || isIOS;
  installEl.hidden = false;
}

// Samo se nabídne jen jednou a jen když zrovna není otevřené jiné okno
let installOffered = false;
function maybeOfferInstall() {
  if (installOffered || isStandalone || localStorage.getItem(INSTALL_KEY)) return;
  if (!(installPrompt || isIOS)) return;
  if (!profile || !welcomeEl.hidden || !settingsEl.hidden) return;
  installOffered = true;
  setTimeout(() => {
    if (welcomeEl.hidden && settingsEl.hidden) showInstall();
    else installOffered = false;      // něco jiného bylo otevřené, zkusíme příště
  }, 1500);
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();          // nechceme výchozí lištu prohlížeče, máme vlastní okno
  installPrompt = e;
  maybeOfferInstall();
});
window.addEventListener("appinstalled", () => {
  installEl.hidden = true;
  localStorage.setItem(INSTALL_KEY, "hotovo");
  document.getElementById("row-install").hidden = true;
});

document.getElementById("install-go").addEventListener("click", async () => {
  if (!installPrompt) return;
  installPrompt.prompt();      // telefon se sám zeptá „Nainstalovat?“
  const { outcome } = await installPrompt.userChoice;
  installPrompt = null;
  installEl.hidden = true;
  if (outcome === "accepted") playSparkle();
});

document.getElementById("install-later").addEventListener("click", () => {
  installEl.hidden = true;
  localStorage.setItem(INSTALL_KEY, "pozdeji");
});

// V Nastavení je řádek vždycky, dokud appka neběží z plochy
document.getElementById("row-install").hidden = isStandalone;
document.getElementById("install-open").addEventListener("click", () => {
  settingsEl.hidden = true;
  showInstall();
});

// iPhone pozvánku nedostane, tak se nabídneme po načtení sami
if (isIOS) setTimeout(maybeOfferInstall, 2500);
