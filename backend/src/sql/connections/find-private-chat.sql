SELECT c.chat_id FROM chats c
    JOIN chat_participants a ON a.chat_id = c.chat_id AND a.user_id = $1
    JOIN chat_participants b ON b.chat_id = c.chat_id AND b.user_id = $2
    WHERE c.chat_type = 'private' AND (SELECT count(*) FROM chat_participants cp WHERE cp.chat_id = c.chat_id) = 2
    ORDER BY c.chat_id LIMIT 1
