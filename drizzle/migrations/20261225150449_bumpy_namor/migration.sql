CREATE TABLE `reader_text_explanations` (
	`text_id` integer NOT NULL,
	`sentence` text NOT NULL,
	`explanation` text NOT NULL,
	CONSTRAINT `reader_text_explanations_pk` PRIMARY KEY(`text_id`, `sentence`),
	CONSTRAINT `fk_reader_text_explanations_text_id_reader_texts_id_fk` FOREIGN KEY (`text_id`) REFERENCES `reader_texts`(`id`) ON DELETE CASCADE
);
