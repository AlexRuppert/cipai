ALTER TABLE `character_components` ADD `decomposition` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `character_components` ADD `all_decomposition_items` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_character_components` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`char` text NOT NULL,
	`pinyin` text DEFAULT '' NOT NULL,
	`definition` text DEFAULT '' NOT NULL,
	`decomposition` text DEFAULT '[]' NOT NULL,
	`all_decomposition_items` text DEFAULT '[]' NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_character_components`(`id`, `char`, `pinyin`, `definition`) SELECT `id`, `char`, `pinyin`, `definition` FROM `character_components`;--> statement-breakpoint
DROP TABLE `character_components`;--> statement-breakpoint
ALTER TABLE `__new_character_components` RENAME TO `character_components`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
DROP INDEX IF EXISTS `character_components_key_idx`;--> statement-breakpoint
CREATE UNIQUE INDEX `character_components_char_idx` ON `character_components` (`char`);--> statement-breakpoint
DROP TABLE `character_to_character_components`;