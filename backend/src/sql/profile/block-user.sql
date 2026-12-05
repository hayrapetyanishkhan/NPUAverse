INSERT INTO blocked_users (blocking_user_id, blocked_user_id)
SELECT $1, u.user_id FROM users u
WHERE u.user_id = $2 AND u.is_active
ON CONFLICT DO NOTHING RETURNING blocked_user_id;
