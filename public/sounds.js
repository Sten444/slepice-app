// ===== ZVUKY =====
// Nepoužíváme žádné zvukové soubory. Zvuky „syntetizujeme“ přímo v prohlížeči
// přes Web Audio API: oscilátor vyrábí tón a „gain“ řídí hlasitost.
// Výhoda: nic se nestahuje, funguje to i offline a nikdo nemá práva na zvuk.
//
// Aby zvuky netrhaly uši:
// - jen měkké vlny (sine = čistý tón, triangle = jako flétna), žádné ostré „square“,
// - všechno jde přes filtr, který ubere pronikavé výšky, a přes „kompresor“,
//   který srovná hlasitost (nic nevybouchne nahlas),
// - tóny jsou z pentatoniky: 5 tónů, které spolu zní hezky vždycky.

let audio = null;            // AudioContext vytvoříme až po prvním kliknutí (vyžadují to mobily)
let master = null;           // společná „výstupní cesta“ všech zvuků
let muted = localStorage.getItem("slepice-ztlumeno") === "1";

function ctx() {
  if (!audio) {
    audio = new AudioContext();
    const soft = audio.createBiquadFilter();       // ubere ostré výšky
    soft.type = "lowpass";
    soft.frequency.value = 4500;
    const comp = audio.createDynamicsCompressor(); // srovná hlasitost
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    master = audio.createGain();
    master.gain.value = 0.8;
    master.connect(soft).connect(comp).connect(audio.destination);
    // jemný dozvuk: tichá ozvěna, která se pár krát zopakuje a ztmavne,
    // díky ní tóny zní „v prostoru“, ne suše
    const echo = audio.createDelay();
    echo.delayTime.value = 0.16;
    const echoBack = audio.createGain();
    echoBack.gain.value = 0.28;
    const echoDark = audio.createBiquadFilter();
    echoDark.type = "lowpass";
    echoDark.frequency.value = 2200;
    const echoMix = audio.createGain();
    echoMix.gain.value = 0.22;
    master.connect(echo).connect(echoDark).connect(echoBack).connect(echo);
    echoDark.connect(echoMix).connect(soft);
  }
  if (audio.state === "suspended") audio.resume();
  return audio;
}

// Pentatonika C dur přes tři oktávy (Hz): C D E G A
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093, 2349, 2637];

// Jeden tón: frekvence, začátek, délka, tvar vlny, hlasitost,
// slide = na jakou frekvenci sklouzne, attack = jak rychle naběhne
function tone({ freq, start = 0, length = 0.2, type = "sine", volume = 0.2, slide, attack = 0.008 }) {
  const ac = ctx();
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + length * 0.8);
  // plynulý náběh a dlouhé měkké doznění, aby nic necvakalo
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

// Zvonek / xylofon: základní tón + jemné vyšší „alikvoty“ = kovový třpyt
function bell(freq, start = 0, volume = 0.14, length = 0.9) {
  tone({ freq, start, length, volume });
  tone({ freq: freq * 2, start, length: length * 0.5, volume: volume * 0.35 });
  tone({ freq: freq * 3.01, start, length: length * 0.25, volume: volume * 0.12 });
}

// Šum (jako „šššš“) přes filtr: dřevo, proutí, šustění
function noise({ start = 0, length = 0.05, freq = 1500, q = 1, volume = 0.15, type = "bandpass" }) {
  const ac = ctx();
  const t = ac.currentTime + start;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * length), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = ac.createGain();
  gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

// Všechny zvuky jdou přes tuhle bránu: když je ztlumeno, nehraje nic
const play = (fn) => (...args) => { if (!muted) fn(...args); };

// ===== PÍSNIČKA „Starý farmář farmu měl, ijá ijá jó“ =====
// Lidová písnička (Old MacDonald), volně k použití.
// Hraje ji jen tajná nota v ceduli.
// Tóny (Hz): C5 = 523, D5 = 587, E5 = 659, G4 = 392, A4 = 440
const C5 = 523, D5 = 587, E5 = 659, G4 = 392, A4 = 440;
// [tón, délka v dobách]: Sta-rý far-már far-mu měl, i-já i-já jó
const FARM_LINE = [[C5, 1], [C5, 1], [C5, 1], [G4, 1], [A4, 1], [A4, 1], [G4, 2],
                   [E5, 1], [E5, 1], [D5, 1], [D5, 1], [C5, 3]];

