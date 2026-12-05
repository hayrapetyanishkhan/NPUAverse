INSERT INTO post_comments (post_id, parent_comment_id, author_user_id, content) VALUES ($1,$2,$3,$4) RETURNING comment_id
