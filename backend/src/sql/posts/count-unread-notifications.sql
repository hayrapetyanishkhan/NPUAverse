SELECT count(*)::integer AS unread_count
FROM notifications
WHERE recipient_user_id = $1 AND NOT is_read;
