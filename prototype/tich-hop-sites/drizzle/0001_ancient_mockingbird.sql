CREATE TABLE `customer_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`request_payload` text NOT NULL,
	`visit_id` text NOT NULL,
	`status` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`visit_id`) REFERENCES `dining_visits`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "order_status" CHECK("customer_orders"."status" IN ('pending','confirmed','cancelled'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `customer_orders_request_id_unique` ON `customer_orders` (`request_id`);--> statement-breakpoint
CREATE INDEX `orders_by_visit` ON `customer_orders` (`visit_id`,`created_at`,`id`);--> statement-breakpoint
CREATE TABLE `dining_visits` (
	`id` text PRIMARY KEY NOT NULL,
	`table_no` integer NOT NULL,
	`status` text NOT NULL,
	`started_at` text NOT NULL,
	`closed_at` text,
	CONSTRAINT "visit_table_no" CHECK("dining_visits"."table_no" BETWEEN 1 AND 20),
	CONSTRAINT "visit_status" CHECK("dining_visits"."status" IN ('open','closed'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `one_open_visit_per_table` ON `dining_visits` (`table_no`) WHERE "dining_visits"."status" = 'open';--> statement-breakpoint
CREATE TABLE `order_lines` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_id` text NOT NULL,
	`dish_id` text NOT NULL,
	`name` text NOT NULL,
	`price` integer NOT NULL,
	`price_status` text NOT NULL,
	`qty` integer NOT NULL,
	`note` text NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `customer_orders`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "line_price_status" CHECK("order_lines"."price_status" IN ('sample','actual')),
	CONSTRAINT "line_quantity" CHECK("order_lines"."qty" BETWEEN 1 AND 20)
);
--> statement-breakpoint
CREATE INDEX `lines_by_order` ON `order_lines` (`order_id`,`id`);