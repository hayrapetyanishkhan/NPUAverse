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
       CASE WHEN EXISTS (
         SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
         WHERE ur.user_id = u.user_id AND r.name = 'lecturer'
       ) THEN 'Lecturer' ELSE 'Student' END AS role,
       (SELECT COUNT(*)::INTEGER FROM connections accepted
        WHERE accepted.connection_status = 'accepted'
          AND (accepted.requester_user_id = u.user_id OR accepted.target_user_id = u.user_id)
          AND EXISTS (
            SELECT 1 FROM user_roles other_role
            JOIN roles visible_role ON visible_role.role_id = other_role.role_id
            WHERE other_role.user_id = CASE
              WHEN accepted.requester_user_id = u.user_id THEN accepted.target_user_id
              ELSE accepted.requester_user_id
            END
              AND visible_role.name IN ('student', 'lecturer')
          )) AS "connectionCount",
       c.connection_id AS "connectionId", c.connection_status, c.requester_user_id
FROM users u
LEFT JOIN students s ON s.user_id = u.user_id
LEFT JOIN academic_groups g ON g.group_id = s.group_id
LEFT JOIN lecturers l ON l.user_id = u.user_id
LEFT JOIN departments d ON d.department_id = l.department_id
LEFT JOIN connections c ON
  (c.requester_user_id = $1 AND c.target_user_id = u.user_id)
  OR (c.target_user_id = $1 AND c.requester_user_id = u.user_id)
WHERE u.user_id = $2 AND u.is_active AND email_access_allowed(u.is_verified)
  AND NOT EXISTS (SELECT 1 FROM blocked_users b
    WHERE (b.blocking_user_id = $1 AND b.blocked_user_id = $2)
       OR (b.blocked_user_id = $1 AND b.blocking_user_id = $2))
  AND (u.user_id = $1 OR EXISTS (
    SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
    WHERE ur.user_id = u.user_id AND r.name IN ('student', 'lecturer')
  ))
