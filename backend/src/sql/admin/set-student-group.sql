UPDATE students SET group_id = $2 WHERE user_id = $1 RETURNING user_id;
