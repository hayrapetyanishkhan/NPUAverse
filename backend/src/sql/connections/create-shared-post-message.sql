INSERT INTO messages (chat_id, sender_user_id, text, shared_post_id)
        VALUES ($1,$2,$3,$4) RETURNING message_id
