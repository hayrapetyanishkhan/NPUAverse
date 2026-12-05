UPDATE users SET is_verified = TRUE WHERE user_id = $1 RETURNING user_id;
