SELECT c.chat_id AS id, mine.is_pinned AS pinned, mine.is_archived AS archived, mine.is_muted AS muted, other.user_id AS "recipientUserId",
      trim(concat_ws(' ', other.first_name, other.last_name)) AS name,
      COALESCE(other.avatar_url, CASE WHEN EXISTS (
        SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = other.user_id AND r.name = 'lecturer'
      ) THEN '/assets/images/professor.png' WHEN EXISTS (
    SELECT 1 FROM user_roles ur2 JOIN roles r2 ON r2.role_id = ur2.role_id
    WHERE ur2.user_id = other.user_id AND r2.name = 'student'
  ) THEN '/assets/images/student.png' ELSE '/assets/images/costumer-service.png' END) AS avatar,
      other.email,
      (SELECT r.name FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
       WHERE ur.user_id = other.user_id AND r.name IN ('student', 'lecturer')
       ORDER BY CASE r.name WHEN 'lecturer' THEN 0 ELSE 1 END LIMIT 1) AS role,
      (SELECT ag.name FROM students s JOIN academic_groups ag ON ag.group_id = s.group_id
       WHERE s.user_id = other.user_id) AS "groupName"
    FROM chats c JOIN chat_participants mine ON mine.chat_id = c.chat_id AND mine.user_id = $1
    JOIN chat_participants theirs ON theirs.chat_id = c.chat_id AND theirs.user_id <> $1
    JOIN users other ON other.user_id = theirs.user_id
    WHERE c.chat_type = 'private' AND NOT mine.is_hidden
    ORDER BY (c.chat_id = $2::integer) DESC NULLS LAST, c.chat_id DESC LIMIT 50