// Jedna nota písničky: dřevěný xylofon (zvonek + teplý spodní tón)
function songNote(freq, start, beats = 1, beat = 0.3) {
  bell(freq, start, 0.13, 0.35 + beats * beat);
  tone({ freq: freq / 2, start, length: 0.2 + beats * beat * 0.6, type: "triangle", volume: 0.07 });
}

// Zahraje seznam not za sebou, vrátí, kolik to trvalo (v sekundách)
function playLine(line, start = 0, beat = 0.3) {
  let t = start;
  for (const [freq, beats] of line) { songNote(freq, t, beats, beat); t += beats * beat; }
  return t;
}

// 🥚 VEJCE: kalimba (hrací skříňka) a tóny postupně stoupají až do 12. vejce.
// Stupnice C dur nahoru, 11. vejce je „napětí“ (H) a 12. ho krásně
// uzavře do vysokého C s měkkým akordem pod ním. Od 13. vejce zase zespodu.
const EGG_STEPS = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 988, 1047];

function kalimba(freq, start = 0, volume = 0.22, length = 1.4) {
  tone({ freq, start, length, volume, attack: 0.004 });                            // čistý tón
  tone({ freq: freq * 2, start, length: length * 0.35, volume: volume * 0.18 });   // jas
  tone({ freq: freq * 5.4, start, length: 0.08, volume: volume * 0.06 });          // „ťuk“ jazýčku
}

// Při rychlém ťukání (víc než ~6× za vteřinu) hrajeme kratší a tišší tóny,
// aby se nepřekrývaly do kaše a telefon to stíhal.
let lastEggSound = 0;
const playEggSound = play((count = 1) => {
  const i = (Math.max(1, count) - 1) % EGG_STEPS.length;
  const now = performance.now();
  const rapid = now - lastEggSound < 160;
  lastEggSound = now;
  if (!rapid) tone({ freq: 180, slide: 110, length: 0.09, volume: 0.07 });         // měkké dosednutí
  kalimba(EGG_STEPS[i], 0.01, rapid ? 0.16 : 0.22, rapid ? 0.5 : 1.4);
  if (i === EGG_STEPS.length - 1) {
    // 12. vejce: pod vysoké C přidáme jemný akord C E G
    [523, 659, 784].forEach((f, n) => kalimba(f, 0.12 + n * 0.07, 0.1, 2.2));
  }
});

// ✨ Třpytka navíc (10. vejce, rekord): rychlé cinknutí nahoru
const playSparkle = play(() => {
  [9, 10, 11, 12].forEach((s, i) => bell(SCALE[s], i * 0.05, 0.05, 0.4));
});

// 🙈 Ups: stejný plop, jen pozpátku (dolů)
const playUndoSound = play(() => {
  tone({ freq: 520, slide: 260, length: 0.18, volume: 0.18 });
  tone({ freq: 390, slide: 200, start: 0.08, length: 0.2, volume: 0.1 });
});

// 👆 Ťuknutí (záložky, tlačítka): sotva slyšitelné „tik“ jako kapka
const playTapSound = play(() => {
  tone({ freq: 1400, slide: 900, length: 0.06, volume: 0.07 });
});

// 🔘 Přepínač v Nastavení: dvě kapky nahoru
const playToggleSound = play(() => {
  tone({ freq: 660, slide: 880, length: 0.08, volume: 0.1 });
  tone({ freq: 990, slide: 1320, start: 0.06, length: 0.09, volume: 0.08 });
});

// 🎉 Desáté vejce / rekord: xylofon nahoru a třpytivý akord
const playCelebrationSound = play(() => {
  [0, 2, 4, 5, 7, 9].forEach((s, i) => bell(SCALE[s], i * 0.08, 0.12, 0.6));
  [5, 7, 9].forEach((s) => bell(SCALE[s], 0.55, 0.07, 1.6));
});

