CREATE TABLE `skipped_phrases` (
	`user_id` text NOT NULL,
	`phrase_id` integer NOT NULL,
	`until` datetime NOT NULL,
	CONSTRAINT `skipped_phrases_pk` PRIMARY KEY(`user_id`, `phrase_id`),
	CONSTRAINT `fk_skipped_phrases_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_skipped_phrases_phrase_id_phrases_id_fk` FOREIGN KEY (`phrase_id`) REFERENCES `phrases`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `skipped_phrases_phrase_id_idx` ON `skipped_phrases` (`phrase_id`);