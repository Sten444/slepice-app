// ===== UPOZORNĚNÍ NA TELEFON (Web Push) =====
// Jak to funguje:
// 1. Telefon si v appce zapne upozornění. Prohlížeč mu dá „adresu schránky“
//    (endpoint) u Googlu / Apple / Mozilly a dva klíče. Ty uložíme do D1.
// 2. Každých 15 minut Cloudflare spustí scheduled() (časovač „cron“).
//    Když je po setmění a kurník je pořád otevřený, pošleme do schránek zprávu.
// 3. Zprávu ZAŠIFRUJEME klíči telefonu (přečte ji jen on) a PODEPÍŠEME
//    naším tajným klíčem VAPID_PRIVATE_KEY (ten je jen v Cloudflare, ne v kódu).
// Všechno je postavené na WebCrypto, který Worker umí sám, bez knihoven.

// Veřejná polovina klíče (veřejná může být klidně vidět, stejná je v public/settings.js)
export const VAPID_PUBLIC_KEY = "BOomN-z6nt1nRMfs0i9jv3XiNoagO_fg-SV7bIa2w0sWE2ls_MpmR1f55xM4dVxHldyKK25OfNXoJzY1UkEtHcY";
const CONTACT = "https://slepice-app.munsterdan.workers.dev";

// Posíláme jen na opravdové „pošty“ prohlížečů, nikam jinam (ochrana serveru)
const PUSH_HOSTS = [/\.googleapis\.com$/, /\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];
export function validSubscription(sub) {
  try {
    const url = new URL(sub.endpoint);
    return url.protocol === "https:" && PUSH_HOSTS.some((h) => h.test(url.hostname)) &&
      typeof sub.keys?.p256dh === "string" && typeof sub.keys?.auth === "string" &&
      sub.keys.p256dh.length < 200 && sub.keys.auth.length < 100;
  } catch {
    return false;
  }
}

// ---- pomocníci: base64url a spojování bajtů
const b64u = {
  enc: (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""),
  dec: (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0)),
};
const text = (s) => new TextEncoder().encode(s);
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) { out.set(p, i); i += p.length; }
  return out;
};
async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

// ---- Podpis VAPID: krátký „průkaz“ (JWT), že zprávu posílá opravdu naše appka
async function vapidHeader(endpoint, privateKeyD) {
  const pub = b64u.dec(VAPID_PUBLIC_KEY);
  const key = await crypto.subtle.importKey("jwk", {
    kty: "EC", crv: "P-256", d: privateKeyD,
    x: b64u.enc(pub.slice(1, 33)), y: b64u.enc(pub.slice(33, 65)),
  }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const header = b64u.enc(text(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u.enc(text(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: CONTACT,
  })));
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, text(`${header}.${claims}`));
  return `vapid t=${header}.${claims}.${b64u.enc(signature)}, k=${VAPID_PUBLIC_KEY}`;
}

// ---- Šifrování zprávy pro jeden telefon (standard RFC 8291, „aes128gcm“)
export async function encryptPayload(sub, plaintext) {
  const uaPublic = b64u.dec(sub.keys.p256dh);
  const authSecret = b64u.dec(sub.keys.auth);
  // jednorázová dvojice klíčů jen pro tuhle zprávu
  const local = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", local.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, local.privateKey, 256));
  // z tajemství sdíleného s telefonem odvodíme klíč a „nonce“ (HKDF)
  const prkKey = await hmac(authSecret, shared);
  const ikm = await hmac(prkKey, concat(text("WebPush: info\0"), uaPublic, asPublic, new Uint8Array([1])));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(text("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(text("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce },
    aes, concat(text(plaintext), new Uint8Array([2]))));
  // hlavička: sůl, velikost bloku (4096), náš jednorázový veřejný klíč
  return concat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([65]), asPublic, sealed);
}

// Pošle jednu zprávu. Vrátí "ok", "gone" (telefon upozornění zrušil) nebo "error"
export async function sendPush(env, sub, message) {
  if (!env.VAPID_PRIVATE_KEY) return "error";
  const body = await encryptPayload(sub, JSON.stringify(message));
  const res = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      Authorization: await vapidHeader(sub.endpoint, env.VAPID_PRIVATE_KEY),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "3600",
      Urgency: "high",
    },
    body,
  });
  if (res.status === 404 || res.status === 410) return "gone";
  return res.ok ? "ok" : "error";
}

// Pošle zprávu odběratelům hejna, zrušené odběry smaže.
// kind = "coop" nebo "eggs" (každý telefon si je zapíná zvlášť), skipWho = komu neposílat
export async function pushToAll(env, flock, message, kind, skipWho = null) {
  const subs = (await env.DB
    .prepare(`SELECT endpoint, p256dh, auth FROM push_subs WHERE flock = ? AND ${kind === "eggs" ? "eggs" : "coop"} = 1 AND (who IS NULL OR ? IS NULL OR who <> ?)`)
    .bind(flock, skipWho, skipWho).all()).results;
  let sent = 0;
  for (const s of subs) {
    const sub = { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } };
    const result = await sendPush(env, sub, message).catch(() => "error");
    if (result === "gone") await env.DB.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(s.endpoint).run();
    if (result === "ok") sent++;
  }
  return sent;
}

