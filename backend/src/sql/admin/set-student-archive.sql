UPDATE students SET is_archived = $2 WHERE user_id = $1 RETURNING user_id;
