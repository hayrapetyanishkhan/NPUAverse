INSERT INTO chats (chat_type, created_by_user_id) VALUES ('private', $1) RETURNING chat_id
