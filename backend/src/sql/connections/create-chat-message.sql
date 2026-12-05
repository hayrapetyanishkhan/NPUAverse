INSERT INTO messages (chat_id, sender_user_id, text) VALUES ($1,$2,$3) RETURNING message_id, sent_at_utc
