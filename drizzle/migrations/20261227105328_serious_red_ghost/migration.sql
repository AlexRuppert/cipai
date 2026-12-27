CREATE TABLE `grammar_states` (
	`user_id` text NOT NULL,
	`point_id` text NOT NULL,
	`state` text NOT NULL,
	CONSTRAINT `grammar_states_pk` PRIMARY KEY(`user_id`, `point_id`),
	CONSTRAINT `fk_grammar_states_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
