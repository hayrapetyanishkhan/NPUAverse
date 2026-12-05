UPDATE users SET avatar_url = $2 WHERE user_id = $1 RETURNING avatar_url;
