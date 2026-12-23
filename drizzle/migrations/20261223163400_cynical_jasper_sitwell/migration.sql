ALTER TABLE `phrases` ADD `is_retired` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `phrases` ADD `is_corrected` integer DEFAULT false NOT NULL;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_flashcard_directions` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`flashcard_id` integer NOT NULL,
	`direction` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`due` datetime NOT NULL,
	`stability` real NOT NULL,
	`stability_fast` real DEFAULT 0 NOT NULL,
	`difficulty` real NOT NULL,
	`scheduled_days` real NOT NULL,
	`learning_steps` integer NOT NULL,
	`reps` integer NOT NULL,
	`lapses` integer NOT NULL,
	`state` text DEFAULT 'new' NOT NULL,
	`last_review` datetime,
	CONSTRAINT `fk_flashcard_directions_flashcard_id_flashcards_id_fk` FOREIGN KEY (`flashcard_id`) REFERENCES `flashcards`(`id`) ON DELETE CASCADE,
	CONSTRAINT `flashcard_directions_flashcard_id_direction_unique` UNIQUE(`flashcard_id`,`direction`)
);
--> statement-breakpoint
INSERT INTO `__new_flashcard_directions`(`id`, `flashcard_id`, `direction`, `is_active`, `due`, `stability`, `difficulty`, `scheduled_days`, `learning_steps`, `reps`, `lapses`, `state`, `last_review`) SELECT `id`, `flashcard_id`, `direction`, `is_active`, `due`, `stability`, `difficulty`, `scheduled_days`, `learning_steps`, `reps`, `lapses`, `state`, `last_review` FROM `flashcard_directions`;--> statement-breakpoint
DROP TABLE `flashcard_directions`;--> statement-breakpoint
ALTER TABLE `__new_flashcard_directions` RENAME TO `flashcard_directions`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_flashcard_review_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`flashcard_direction_id` integer NOT NULL,
	`rating` text NOT NULL,
	`reviewed_at` datetime NOT NULL,
	`elapsed_days` real NOT NULL,
	`scheduled_days` real NOT NULL,
	`state` text NOT NULL,
	`state_after` text NOT NULL,
	CONSTRAINT `fk_flashcard_review_logs_flashcard_direction_id_flashcard_directions_id_fk` FOREIGN KEY (`flashcard_direction_id`) REFERENCES `flashcard_directions`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `__new_flashcard_review_logs`(`id`, `flashcard_direction_id`, `rating`, `reviewed_at`, `elapsed_days`, `scheduled_days`, `state`, `state_after`) SELECT `id`, `flashcard_direction_id`, `rating`, `reviewed_at`, `elapsed_days`, `scheduled_days`, `state`, `state_after` FROM `flashcard_review_logs`;--> statement-breakpoint
DROP TABLE `flashcard_review_logs`;--> statement-breakpoint
ALTER TABLE `__new_flashcard_review_logs` RENAME TO `flashcard_review_logs`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `fsrs_state_due_idx` ON `flashcard_directions` (`due`);--> statement-breakpoint
CREATE INDEX `flashcard_review_logs_direction_id_idx` ON `flashcard_review_logs` (`flashcard_direction_id`);--> statement-breakpoint
CREATE INDEX `flashcards_phrase_id_idx` ON `flashcards` (`phrase_id`);--> statement-breakpoint
CREATE INDEX `phrases_retired_idx` ON `phrases` (`id`) WHERE "phrases"."is_retired" = 1;--> statement-breakpoint
CREATE INDEX `phrases_to_segments_segment_id_idx` ON `phrases_to_segments` (`segment_id`);