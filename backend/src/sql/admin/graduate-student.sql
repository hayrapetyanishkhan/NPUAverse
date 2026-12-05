UPDATE students SET graduation_date = $2::date, is_archived = TRUE
WHERE user_id = $1 RETURNING user_id;
