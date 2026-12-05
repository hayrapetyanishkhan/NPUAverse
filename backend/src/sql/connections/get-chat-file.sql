SELECT m.media_url, m.media_name, m.media_type
FROM messages m
JOIN chat_participants mine ON mine.chat_id = m.chat_id
WHERE m.message_id = $1 AND mine.user_id = $2
  AND mine.left_at_utc IS NULL AND NOT mine.is_hidden
  AND m.message_id > mine.last_cleared_message_id
  AND m.media_url IS NOT NULL;
