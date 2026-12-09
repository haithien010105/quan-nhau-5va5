-- Prototype schema for a new test database only. Generate the production migration
-- from the Sites Drizzle schema and do not apply both versions to one database.
CREATE TABLE dining_visits (
  id TEXT PRIMARY KEY NOT NULL,
  table_no INTEGER NOT NULL CHECK(table_no BETWEEN 1 AND 20),
  status TEXT NOT NULL CHECK(status IN ('open','closed')),
  started_at TEXT NOT NULL,
  closed_at TEXT
);
CREATE UNIQUE INDEX one_open_visit_per_table ON dining_visits(table_no) WHERE status = 'open';
CREATE TABLE customer_orders (
  id TEXT PRIMARY KEY NOT NULL,
  request_id TEXT NOT NULL UNIQUE,
  request_payload TEXT NOT NULL,
  visit_id TEXT NOT NULL REFERENCES dining_visits(id),
  status TEXT NOT NULL CHECK(status IN ('pending','confirmed','cancelled')),
  created_at TEXT NOT NULL
);
CREATE INDEX orders_by_visit ON customer_orders(visit_id, created_at, id);
CREATE TABLE order_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES customer_orders(id),
  dish_id TEXT NOT NULL,
  name TEXT NOT NULL,
  price INTEGER NOT NULL,
  price_status TEXT NOT NULL CHECK(price_status IN ('sample','actual')),
  qty INTEGER NOT NULL CHECK(qty BETWEEN 1 AND 20),
  note TEXT NOT NULL
);
CREATE INDEX lines_by_order ON order_lines(order_id, id);
