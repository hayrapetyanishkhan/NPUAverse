UPDATE chat_participants member
SET left_at_utc = CURRENT_TIMESTAMP, is_hidden = TRUE,
    last_cleared_message_id = COALESCE((
      SELECT max(message_id) FROM messages WHERE chat_id = $1
    ), 0)
WHERE member.chat_id = $1 AND member.user_id = $2
  AND member.left_at_utc IS NULL
RETURNING user_id;
