CREATE TABLE `reader_text_words` (
	`text_id` integer NOT NULL,
	`phrase_id` integer NOT NULL,
	`count` integer NOT NULL,
	CONSTRAINT `reader_text_words_pk` PRIMARY KEY(`text_id`, `phrase_id`),
	CONSTRAINT `fk_reader_text_words_text_id_reader_texts_id_fk` FOREIGN KEY (`text_id`) REFERENCES `reader_texts`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_reader_text_words_phrase_id_phrases_id_fk` FOREIGN KEY (`phrase_id`) REFERENCES `phrases`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
ALTER TABLE `reader_texts` ADD `pinyin` text;--> statement-breakpoint
ALTER TABLE `reader_texts` ADD `level` integer;--> statement-breakpoint
CREATE INDEX `reader_text_words_phrase_id_idx` ON `reader_text_words` (`phrase_id`);