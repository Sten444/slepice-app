-- Tabulka vajec: každé kliknutí je jeden řádek (+1 nebo -1).
-- Díky tomu víme i KDY a KDO vejce zapsal, to se hodí pro achievementy.
CREATE TABLE IF NOT EXISTS eggs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,
  delta INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  who TEXT
);
CREATE INDEX IF NOT EXISTS idx_eggs_day ON eggs(day);

-- Odemčené achievementy. id je unikátní, takže každý jde získat jen jednou.
-- Osobní mají v id i jméno (např. "ranni-ptace:dan"), roční i rok ("novy-rok-2027").
CREATE TABLE IF NOT EXISTS achievements (
  id TEXT PRIMARY KEY,
  who TEXT,
  unlocked_at TEXT NOT NULL DEFAULT (datetime('now')),
  detail TEXT
);

-- Kurník: každé otevření a zavření je jeden řádek.
-- time = čas, který zadal člověk (třeba otevřel v 6:15, ale zapsal to až v 7:00).
CREATE TABLE IF NOT EXISTS coop (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,
  day TEXT NOT NULL,
  time TEXT NOT NULL,
  who TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Nastavení appky (klíč = hodnota), společné pro celé hejno.
-- flock = hejno. Teď je jen jedno („domov“), později tu budou hejna cizích lidí.
-- Klíče: setup (úvodní otázky hotové), place (obec jako JSON, nebo prázdné = průměr ČR),
--        sales (prodej vajec 1/0)
CREATE TABLE IF NOT EXISTS settings (
  flock TEXT NOT NULL DEFAULT 'domov',
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  PRIMARY KEY (flock, key)
);

-- Prodej vajec (jen když si to hejno zapne v Nastavení).
-- price = cena za jedno vejce v Kč, paid = 1 zaplaceno / 0 dluží
CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  flock TEXT NOT NULL DEFAULT 'domov',
  day TEXT NOT NULL,
  buyer TEXT NOT NULL,
  count INTEGER NOT NULL,
  price REAL NOT NULL,
  paid INTEGER NOT NULL DEFAULT 0,
  who TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Upozornění na telefon (Web Push): jeden řádek = jeden telefon s povoleným upozorněním.
-- endpoint = „adresa schránky“ telefonu, p256dh a auth = jeho klíče pro šifrování zprávy.
CREATE TABLE IF NOT EXISTS push_subs (
  endpoint TEXT PRIMARY KEY,
  flock TEXT NOT NULL DEFAULT 'domov',
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  who TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  coop INTEGER NOT NULL DEFAULT 1,   -- chce upozornění na kurník (1/0)
  eggs INTEGER NOT NULL DEFAULT 1    -- chce upozornění na nová vejce (1/0)
);

-- Změny k už existující databázi (spouští se jen jednou, v konzoli D1):
-- 2026-12-04: sloupec „kdo vejce zapsal“
--   ALTER TABLE eggs ADD COLUMN who TEXT;
-- 2026-12-04: tabulky achievements a coop (příkazy CREATE TABLE výše)
-- 2026-12-04: tabulka settings (příkaz CREATE TABLE výše)
-- 2026-12-04: tabulka sales (příkaz CREATE TABLE výše)
-- 2026-12-04: tabulka push_subs (příkaz CREATE TABLE výše)
-- 2026-12-05: přepínače kurník / vejce u upozornění
--   ALTER TABLE push_subs ADD COLUMN coop INTEGER NOT NULL DEFAULT 1;
--   ALTER TABLE push_subs ADD COLUMN eggs INTEGER NOT NULL DEFAULT 1;
