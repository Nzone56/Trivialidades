CREATE TABLE `play_answers` (
	`play_id` text NOT NULL,
	`question_id` text NOT NULL,
	`shown_at` integer NOT NULL,
	`answered_at` integer,
	`option_id` text,
	`is_correct` integer DEFAULT false NOT NULL,
	`elapsed_ms` integer DEFAULT 0 NOT NULL,
	`points` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`play_id`, `question_id`),
	FOREIGN KEY (`play_id`) REFERENCES `plays`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`option_id`) REFERENCES `question_options`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `plays` (
	`id` text PRIMARY KEY NOT NULL,
	`trivia_id` text NOT NULL,
	`user_id` text NOT NULL,
	`display_name` text NOT NULL,
	`layout` text NOT NULL,
	`started_at` integer NOT NULL,
	`finished_at` integer,
	`score` integer DEFAULT 0 NOT NULL,
	`correct_count` integer DEFAULT 0 NOT NULL,
	`total_ms` integer DEFAULT 0 NOT NULL,
	`is_ranked` integer DEFAULT false NOT NULL,
	`abandoned` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`trivia_id`) REFERENCES `trivias`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `plays_trivia_user_idx` ON `plays` (`trivia_id`,`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `plays_ranked_unique` ON `plays` (`trivia_id`,`user_id`) WHERE "plays"."is_ranked" = 1;--> statement-breakpoint
CREATE UNIQUE INDEX `plays_open_unique` ON `plays` (`trivia_id`,`user_id`) WHERE "plays"."finished_at" IS NULL;