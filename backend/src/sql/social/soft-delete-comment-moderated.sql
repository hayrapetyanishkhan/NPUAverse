UPDATE post_comments
SET is_deleted = TRUE, deleted_at_utc = CURRENT_TIMESTAMP
WHERE comment_id = $1 AND NOT is_deleted;
