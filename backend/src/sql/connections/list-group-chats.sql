SELECT c.chat_id AS id, mine.is_pinned AS pinned, mine.is_archived AS archived, mine.is_muted AS muted, c.chat_name AS name,
       c.created_by_user_id AS "createdByUserId",
       c.group_subject_id IS NOT NULL AS "subjectChat"
FROM chats c
JOIN chat_participants mine ON mine.chat_id = c.chat_id AND mine.user_id = $1
WHERE c.chat_type = 'group' AND NOT mine.is_hidden AND mine.left_at_utc IS NULL
ORDER BY (c.chat_id = $2::integer) DESC NULLS LAST, c.chat_id DESC
LIMIT 50