// ===== ZÁPAD SLUNCE (stejný vzorec jako v public/coop.js) =====
const CZ_CENTER = { lat: 49.8, lon: 15.5 };
export function sunsetTime(y, m, d, lat, lon) {
  const rad = Math.PI / 180;
  const jd = Date.UTC(y, m - 1, d, 12) / 86400000 + 2440587.5;
  const n = Math.round(jd - 2451545 + 0.0008);
  const jStar = n - lon / 360;
  const M = (357.5291 + 0.98560028 * jStar) % 360;
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const L = (M + C + 282.9372) % 360;
  const transit = 2451545 + jStar + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
  const sinD = Math.sin(L * rad) * Math.sin(23.4397 * rad);
  const cosD = Math.cos(Math.asin(sinD));
  const cosW = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * sinD) / (Math.cos(lat * rad) * cosD);
  const w = Math.acos(Math.min(1, Math.max(-1, cosW))) / rad;
  return new Date((transit + w / 360 - 2440587.5) * 86400000);
}

// Dnešní datum v Česku (server běží v UTC)
function pragueDay(date = new Date(Date.now())) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(date);
}

// ===== KONTROLA KAŽDÝCH 15 MINUT =====
// Když je půl hodiny po západu slunce a kurník je pořád otevřený,
// pošleme upozornění. Každý den nejvýš jednou (zapisujeme si to do settings).
export async function checkCoopAtNight(env, flock) {
  const coop = await env.DB.prepare("SELECT action FROM coop ORDER BY id DESC LIMIT 1").first();
  if (!coop || coop.action !== "open") return "zavřeno";

  const today = pragueDay();
  const placeRow = await env.DB.prepare("SELECT value FROM settings WHERE flock = ? AND key = 'place'").bind(flock).first().catch(() => null);
  const place = placeRow?.value ? JSON.parse(placeRow.value) : null;
  const { lat, lon } = place || CZ_CENTER;
  const [y, m, d] = today.split("-").map(Number);
  const closeBy = sunsetTime(y, m, d, lat, lon).getTime() + 30 * 60000;
  if (Date.now() < closeBy) return "ještě světlo";

  const done = await env.DB.prepare("SELECT value FROM settings WHERE flock = ? AND key = 'fox-notified'").bind(flock).first();
  if (done?.value === today) return "už upozorněno";

  const sent = await pushToAll(env, flock, {
    title: "Kurník je pořád otevřený!",
    body: "Je po setmění. Zavři holky, ať je nesežere liška.",
    tag: "kurnik",
  }, "coop");
  await env.DB
    .prepare("INSERT INTO settings (flock, key, value) VALUES (?, 'fox-notified', ?) ON CONFLICT (flock, key) DO UPDATE SET value = excluded.value")
    .bind(flock, today).run();
  return `odesláno ${sent}`;
}

// ===== SOUHRN VAJEC (každou minutu) =====
// Někdo nasbírá vejce a naťuká je do košíku. Čekáme, až 30 vteřin nikdo nic nepřidá,
// a pak pošleme jedno upozornění: „Monča přidala 5 vajec“, v kolik a kolik je dnes celkem.
// Kam jsme došli, si pamatujeme v settings jako „eggs-notified-id“ (id posledního řádku v eggs).
const NAMES = { monca: ["Monča", "přidala"], emilka: ["Emilka", "přidala"], dan: ["Dan", "přidal"] };
const eggWord = (n) => (n === 1 ? "vejce" : n < 5 ? "vejce" : "vajec");
const pragueClock = (utc) => new Date(utc.replace(" ", "T") + "Z")
  .toLocaleTimeString("cs-CZ", { timeZone: "Europe/Prague", hour: "numeric", minute: "2-digit" });

export async function notifyNewEggs(env, flock) {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE flock = ? AND key = 'eggs-notified-id'").bind(flock).first();
  const saveLast = (id) => env.DB
    .prepare("INSERT INTO settings (flock, key, value) VALUES (?, 'eggs-notified-id', ?) ON CONFLICT (flock, key) DO UPDATE SET value = excluded.value")
    .bind(flock, String(id)).run();
  const top = await env.DB.prepare("SELECT MAX(id) AS id FROM eggs").first();
  // úplně poprvé: staré zápisy neohlašujeme, jen si poznamenáme, kde začít
  if (!row) { await saveLast(top?.id || 0); return "start"; }
  const lastId = Number(row.value);

  // ještě někdo ťuká? (poslední zápis je mladší než 30 vteřin) → počkáme na příští minutu
  const fresh = await env.DB
    .prepare("SELECT COUNT(*) AS n FROM eggs WHERE id > ? AND created_at > datetime('now', '-30 seconds')")
    .bind(lastId).first();
  if (fresh.n > 0) return "čekám";

  // kdo kolik přidal (po odečtení „Ups“) a kdy naposledy
  const groups = (await env.DB
    .prepare("SELECT who, day, SUM(delta) AS n, MAX(created_at) AS at, MAX(id) AS maxId FROM eggs WHERE id > ? GROUP BY who, day")
    .bind(lastId).all()).results;
  if (!groups.length) return "nic";
  await saveLast(Math.max(...groups.map((g) => g.maxId)));   // nejdřív zapsat, ať nikdy nepošleme dvakrát

  let sent = 0;
  for (const g of groups.filter((x) => x.n > 0)) {
    const total = (await env.DB.prepare("SELECT COALESCE(SUM(delta), 0) AS n FROM eggs WHERE day = ?").bind(g.day).first()).n;
    const [name, verb] = NAMES[g.who] || ["Někdo", "přidal"];
    sent += await pushToAll(env, flock, {
      title: `${name} ${verb} ${g.n} ${eggWord(g.n)}`,
      body: `V ${pragueClock(g.at)}. ${g.day === pragueDay() ? "Dnes" : "Ten den"} v košíku celkem ${total} ${eggWord(total)}.`,
      tag: "vejce",
    }, "eggs", g.who);
  }
  return `odesláno ${sent}`;
}
