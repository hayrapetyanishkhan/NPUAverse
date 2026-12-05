SELECT 1 FROM blocked_users
WHERE (blocking_user_id = $1 AND blocked_user_id = $2)
   OR (blocking_user_id = $2 AND blocked_user_id = $1)
LIMIT 1;
