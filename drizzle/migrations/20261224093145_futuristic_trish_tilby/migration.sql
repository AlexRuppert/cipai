CREATE TABLE `reader_texts` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`user_id` text NOT NULL,
	`content` text NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `fk_reader_texts_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `reader_texts_user_id_idx` ON `reader_texts` (`user_id`);