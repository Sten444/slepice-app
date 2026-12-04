// ===== ZVUKY =====
// Nepoužíváme žádné zvukové soubory. Zvuky „syntetizujeme“ přímo v prohlížeči
// přes Web Audio API: oscilátor vyrábí tón a „gain“ řídí hlasitost.
// Výhoda: nic se nestahuje, funguje to i offline a nikdo nemá práva na zvuk.

let audio = null;            // AudioContext vytvoříme až po prvním kliknutí (vyžadují to mobily)
let muted = localStorage.getItem("slepice-ztlumeno") === "1";

function ctx() {
  if (!audio) audio = new AudioContext();
  if (audio.state === "suspended") audio.resume();
  return audio;
}

// Zahraje jeden tón: frekvence (Hz), začátek, délka, tvar vlny, hlasitost
// "slide" = frekvence, na kterou tón sklouzne (pro efekt „pok“ nebo „kdák“)
function tone({ freq, start = 0, length = 0.15, type = "sine", volume = 0.3, slide }) {
  const ac = ctx();
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + length);
  // rychlý náběh a plynulé doznění, aby zvuk necvakal
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

// 🥚 Každé vejce: „pok“ + krátké „kdák“
function playEggSound() {
  if (muted) return;
  tone({ freq: 500, slide: 1100, length: 0.08, volume: 0.35 });                         // pok
  tone({ freq: 900, slide: 600, start: 0.1, length: 0.09, type: "square", volume: 0.08 }); // kd
  tone({ freq: 1200, slide: 700, start: 0.2, length: 0.12, type: "square", volume: 0.08 }); // ák
}

// 🎉 Desáté vejce: vzestupná fanfára a závěrečný akord
function playCelebrationSound() {
  if (muted) return;
  const notes = [523, 659, 784, 1047]; // C, E, G, vysoké C
  notes.forEach((freq, i) => tone({ freq, start: i * 0.12, length: 0.2, type: "triangle", volume: 0.3 }));
  [523, 659, 784, 1047].forEach((freq) =>
    tone({ freq, start: 0.55, length: 0.9, type: "triangle", volume: 0.15 }));
  tone({ freq: 1400, slide: 800, start: 1.5, length: 0.15, type: "square", volume: 0.07 }); // kdák na konec
}

function toggleMute() {
  muted = !muted;
  localStorage.setItem("slepice-ztlumeno", muted ? "1" : "0");
  return muted;
}
