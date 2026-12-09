CREATE TABLE `staging_staff_access` (
	`slot` integer PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT "staging_singleton" CHECK("staging_staff_access"."slot" = 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `staging_staff_access_user_id_unique` ON `staging_staff_access` (`user_id`);