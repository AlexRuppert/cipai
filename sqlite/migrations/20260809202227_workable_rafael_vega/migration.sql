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
  CONSTRAINT `fk_account_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE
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
CREATE TABLE `character_to_character_components` (
  `character_id` integer NOT NULL,
  `component_id` integer NOT NULL,
  `type` text NOT NULL,
  CONSTRAINT `custom_name` PRIMARY KEY (`character_id`, `component_id`),
  CONSTRAINT `fk_character_to_character_components_character_id_characters_id_fk` FOREIGN KEY (`character_id`) REFERENCES `characters` (`id`),
  CONSTRAINT `fk_character_to_character_components_component_id_character_components_id_fk` FOREIGN KEY (`component_id`) REFERENCES `character_components` (`id`)
);

--> statement-breakpoint
CREATE TABLE `characters` (
  `id` integer PRIMARY KEY AUTOINCREMENT,
  `key` text NOT NULL,
  `char` text NOT NULL,
  `trad` text NOT NULL,
  `pinyin` text NOT NULL,
  `hsk` integer NOT NULL,
  `rank` integer NOT NULL,
  `definitions` text NOT NULL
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
  CONSTRAINT `fk_session_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE
);

--> statement-breakpoint
CREATE TABLE `tags` (
  `id` integer PRIMARY KEY AUTOINCREMENT,
  `name` text NOT NULL UNIQUE,
  `color` text DEFAULT '#000000' NOT NULL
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
CREATE INDEX `account_userId_idx` ON `account` (`user_id`);

--> statement-breakpoint
CREATE UNIQUE INDEX `character_components_key_idx` ON `character_components` (`key`);

--> statement-breakpoint
CREATE INDEX `characters_key_idx` ON `characters` (`key`);

--> statement-breakpoint
CREATE INDEX `session_userId_idx` ON `session` (`user_id`);

--> statement-breakpoint
CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);