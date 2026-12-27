CREATE TABLE `grammar_sentences` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`user_id` text NOT NULL,
	`point_id` text NOT NULL,
	`zh` text NOT NULL,
	`marked` text NOT NULL,
	`en` text NOT NULL,
	`gap` text,
	`created_at` datetime NOT NULL,
	CONSTRAINT `fk_grammar_sentences_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX `grammar_sentences_sentence_idx` ON `grammar_sentences` (`user_id`,`point_id`,`zh`);