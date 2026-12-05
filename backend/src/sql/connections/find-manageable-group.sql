SELECT chat.chat_id
FROM chats chat
JOIN chat_participants owner ON owner.chat_id = chat.chat_id
  AND owner.user_id = $2 AND owner.left_at_utc IS NULL
WHERE chat.chat_id = $1 AND chat.chat_type = 'group'
  AND chat.group_subject_id IS NULL AND chat.created_by_user_id = $2;
