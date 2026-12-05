INSERT INTO messages (
    chat_id, sender_user_id, text, message_kind, call_type, call_duration_seconds
)
VALUES ($1, $2, $3, 'call', $4, $5)
RETURNING message_id, sent_at_utc;
