SELECT notification_id AS id, notification_type AS type, message_text AS text,
      related_post_id AS "postId", related_chat_id AS "chatId", is_read AS "isRead", created_at_utc AS "createdAt"
      FROM notifications WHERE recipient_user_id = $1 ORDER BY created_at_utc DESC LIMIT 100
