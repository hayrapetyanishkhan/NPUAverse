DELETE FROM blocked_users WHERE blocking_user_id = $1 AND blocked_user_id = $2
RETURNING blocked_user_id;
