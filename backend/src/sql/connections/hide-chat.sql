UPDATE chat_participants
SET is_hidden = TRUE,
    last_cleared_message_id = COALESCE((
      SELECT MAX(m.message_id) FROM messages m WHERE m.chat_id = $1
    ), 0)
WHERE chat_id = $1 AND user_id = $2 AND left_at_utc IS NULL
RETURNING chat_id;
