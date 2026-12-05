UPDATE posts SET is_deleted = true, deleted_at_utc = CURRENT_TIMESTAMP
        WHERE post_id = $1 AND is_deleted = false
