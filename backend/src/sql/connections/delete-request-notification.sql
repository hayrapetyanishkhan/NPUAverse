DELETE FROM notifications
WHERE related_connection_id = $1 AND notification_type = 'connection_request';
