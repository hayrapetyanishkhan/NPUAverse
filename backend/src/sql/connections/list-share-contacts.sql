SELECT DISTINCT u.user_id AS id, trim(concat_ws(' ', u.first_name, u.last_name)) AS name,
      COALESCE(u.avatar_url, CASE WHEN EXISTS (
        SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = u.user_id AND r.name = 'lecturer'
      ) THEN '/assets/images/professor.png' WHEN EXISTS (
    SELECT 1 FROM user_roles ur2 JOIN roles r2 ON r2.role_id = ur2.role_id
    WHERE ur2.user_id = u.user_id AND r2.name = 'student'
  ) THEN '/assets/images/student.png' ELSE '/assets/images/costumer-service.png' END) AS avatar,
      u.email FROM users u WHERE u.is_active AND email_access_allowed(u.is_verified) AND u.user_id <> $1
      AND NOT EXISTS (SELECT 1 FROM blocked_users b WHERE
        (b.blocking_user_id = $1 AND b.blocked_user_id = u.user_id) OR
        (b.blocked_user_id = $1 AND b.blocking_user_id = u.user_id))
      AND EXISTS (
        SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = u.user_id AND r.name IN ('student', 'lecturer')
      )
      AND (EXISTS (SELECT 1 FROM connections c WHERE c.connection_status = 'accepted'
        AND ((c.requester_user_id = $1 AND c.target_user_id = u.user_id)
          OR (c.target_user_id = $1 AND c.requester_user_id = u.user_id)))
        OR EXISTS (SELECT 1 FROM chat_participants mine JOIN chat_participants theirs ON theirs.chat_id = mine.chat_id
          JOIN chats c ON c.chat_id = mine.chat_id AND c.chat_type = 'private'
          WHERE mine.user_id = $1 AND theirs.user_id = u.user_id)) ORDER BY name
