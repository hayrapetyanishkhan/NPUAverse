UPDATE chat_participants
SET is_hidden = FALSE
WHERE chat_id = $1;
