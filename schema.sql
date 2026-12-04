-- Tabulka vajec: každé kliknutí je jeden řádek (+1 nebo -1).
-- Díky tomu víme i KDY se vejce zapsalo, to se bude hodit pro achievementy.
CREATE TABLE IF NOT EXISTS eggs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,
  delta INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_eggs_day ON eggs(day);
