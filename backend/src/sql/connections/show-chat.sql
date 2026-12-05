UPDATE chat_participants
SET is_hidden = FALSE
WHERE chat_id = $1 AND user_id = $2 AND left_at_utc IS NULL
RETURNING chat_id;
