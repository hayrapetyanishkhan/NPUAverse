SELECT other.user_id AS id,
       EXISTS (
         SELECT 1 FROM user_sessions session
         WHERE session.user_id = other.user_id
           AND session.revoked_at_utc IS NULL
           AND session.expires_at_utc > CURRENT_TIMESTAMP
           AND session.last_active_at_utc > CURRENT_TIMESTAMP - INTERVAL '90 seconds'
       )
       AND COALESCE(settings.privacy_settings->>'showOnlineStatus', 'true') = 'true'
       AND NOT EXISTS (
         SELECT 1 FROM blocked_users blocked
         WHERE (blocked.blocking_user_id = $1 AND blocked.blocked_user_id = other.user_id)
            OR (blocked.blocked_user_id = $1 AND blocked.blocking_user_id = other.user_id)
       ) AS online
FROM chats chat
JOIN chat_participants mine ON mine.chat_id = chat.chat_id AND mine.user_id = $1
JOIN chat_participants theirs ON theirs.chat_id = chat.chat_id AND theirs.user_id <> $1
JOIN users other ON other.user_id = theirs.user_id
LEFT JOIN user_settings settings ON settings.user_id = other.user_id
WHERE chat.chat_type = 'private' AND NOT mine.is_hidden
  AND other.is_active AND email_access_allowed(other.is_verified);
