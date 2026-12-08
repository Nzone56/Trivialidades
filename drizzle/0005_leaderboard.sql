ALTER TABLE `plays` ADD `hidden` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE VIEW `leaderboard` AS SELECT id AS play_id, trivia_id, display_name, score, correct_count, total_ms, finished_at,
    RANK() OVER (PARTITION BY trivia_id ORDER BY score DESC, total_ms ASC) AS rank
    FROM plays
    WHERE is_ranked = 1 AND finished_at IS NOT NULL AND abandoned = 0 AND hidden = 0;