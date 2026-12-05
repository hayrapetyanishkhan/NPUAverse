INSERT INTO posts (author_user_id, post_type, content, group_id, visibility)
        VALUES ($1, $2, $3, $4, $5) RETURNING post_id
