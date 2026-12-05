WITH removed_push AS (DELETE FROM push_subscriptions WHERE user_id = $1),
removed_admin_codes AS (DELETE FROM admin_signin_challenges WHERE user_id = $1),
removed_settings AS (DELETE FROM user_settings WHERE user_id = $1),
removed_blocks AS (DELETE FROM blocked_users WHERE blocking_user_id = $1 OR blocked_user_id = $1),
removed_connections AS (DELETE FROM connections WHERE requester_user_id = $1 OR target_user_id = $1),
cleared_student AS (UPDATE students SET group_id = NULL WHERE user_id = $1),
cleared_lecturer AS (UPDATE lecturers SET department_id = NULL WHERE user_id = $1)
UPDATE user_sessions SET revoked_at_utc = CURRENT_TIMESTAMP
WHERE user_id = $1 AND revoked_at_utc IS NULL;
