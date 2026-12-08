CREATE TABLE `correct_options` (
	`question_id` text PRIMARY KEY NOT NULL,
	`option_id` text NOT NULL,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`option_id`) REFERENCES `question_options`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `question_options` (
	`id` text PRIMARY KEY NOT NULL,
	`question_id` text NOT NULL,
	`position` integer NOT NULL,
	`label` text DEFAULT '' NOT NULL,
	`image_path` text,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `question_options_question_idx` ON `question_options` (`question_id`,`position`);--> statement-breakpoint
CREATE TABLE `questions` (
	`id` text PRIMARY KEY NOT NULL,
	`trivia_id` text NOT NULL,
	`position` integer NOT NULL,
	`prompt` text DEFAULT '' NOT NULL,
	`image_path` text,
	`audio_path` text,
	`audio_duration_ms` integer,
	`timer_seconds` integer,
	`points` integer,
	`audio` text DEFAULT '{}' NOT NULL,
	FOREIGN KEY (`trivia_id`) REFERENCES `trivias`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `questions_trivia_idx` ON `questions` (`trivia_id`,`position`);--> statement-breakpoint
CREATE TABLE `trivias` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`cover_path` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`theme` text DEFAULT '{}' NOT NULL,
	`intro` text DEFAULT '{}' NOT NULL,
	`settings` text DEFAULT '{}' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`published_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `trivias_slug_unique` ON `trivias` (`slug`);--> statement-breakpoint
CREATE INDEX `trivias_status_idx` ON `trivias` (`status`);