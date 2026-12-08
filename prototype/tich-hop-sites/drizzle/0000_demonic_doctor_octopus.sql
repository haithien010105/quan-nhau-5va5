CREATE TABLE `dishes` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`price` integer NOT NULL,
	`category` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`visible` integer DEFAULT 1 NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`price_status` text DEFAULT 'sample' NOT NULL,
	CONSTRAINT "dish_name" CHECK(length(trim("dishes"."name")) BETWEEN 1 AND 100),
	CONSTRAINT "dish_price" CHECK(typeof("dishes"."price") = 'integer' AND "dishes"."price" BETWEEN 0 AND 1000000000),
	CONSTRAINT "dish_category" CHECK("dishes"."category" IN ('bò','gà','cá_hải_sản','ốc_ếch','rau','khác')),
	CONSTRAINT "dish_note" CHECK(length("dishes"."note") <= 200),
	CONSTRAINT "dish_visible" CHECK("dishes"."visible" IN (0, 1)),
	CONSTRAINT "dish_revision" CHECK("dishes"."revision" > 0),
	CONSTRAINT "dish_price_status" CHECK("dishes"."price_status" IN ('sample', 'actual'))
);
--> statement-breakpoint
CREATE INDEX `idx_dishes_public` ON `dishes` (`visible`,`created_at`,`id`);--> statement-breakpoint
CREATE TABLE `menu_seed_markers` (
	`seed_key` text PRIMARY KEY NOT NULL,
	`run_token` text NOT NULL,
	`item_count` integer NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT "seed_item_count" CHECK("menu_seed_markers"."item_count" = 49)
);
