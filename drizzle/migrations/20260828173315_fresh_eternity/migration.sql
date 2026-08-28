CREATE TABLE `account` (
	`id` text PRIMARY KEY,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_account_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `character_components` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`key` text NOT NULL,
	`char` text NOT NULL,
	`pinyin` text NOT NULL,
	`notes` text NOT NULL,
	`definition` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `characters` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`key` text NOT NULL,
	`char` text NOT NULL,
	`trad` text NOT NULL,
	`pinyin` text NOT NULL,
	`hsk` integer DEFAULT 999999 NOT NULL,
	`rank` integer DEFAULT 999999 NOT NULL,
	`definitions` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `character_to_character_components` (
	`character_id` integer NOT NULL,
	`component_id` integer NOT NULL,
	`type` text NOT NULL,
	CONSTRAINT `character_to_character_components_pk` PRIMARY KEY(`character_id`, `component_id`),
	CONSTRAINT `fk_character_to_character_components_character_id_characters_id_fk` FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_character_to_character_components_component_id_character_components_id_fk` FOREIGN KEY (`component_id`) REFERENCES `character_components`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `flashcard_directions` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`flashcard_id` integer NOT NULL,
	`direction` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`due` datetime NOT NULL,
	`stability` real NOT NULL,
	`difficulty` real NOT NULL,
	`scheduled_days` integer NOT NULL,
	`learning_steps` integer NOT NULL,
	`reps` integer NOT NULL,
	`lapses` integer NOT NULL,
	`state` text DEFAULT 'new' NOT NULL,
	`last_review` datetime,
	CONSTRAINT `fk_flashcard_directions_flashcard_id_flashcards_id_fk` FOREIGN KEY (`flashcard_id`) REFERENCES `flashcards`(`id`) ON DELETE CASCADE,
	CONSTRAINT `flashcard_directions_flashcard_id_direction_unique` UNIQUE(`flashcard_id`,`direction`)
);
--> statement-breakpoint
CREATE TABLE `flashcard_review_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`flashcard_direction_id` integer NOT NULL,
	`rating` text NOT NULL,
	`reviewed_at` datetime NOT NULL,
	`elapsed_days` integer NOT NULL,
	`scheduled_days` integer NOT NULL,
	`state` text NOT NULL,
	`state_after` text NOT NULL,
	CONSTRAINT `fk_flashcard_review_logs_flashcard_direction_id_flashcard_directions_id_fk` FOREIGN KEY (`flashcard_direction_id`) REFERENCES `flashcard_directions`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `flashcards` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`phrase_id` integer NOT NULL,
	`user_id` text NOT NULL,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `fk_flashcards_phrase_id_phrases_id_fk` FOREIGN KEY (`phrase_id`) REFERENCES `phrases`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_flashcards_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT `flashcards_user_id_phrase_id_unique` UNIQUE(`user_id`,`phrase_id`)
);
--> statement-breakpoint
CREATE TABLE `flashcards_to_tags` (
	`flashcard_id` integer NOT NULL,
	`tag_id` integer NOT NULL,
	CONSTRAINT `flashcards_to_tags_pk` PRIMARY KEY(`flashcard_id`, `tag_id`),
	CONSTRAINT `fk_flashcards_to_tags_flashcard_id_flashcards_id_fk` FOREIGN KEY (`flashcard_id`) REFERENCES `flashcards`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_flashcards_to_tags_tag_id_tags_id_fk` FOREIGN KEY (`tag_id`) REFERENCES `tags`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `phrases` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`type` text DEFAULT 'word' NOT NULL,
	`key` text NOT NULL,
	`source` text DEFAULT 'CC-CEDICT' NOT NULL,
	`char_text` text NOT NULL,
	`pinyin_text` text NOT NULL,
	`pinyin_text_no_tones` text NOT NULL,
	`hsk` integer DEFAULT 999999 NOT NULL,
	`rank` integer DEFAULT 999999 NOT NULL,
	`definitions` text DEFAULT '[]' NOT NULL,
	`measure_word` text,
	`example_char_text` text,
	`example_pinyin_text` text,
	`example_translation` text
);
--> statement-breakpoint
CREATE TABLE `phrases_to_segments` (
	`phrase_id` integer NOT NULL,
	`segment_id` integer NOT NULL,
	`order` integer NOT NULL,
	`pos` text DEFAULT 'unknown' NOT NULL,
	CONSTRAINT `phrases_to_segments_pk` PRIMARY KEY(`phrase_id`, `segment_id`, `order`),
	CONSTRAINT `fk_phrases_to_segments_phrase_id_phrases_id_fk` FOREIGN KEY (`phrase_id`) REFERENCES `phrases`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_phrases_to_segments_segment_id_phrases_id_fk` FOREIGN KEY (`segment_id`) REFERENCES `phrases`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `session` (
	`id` text PRIMARY KEY,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL UNIQUE,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` text NOT NULL,
	CONSTRAINT `fk_session_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `tags` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`color` text DEFAULT '#000000' NOT NULL,
	CONSTRAINT `fk_tags_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`email` text NOT NULL UNIQUE,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`username` text UNIQUE,
	`display_username` text
);
--> statement-breakpoint
CREATE TABLE `verification` (
	`id` text PRIMARY KEY,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `account_userId_idx` ON `account` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `character_components_key_idx` ON `character_components` (`key`);--> statement-breakpoint
CREATE UNIQUE INDEX `characters_key_idx` ON `characters` (`key`);--> statement-breakpoint
CREATE INDEX `characters_char_idx` ON `characters` (`char`);--> statement-breakpoint
CREATE INDEX `characters_pinyin_idx` ON `characters` (`pinyin`);--> statement-breakpoint
CREATE INDEX `fsrs_state_due_idx` ON `flashcard_directions` (`due`);--> statement-breakpoint
CREATE UNIQUE INDEX `phrases_key_idx` ON `phrases` (`key`);--> statement-breakpoint
CREATE INDEX `phrases_char_text_idx` ON `phrases` (`char_text`);--> statement-breakpoint
CREATE INDEX `phrases_pinyin_text_idx` ON `phrases` (`pinyin_text`);--> statement-breakpoint
CREATE INDEX `phrases_pinyin_text_no_tones_idx` ON `phrases` (`pinyin_text_no_tones`);--> statement-breakpoint
CREATE INDEX `session_userId_idx` ON `session` (`user_id`);--> statement-breakpoint
CREATE INDEX `tags_user_id_idx` ON `tags` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `tags_user_id_name_idx` ON `tags` (`user_id`,`name`);--> statement-breakpoint
CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);