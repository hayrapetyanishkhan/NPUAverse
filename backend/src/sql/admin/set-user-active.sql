UPDATE users SET is_active = $2 WHERE user_id = $1 RETURNING user_id;
