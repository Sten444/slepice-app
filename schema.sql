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

-- Změny k už existující databázi (spouští se jen jednou, v konzoli D1):
-- 2026-12-04: sloupec „kdo vejce zapsal“
-- ALTER TABLE eggs ADD COLUMN who TEXT;
