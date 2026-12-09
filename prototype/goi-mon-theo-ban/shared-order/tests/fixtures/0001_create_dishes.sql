CREATE TABLE IF NOT EXISTS dishes (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  price INTEGER NOT NULL CHECK (typeof(price) = 'integer' AND price BETWEEN 0 AND 1000000000),
  category TEXT NOT NULL CHECK (category IN ('bò','gà','cá_hải_sản','ốc_ếch','rau','khác')),
  note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 200),
  visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dishes_public ON dishes (visible, created_at, id);
