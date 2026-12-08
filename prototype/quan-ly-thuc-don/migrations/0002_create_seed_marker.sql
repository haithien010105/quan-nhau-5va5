CREATE TABLE IF NOT EXISTS menu_seed_markers (
  seed_key TEXT PRIMARY KEY NOT NULL,
  run_token TEXT NOT NULL,
  item_count INTEGER NOT NULL CHECK (item_count = 49),
  created_at TEXT NOT NULL
);
