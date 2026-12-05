INSERT INTO saved_posts (post_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING
