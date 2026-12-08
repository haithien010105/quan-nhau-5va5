import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const dishes = sqliteTable("dishes", {
  id: text("id").primaryKey().notNull(),
  name: text("name").notNull(),
  price: integer("price").notNull(),
  category: text("category").notNull(),
  note: text("note").notNull().default(""),
  visible: integer("visible").notNull().default(1),
  revision: integer("revision").notNull().default(1),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  priceStatus: text("price_status").notNull().default("sample"),
}, t => [
  index("idx_dishes_public").on(t.visible, t.createdAt, t.id),
  check("dish_name", sql`length(trim(${t.name})) BETWEEN 1 AND 100`),
  check("dish_price", sql`typeof(${t.price}) = 'integer' AND ${t.price} BETWEEN 0 AND 1000000000`),
  check("dish_category", sql`${t.category} IN ('bò','gà','cá_hải_sản','ốc_ếch','rau','khác')`),
  check("dish_note", sql`length(${t.note}) <= 200`),
  check("dish_visible", sql`${t.visible} IN (0, 1)`),
  check("dish_revision", sql`${t.revision} > 0`),
  check("dish_price_status", sql`${t.priceStatus} IN ('sample', 'actual')`),
]);

export const menuSeedMarkers = sqliteTable("menu_seed_markers", {
  seedKey: text("seed_key").primaryKey().notNull(),
  runToken: text("run_token").notNull(),
  itemCount: integer("item_count").notNull(),
  createdAt: text("created_at").notNull(),
}, t => [check("seed_item_count", sql`${t.itemCount} = 49`)]);
