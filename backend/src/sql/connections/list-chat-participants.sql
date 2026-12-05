SELECT cp.user_id, c.chat_type FROM chat_participants cp
JOIN chats c ON c.chat_id = cp.chat_id
WHERE cp.chat_id = $1 AND cp.left_at_utc IS NULL;
