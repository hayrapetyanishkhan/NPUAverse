DELETE FROM chats c
WHERE c.chat_id = $1 AND c.chat_type = 'group'
  AND c.group_subject_id IS NULL AND c.created_by_user_id = $2
  AND EXISTS (SELECT 1 FROM chat_participants cp
              WHERE cp.chat_id = c.chat_id AND cp.user_id = $2
                AND cp.left_at_utc IS NULL)
RETURNING c.chat_id;
