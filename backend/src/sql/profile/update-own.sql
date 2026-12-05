UPDATE users SET first_name = $2, last_name = $3, bio = $4
WHERE user_id = $1 RETURNING user_id;
