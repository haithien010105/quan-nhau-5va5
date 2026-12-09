ALTER TABLE dishes ADD COLUMN price_status TEXT NOT NULL DEFAULT 'sample'
  CHECK (price_status IN ('sample', 'actual'));
