UPDATE message_receipts receipt
SET delivered_at_utc = COALESCE(receipt.delivered_at_utc, CURRENT_TIMESTAMP),
    read_at_utc = CASE WHEN message.chat_id = $2 THEN COALESCE(receipt.read_at_utc, CURRENT_TIMESTAMP)
                       ELSE receipt.read_at_utc END
FROM messages message
JOIN chat_participants mine ON mine.chat_id = message.chat_id AND mine.user_id = $1
WHERE receipt.message_id = message.message_id AND receipt.user_id = $1
  AND message.message_id = ANY($3::integer[])
  AND mine.left_at_utc IS NULL AND NOT mine.is_hidden
  AND message.message_id > mine.last_cleared_message_id
  AND (receipt.delivered_at_utc IS NULL OR (message.chat_id = $2 AND receipt.read_at_utc IS NULL));
