INSERT INTO chat_participants (chat_id, user_id)
VALUES ($1, $2)
ON CONFLICT (chat_id, user_id) DO UPDATE
SET left_at_utc = NULL, is_hidden = FALSE, left_voluntarily = FALSE,
    joined_at_utc = CURRENT_TIMESTAMP,
    last_cleared_message_id = COALESCE((
      SELECT max(message_id) FROM messages WHERE chat_id = $1
    ), 0)
WHERE chat_participants.left_at_utc IS NOT NULL
RETURNING user_id;
