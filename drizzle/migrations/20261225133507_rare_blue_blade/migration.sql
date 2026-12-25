ALTER TABLE `reader_texts` ADD `origin` text DEFAULT 'user' NOT NULL;--> statement-breakpoint
ALTER TABLE `reader_texts` ADD `is_daily` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `reader_texts` ADD `finished_at` datetime;--> statement-breakpoint
CREATE UNIQUE INDEX `reader_texts_daily_idx` ON `reader_texts` (`user_id`) WHERE "reader_texts"."is_daily" = 1;