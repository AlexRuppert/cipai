CREATE TABLE `user_settings` (
	`user_id` text PRIMARY KEY,
	`settings` text NOT NULL,
	CONSTRAINT `fk_user_settings_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
