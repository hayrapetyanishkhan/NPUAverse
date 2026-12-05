SELECT message.message_id
FROM messages message
JOIN chat_participants participant ON participant.chat_id = message.chat_id
WHERE message.chat_id = $1 AND message.message_id = $2
  AND participant.user_id = $3 AND NOT participant.is_hidden
  AND participant.left_at_utc IS NULL
  AND message.message_id > participant.last_cleared_message_id
  AND message.message_kind = 'text';
