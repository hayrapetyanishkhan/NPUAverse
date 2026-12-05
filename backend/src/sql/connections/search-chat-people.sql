WITH eligible AS (
  SELECT u.user_id AS id,
         trim(concat_ws(' ', u.first_name, u.last_name)) AS name,
         u.email,
         COALESCE(u.avatar_url, CASE WHEN EXISTS (
           SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = u.user_id AND r.name = 'lecturer'
         ) THEN '/assets/images/professor.png' WHEN EXISTS (
    SELECT 1 FROM user_roles ur2 JOIN roles r2 ON r2.role_id = ur2.role_id
    WHERE ur2.user_id = u.user_id AND r2.name = 'student'
  ) THEN '/assets/images/student.png' ELSE '/assets/images/costumer-service.png' END) AS avatar,
         EXISTS (
           SELECT 1 FROM connections c
           WHERE c.connection_status = 'accepted'
             AND ((c.requester_user_id = $1 AND c.target_user_id = u.user_id)
               OR (c.target_user_id = $1 AND c.requester_user_id = u.user_id))
         ) AS connected,
         EXISTS (
           SELECT 1 FROM chats c
           JOIN chat_participants mine ON mine.chat_id = c.chat_id AND mine.user_id = $1
           JOIN chat_participants theirs ON theirs.chat_id = c.chat_id AND theirs.user_id = u.user_id
           JOIN messages m ON m.chat_id = c.chat_id
           WHERE c.chat_type = 'private'
           GROUP BY c.chat_id HAVING count(m.message_id) >= 2
         ) AS frequent,
         EXISTS (
           SELECT 1 FROM chats c
           JOIN chat_participants mine ON mine.chat_id = c.chat_id AND mine.user_id = $1
           JOIN chat_participants theirs ON theirs.chat_id = c.chat_id AND theirs.user_id = u.user_id
           WHERE c.chat_type = 'group'
             AND mine.left_at_utc IS NULL AND theirs.left_at_utc IS NULL
         ) AS group_member
  FROM users u
  WHERE u.user_id <> $1 AND u.is_active AND email_access_allowed(u.is_verified)
    AND NOT EXISTS (SELECT 1 FROM blocked_users b
      WHERE (b.blocking_user_id = $1 AND b.blocked_user_id = u.user_id)
         OR (b.blocked_user_id = $1 AND b.blocking_user_id = u.user_id))
    AND EXISTS (
      SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
      WHERE ur.user_id = u.user_id AND r.name IN ('student', 'lecturer')
    )
    AND ($3::integer IS NULL OR u.user_id = $3)
    AND ($2 = '' OR trim(concat_ws(' ', u.first_name, u.last_name)) ILIKE '%' || $2 || '%'
         OR u.email ILIKE '%' || $2 || '%')
)
SELECT id, name, email, avatar,
       CASE WHEN connected THEN 'Connected Users'
            WHEN frequent THEN 'Frequently Contacted Users'
            ELSE 'Group Members' END AS category
FROM eligible
WHERE connected OR frequent OR group_member
ORDER BY CASE WHEN connected THEN 0 WHEN frequent THEN 1 ELSE 2 END, name, id
LIMIT 100
