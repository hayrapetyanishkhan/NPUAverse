INSERT INTO chats (chat_type, chat_name, created_by_user_id)
VALUES ('group', $1, $2)
RETURNING chat_id;
