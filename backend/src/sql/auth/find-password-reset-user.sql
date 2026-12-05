SELECT user_id FROM users WHERE lower(email) = $1 AND is_active;
