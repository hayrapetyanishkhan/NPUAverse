SELECT password_hash FROM users WHERE user_id = $1 FOR UPDATE;
