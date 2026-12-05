SELECT u.user_id AS id, u.first_name AS name, u.last_name AS surname,
      u.email,
      COALESCE(u.avatar_url, CASE WHEN EXISTS (
        SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = u.user_id AND r.name = 'lecturer'
      ) THEN '/assets/images/professor.png' WHEN EXISTS (
    SELECT 1 FROM user_roles ur2 JOIN roles r2 ON r2.role_id = ur2.role_id
    WHERE ur2.user_id = u.user_id AND r2.name = 'student'
  ) THEN '/assets/images/student.png' ELSE '/assets/images/costumer-service.png' END) AS avatar,
      g.name AS "groupName", d.name AS department,
      CASE WHEN EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = u.user_id AND r.name = 'lecturer') THEN 'Lecturer' ELSE 'Student' END AS role,
      c.connection_id AS "connectionId", c.connection_status, c.requester_user_id
    FROM users u
    JOIN user_roles ur2 ON ur2.user_id = u.user_id JOIN roles r2 ON r2.role_id = ur2.role_id
    LEFT JOIN students s ON s.user_id = u.user_id LEFT JOIN academic_groups g ON g.group_id = s.group_id
    LEFT JOIN lecturers l ON l.user_id = u.user_id LEFT JOIN departments d ON d.department_id = l.department_id
    LEFT JOIN connections c ON (c.requester_user_id = $1 AND c.target_user_id = u.user_id)
      OR (c.target_user_id = $1 AND c.requester_user_id = u.user_id)
    WHERE u.user_id <> $1 AND u.is_active AND email_access_allowed(u.is_verified) AND r2.name IN ('student', 'lecturer')
      AND NOT EXISTS (SELECT 1 FROM blocked_users b WHERE
        (b.blocking_user_id = $1 AND b.blocked_user_id = u.user_id) OR
        (b.blocked_user_id = $1 AND b.blocking_user_id = u.user_id))
    GROUP BY u.user_id, g.name, d.name, c.connection_id
    ORDER BY CASE WHEN c.connection_status = 'pending' AND c.target_user_id = $1 THEN 0 ELSE 1 END, u.user_id DESC LIMIT 30
