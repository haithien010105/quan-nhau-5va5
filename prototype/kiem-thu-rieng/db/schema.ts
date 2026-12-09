import { sql } from "drizzle-orm";
import { check, index, uniqueIndex, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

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

export const diningVisits = sqliteTable('dining_visits', {
  id: text('id').primaryKey().notNull(),
  tableNo: integer('table_no').notNull(),
  status: text('status').notNull(),
  startedAt: text('started_at').notNull(),
  closedAt: text('closed_at'),
}, t => [
  uniqueIndex('one_open_visit_per_table').on(t.tableNo).where(sql`${t.status} = 'open'`),
  check('visit_table_no', sql`${t.tableNo} BETWEEN 1 AND 20`),
  check('visit_status', sql`${t.status} IN ('open','closed')`),
]);

export const customerOrders = sqliteTable('customer_orders', {
  id: text('id').primaryKey().notNull(),
  requestId: text('request_id').notNull().unique(),
  requestPayload: text('request_payload').notNull(),
  visitId: text('visit_id').notNull().references(() => diningVisits.id),
  status: text('status').notNull(),
  createdAt: text('created_at').notNull(),
}, t => [
  index('orders_by_visit').on(t.visitId,t.createdAt,t.id),
  check('order_status', sql`${t.status} IN ('pending','confirmed','cancelled')`),
]);

export const orderLines = sqliteTable('order_lines', {
  id: integer('id').primaryKey({autoIncrement:true}),
  orderId: text('order_id').notNull().references(() => customerOrders.id),
  dishId: text('dish_id').notNull(),
  name: text('name').notNull(),
  price: integer('price').notNull(),
  priceStatus: text('price_status').notNull(),
  qty: integer('qty').notNull(),
  note: text('note').notNull(),
}, t => [
  index('lines_by_order').on(t.orderId,t.id),
  check('line_price_status', sql`${t.priceStatus} IN ('sample','actual')`),
  check('line_quantity', sql`${t.qty} BETWEEN 1 AND 20`),
]);

// Owner-only bootstrap record for the isolated staging Site.
export const stagingStaffAccess = sqliteTable('staging_staff_access', {
  slot: integer('slot').primaryKey(),
  userId: text('user_id').notNull().unique(),
  createdAt: text('created_at').notNull(),
}, t => [check('staging_singleton', sql`${t.slot} = 1`)]);
