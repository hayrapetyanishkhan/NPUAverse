SELECT 1 FROM post_comments WHERE comment_id = $1 AND post_id = $2 AND parent_comment_id IS NULL AND NOT is_deleted