// 🏆 Nový odznak: hrací skříňka (pomalé zvonky) a teplý akord pod tím
const playAchievementSound = play(() => {
  [4, 6, 7, 9, 11].forEach((s, i) => bell(SCALE[s], i * 0.11, 0.11, 1.1));
  [523, 659, 784].forEach((f) => tone({ freq: f / 2, start: 0.5, length: 1.6, type: "triangle", volume: 0.06, attack: 0.15 }));
});

// 🚪 Dvířka kurníku: dřevěné „klap“. Otevřít = dva ťuky nahoru, zavřít = dolů a cvaknutí zámku
const playDoorSound = play((open = true) => {
  const thunk = (start, f) => {
    tone({ freq: f, slide: f * 0.6, start, length: 0.12, volume: 0.3 });
    noise({ start, length: 0.05, freq: f * 4, q: 1.5, volume: 0.12 });
  };
  if (open) { thunk(0, 180); thunk(0.14, 240); bell(SCALE[3], 0.3, 0.05, 0.5); }
  else { thunk(0, 240); thunk(0.14, 160); tone({ freq: 2200, slide: 1800, start: 0.32, length: 0.04, volume: 0.06 }); }
});

// 🪙 Prodej: dvě mince „ka-čink“
const playCoinSound = play(() => {
  bell(1976, 0, 0.09, 0.3);
  bell(2637, 0.08, 0.1, 0.7);
});

// 💰 Zaplaceno: hrstka mincí
const playPaySound = play(() => {
  [0, 0.06, 0.13, 0.19].forEach((t, i) => bell([1976, 2349, 2637, 3136][i], t, 0.07, 0.5));
});

// 🗑️ Smazání: krátké „fff“ dolů
const playDeleteSound = play(() => {
  noise({ length: 0.18, freq: 900, q: 0.7, volume: 0.1, type: "lowpass" });
  tone({ freq: 400, slide: 220, length: 0.15, volume: 0.08 });
});

// 🐔 KVOK: slepičí „kvo-kvo-kvóóók“. Tón pro hlas proženeme filtrem,
// který zdůrazní „samohlásku“ (jako když člověk řekne „o“).
function cluck(start, from, peak, length, volume) {
  const ac = ctx();
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(peak, t + length * 0.35);
  osc.frequency.exponentialRampToValueAtTime(from * 0.9, t + length);
  const vowel = ac.createBiquadFilter();       // „o“
  vowel.type = "bandpass";
  vowel.frequency.value = 900;
  vowel.Q.value = 2.5;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(vowel).connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + length + 0.05);
}
const playKvokSound = play(() => {
  cluck(0, 420, 560, 0.09, 0.5);
  cluck(0.13, 430, 580, 0.09, 0.5);
  cluck(0.28, 460, 820, 0.32, 0.6);
});

// 🎵 TAJNÁ NOTA: celá sloka i se slepicemi
// „Starý farmář farmu měl, ijá ijá jó, a na farmě slepice měl, ijá ijá jó,
//  tady kvok kvok, tam kvok kvok… Starý farmář farmu měl, ijá ijá jó!“
// Vrací délku písničky v sekundách (aby appka věděla, kdy skončila).
function playSecretSong() {
  if (muted) return 0;
  const beat = 0.28;
  let t = playLine(FARM_LINE, 0.1, beat);
  t = playLine(FARM_LINE, t + beat, beat);
  // „tady kvok kvok, tam kvok kvok“: G G (with a) + dvě kvoknutí + C (here)
  for (let i = 0; i < 2; i++) {
    t = playLine([[G4, 1], [G4, 1]], t, beat);
    cluck(t, 430, 600, 0.12, 0.55);
    cluck(t + beat, 440, 640, 0.12, 0.55);
    t = playLine([[C5, 1]], t + beat * 2, beat) + beat;
  }
  t = playLine(FARM_LINE, t, beat);
  // na konec slavnostní akord a jedno pořádné KVÓÓÓK
  [C5, E5, 784].forEach((f) => bell(f, t, 0.08, 1.4));
  cluck(t + 0.25, 460, 820, 0.35, 0.6);
  return t + 1;
}

function toggleMute() {
  muted = !muted;
  localStorage.setItem("slepice-ztlumeno", muted ? "1" : "0");
  return muted;
}
