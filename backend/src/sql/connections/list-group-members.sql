SELECT cp.chat_id AS "chatId", u.user_id AS id,
       trim(concat_ws(' ', u.first_name, u.last_name)) AS name,
       u.email,
       COALESCE(u.avatar_url, CASE WHEN EXISTS (
         SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = u.user_id AND r.name = 'lecturer'
       ) THEN '/assets/images/professor.png' WHEN EXISTS (
    SELECT 1 FROM user_roles ur2 JOIN roles r2 ON r2.role_id = ur2.role_id
    WHERE ur2.user_id = u.user_id AND r2.name = 'student'
  ) THEN '/assets/images/student.png' ELSE '/assets/images/costumer-service.png' END) AS avatar
FROM chat_participants cp
JOIN users u ON u.user_id = cp.user_id
WHERE cp.chat_id = ANY($1) AND cp.left_at_utc IS NULL
ORDER BY name, u.user_id
