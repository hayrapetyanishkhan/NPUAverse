SELECT c.chat_id AS id, c.chat_name AS name
FROM chats c
JOIN chat_participants cp ON cp.chat_id = c.chat_id AND cp.user_id = $1
WHERE c.chat_type = 'group' AND cp.left_at_utc IS NULL
  AND ($2 = '' OR c.chat_name ILIKE '%' || $2 || '%')
ORDER BY c.chat_name, c.chat_id
LIMIT 100
