SELECT c.chat_id, c.created_by_user_id, c.group_subject_id
FROM chats c
JOIN chat_participants mine ON mine.chat_id = c.chat_id
  AND mine.user_id = $2 AND mine.left_at_utc IS NULL
WHERE c.chat_id = $1 AND c.chat_type = 'group'
FOR UPDATE OF c;
