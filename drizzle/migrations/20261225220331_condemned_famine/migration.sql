CREATE TABLE `word_list_words` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`list_id` integer NOT NULL,
	`position` integer NOT NULL,
	`char_text` text NOT NULL,
	`pinyin_text` text DEFAULT '' NOT NULL,
	CONSTRAINT `fk_word_list_words_list_id_word_lists_id_fk` FOREIGN KEY (`list_id`) REFERENCES `word_lists`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `word_lists` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`user_id` text NOT NULL,
	`parent_id` integer,
	`name` text NOT NULL,
	`position` integer NOT NULL,
	CONSTRAINT `fk_word_lists_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_word_lists_parent_id_word_lists_id_fk` FOREIGN KEY (`parent_id`) REFERENCES `word_lists`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX `word_list_words_word_idx` ON `word_list_words` (`list_id`,`char_text`,`pinyin_text`);--> statement-breakpoint
CREATE INDEX `word_list_words_char_text_idx` ON `word_list_words` (`char_text`);--> statement-breakpoint
CREATE UNIQUE INDEX `word_lists_name_idx` ON `word_lists` (`user_id`,`name`) WHERE "word_lists"."parent_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `word_lists_section_name_idx` ON `word_lists` (`parent_id`,`name`) WHERE "word_lists"."parent_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `word_lists_user_id_idx` ON `word_lists` (`user_id`);