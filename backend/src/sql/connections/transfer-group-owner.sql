UPDATE chats SET created_by_user_id = $2
WHERE chat_id = $1 AND created_by_user_id = $3
RETURNING chat_id;
