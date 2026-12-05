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
       c.connection_id AS "connectionId"
FROM connections c
JOIN users u ON u.user_id = CASE
  WHEN c.requester_user_id = $1 THEN c.target_user_id ELSE c.requester_user_id END
LEFT JOIN students s ON s.user_id = u.user_id
LEFT JOIN academic_groups g ON g.group_id = s.group_id
LEFT JOIN lecturers l ON l.user_id = u.user_id
LEFT JOIN departments d ON d.department_id = l.department_id
WHERE c.connection_status = 'accepted'
  AND (c.requester_user_id = $1 OR c.target_user_id = $1)
  AND EXISTS (
    SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
    WHERE ur.user_id = u.user_id AND r.name IN ('student', 'lecturer')
  )
ORDER BY u.first_name, u.last_name, u.user_id
