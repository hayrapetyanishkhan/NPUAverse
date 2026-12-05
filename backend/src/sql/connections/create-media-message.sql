INSERT INTO messages (chat_id, sender_user_id, text, media_url, media_name, media_type)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING message_id, sent_at_utc;
