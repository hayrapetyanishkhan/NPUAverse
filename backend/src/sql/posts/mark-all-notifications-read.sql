UPDATE notifications
SET is_read = TRUE
WHERE recipient_user_id = $1 AND NOT is_read
RETURNING notification_id;
