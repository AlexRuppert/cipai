CREATE TABLE `training_items` (
	`user_id` text NOT NULL,
	`training` text NOT NULL,
	`item` text NOT NULL,
	`answers` text NOT NULL,
	`is_soon` integer NOT NULL,
	`is_left_out` integer NOT NULL,
	CONSTRAINT `training_items_pk` PRIMARY KEY(`user_id`, `training`, `item`),
	CONSTRAINT `fk_training_items_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
