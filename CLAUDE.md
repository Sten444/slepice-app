# Slepičí počítadlo: předávka pro agenta

PWA pro tetu, Dana a Emilku (+ Monču): společné počítadlo vajec od 12 slepic, achievementy, kurník a grafy.
Ostrá adresa: https://slepice-app.munsterdan.workers.dev
Repo: github.com/Sten444/slepice-app (push na main = automatický deploy přes Cloudflare Workers Builds, asi 1 minuta).

## Jak s uživatelem pracovat
- Česky, tykat, jednoduše. Je to začátečník, který se učí: ke každému kroku krátké „proč“ a krátká „lekce“.
- Před větším generováním kódu se zeptej. Tokeny využívej efektivně.
- Po každé hotové věci pošli odkaz na appku (viz výše).
- Kroky v dashboardu (Cloudflare, D1) dělá uživatel sám: dej mu je po jednom a počkej na „hotovo“.
- Tajné klíče nikdy do chatu. Do textů nedávej dlouhou pomlčku. Appka je jen světlá (bez tmavého režimu).
- Commity česky, po každém hotovém kroku. Na konci zprávy: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`

## Technika
- `public/`: statické soubory. Klasické skripty (ne moduly) načítané v pořadí art → characters → sounds → achievements → app → coop → charts. Sdílí globální proměnné (`state`, `eggs`, `profile`, `dayKey`, `remember`, `render`…).
  - `art.js`: sprite se symboly (`#egg`, `#egg-brown`, `#hen-shape`, ikony `#i-…`), pomocníci `icon(name)` a `eggSVG()`, velká mrkající slepice v hlavičce, hvězdy a mraky. Žádná emoji v UI, jen tyhle kresby. Písmo Baloo 2 je uložené v `public/fonts` (Fredoka NEPOUŽÍVAT: nemá č, ř, ů, ě, ň, ť, ď).
  - `app.js`: data (`state` = odpověď serveru, kopie v localStorage `slepice-stav`), render, košík, slepice s bublinou, nebe podle hodin, záložky (`showPage`), lišta odznaků, vyskakovací odznaky (viděné v localStorage `slepice-videne`), konfety.
  - `characters.js`: SVG postavičky Monča (blond farmářka), Emilka (brunetka zahradnice) a Dan (farmář s kloboukem). Profil je v localStorage `slepice-profil`.
  - `achievements.js`: katalog odznaků (ikony, názvy) + Síň slávy. Id musí sedět s `worker/achievements.js`.
  - `coop.js`: animovaný kurník otevřeno/zavřeno s časem. `charts.js`: stránka Grafy (graf „jako akcie“ s posuvníkem a rozsahy 1T/1M/3M/1R, měsíce, dny v týdnu, kdo kolik).
- `sounds.js`: jemné syntetické zvuky (sine/triangle, lowpass + kompresor, pentatonika). Každá akce má svůj zvuk (`playEggSound(count)`, `playDoorSound(open)`, `playCoinSound`, `playKvokSound`…), ostatní tlačítka `playTapSound`.
- Easter egg: ťuknutí na slepici v hlavičce = kvok + tajný osobní odznak `kvok:<kdo>` přes `POST /api/secret` (povolené id jsou v `SECRETS` ve `worker/achievements.js`).
- ŽÁDNÁ EMOJI v UI (ani v textech). Ikony odznaků kreslí `medalSVG(id)` v art.js (kov podle vzácnosti, kresba v `MEDAL_GLYPHS`). Nový odznak = přidat kresbu tam.
- Rychlé ťukání: požadavky na server jdou přes frontu (`enqueue` v app.js) a nepotvrzené změny drží `pending`, takže číslo neposkakuje.
- Zvuk vajec: kalimba stoupající do 12. vejce (`EGG_STEPS`), cinknutí + déšť vajec až u 12. Písnička Starý farmář hraje JEN tajná nota.
- Západ slunce: `sunsetTime()` v coop.js (vzorec, bez internetu), bez obce střed ČR. Karta kurníku varuje 15 min před a červeně 30 min po západu.
- Upozornění (Web Push): `worker/push.js` (VAPID podpis + šifrování RFC 8291 přes WebCrypto, bez knihoven), cron každých 15 min (`scheduled` v index.js, `triggers` ve wrangler.jsonc) pošle 30 min po západu, když je kurník otevřený, max 1× denně (`settings` klíč `fox-notified`). Odběry v tabulce `push_subs`, API `POST /api/push` (subscribe/unsubscribe). Tajný klíč `VAPID_PRIVATE_KEY` je jen v Cloudflare (Secret) a lokálně v `.dev.vars` (gitignore), NIKDY do chatu. Veřejný klíč je v push.js a settings.js. Na iPhonu jen po „Přidat na plochu“.
- `worker/index.js`: API `/api/eggs` (GET stav, POST {day, delta ±1, who}) a `/api/coop` (POST {action open/close, day, time HH:MM, who}). `worker/achievements.js`: pravidla odznaků (vyhodnocuje server).
- Databáze Cloudflare D1 `slepice-db` (binding DB). Schéma a historie změn jsou v `schema.sql`. Změny DB dělá uživatel v D1 Console, VŽDY dřív, než se pushne kód, který je potřebuje.
- Lokální náhled: `.claude/launch.json` „slepice“ (port 4403) spouští `tools/dev-server.mjs`. Ten pouští OPRAVDOVÝ worker nad SQLite v paměti (node:sqlite), `/dev/sql?q=` spustí SQL jen lokálně. `wrangler dev` tu nefunguje. Node je v `%USERPROFILE%\nodejs`.
- Hlídej, aby se hlavní stránka vešla na mobil 375×812 bez scrollu.
- Plán achievementů je v `ACHIEVEMENTY.md`.

## Stav (4. 12. 2026)
- Na ostré verzi běží: počítadlo, zvuky, profily, grafika (košík, farma, nebe).
- HOTOVO JEN LOKÁLNĚ (commitnuto, NEpushnuto): achievementy + Síň slávy, kurník, záložky a stránka Grafy.
- ČEKÁ SE na uživatele: v D1 Console musí spustit CREATE TABLE achievements a CREATE TABLE coop (přesné příkazy jsou v `schema.sql`). Až napíše „hotovo“: `git push`, počkat na deploy, otestovat ostré API (+1 a hned −1 zpět), poslat odkaz.
- Před ostrým startem: reset databáze, aby „První vejce“ dostal opravdu první, kdo půjde do kurníku:
  `DELETE FROM eggs; DELETE FROM achievements; DELETE FROM coop; DELETE FROM sqlite_sequence;`
  Uživatelům pak smazat starou kopii: zavřít a znovu otevřít appku (localStorage se přepíše ze serveru, odznaky se „neviděné“ ukážou znovu).
- Nápady do budoucna: tipy na přikrm a slepičí fakty (původní fáze 5).
