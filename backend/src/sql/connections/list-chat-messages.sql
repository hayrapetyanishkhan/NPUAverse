SELECT m.message_id AS id, m.chat_id AS "chatId", m.sender_user_id AS "senderId",
      (recipient.read_at_utc IS NULL AND recipient.user_id IS NOT NULL) AS unread,
      (recipient.user_id IS NOT NULL AND recipient.delivered_at_utc IS NULL) AS "needsDelivery",
      EXISTS (
        SELECT 1 FROM message_receipts receipt
        LEFT JOIN user_settings settings ON settings.user_id = receipt.user_id
        WHERE receipt.message_id = m.message_id AND receipt.read_at_utc IS NOT NULL
          AND COALESCE(settings.privacy_settings->>'showReadReceipts', 'true') = 'true'
      ) AS seen,
      EXISTS (
        SELECT 1 FROM message_receipts receipt
        WHERE receipt.message_id = m.message_id AND receipt.delivered_at_utc IS NOT NULL
      ) AS delivered,
      m.text, m.media_url AS "mediaUrl", m.media_name AS "mediaName",
      m.media_type AS "mediaType", m.sent_at_utc AS timestamp,
      m.message_kind AS "messageKind", m.call_type AS "callType",
      m.call_duration_seconds AS "callDurationSeconds",
      trim(concat_ws(' ', sender.first_name, sender.last_name)) AS "senderName",
      COALESCE(sender.avatar_url, CASE WHEN EXISTS (
        SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = sender.user_id AND r.name = 'lecturer'
      ) THEN '/assets/images/professor.png' WHEN EXISTS (
    SELECT 1 FROM user_roles ur2 JOIN roles r2 ON r2.role_id = ur2.role_id
    WHERE ur2.user_id = sender.user_id AND r2.name = 'student'
  ) THEN '/assets/images/student.png' ELSE '/assets/images/costumer-service.png' END) AS "senderAvatar",
      m.shared_post_id AS "postId",
      p.content AS "postText", p.post_type AS "postType", p.visibility AS "postVisibility",
      trim(concat_ws(' ', author.first_name, author.last_name)) AS "postAuthor",
      (SELECT file_url FROM post_attachments pa WHERE pa.post_id = p.post_id AND pa.file_type LIKE 'image/%' ORDER BY attachment_id LIMIT 1) AS "postImage"
    FROM messages m
    JOIN chat_participants mine ON mine.chat_id = m.chat_id AND mine.user_id = $2
    LEFT JOIN message_receipts recipient ON recipient.message_id = m.message_id AND recipient.user_id = $2
    JOIN users sender ON sender.user_id = m.sender_user_id
    LEFT JOIN posts p ON p.post_id = m.shared_post_id AND NOT p.is_deleted
    LEFT JOIN users author ON author.user_id = p.author_user_id
    WHERE m.chat_id = ANY($1) AND mine.left_at_utc IS NULL
      AND m.message_id > mine.last_cleared_message_id
    ORDER BY m.sent_at_utc, m.message_id
