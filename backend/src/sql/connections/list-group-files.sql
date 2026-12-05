SELECT media_url FROM messages
WHERE chat_id = $1 AND media_url IS NOT NULL;
