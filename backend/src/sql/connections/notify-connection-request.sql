INSERT INTO notifications (recipient_user_id, sender_user_id, notification_type, message_text, related_connection_id)
        VALUES ($1,$2,'connection_request',$3,$4)
