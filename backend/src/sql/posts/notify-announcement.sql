INSERT INTO notifications (recipient_user_id, sender_user_id, notification_type, message_text, related_post_id)
        SELECT u.user_id, $1, 'announcement', $2, $3 FROM users u WHERE u.user_id <> $1 AND u.is_active AND email_access_allowed(u.is_verified)
        AND (cardinality($4::integer[]) = 0 OR EXISTS (SELECT 1 FROM students s WHERE s.user_id = u.user_id AND s.group_id = ANY($4)))
