UPDATE chat_participants
SET left_at_utc = CURRENT_TIMESTAMP, left_voluntarily = TRUE,
    is_hidden = TRUE,
    last_cleared_message_id = COALESCE((
      SELECT max(message_id) FROM messages WHERE chat_id = $1
    ), 0)
WHERE chat_id = $1 AND user_id = $2 AND left_at_utc IS NULL
RETURNING user_id;
