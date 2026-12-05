SELECT u.user_id AS id,
       u.first_name AS name,
       u.last_name AS surname,
       u.email,
       COALESCE(u.avatar_url, CASE
         WHEN EXISTS (
           SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
           WHERE ur.user_id = u.user_id AND r.name = 'lecturer'
         ) THEN '/assets/images/professor.png'
         ELSE '/assets/images/student.png'
       END) AS avatar,
       CASE WHEN EXISTS (
         SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
         WHERE ur.user_id = u.user_id AND r.name = 'lecturer'
       ) THEN 'Lecturer' ELSE 'Student' END AS role,
       g.name AS "groupName",
       d.name AS department
FROM users u
LEFT JOIN students s ON s.user_id = u.user_id
LEFT JOIN academic_groups g ON g.group_id = s.group_id
LEFT JOIN lecturers l ON l.user_id = u.user_id
LEFT JOIN departments d ON d.department_id = l.department_id
WHERE u.user_id <> $1
  AND NOT EXISTS (SELECT 1 FROM blocked_users b WHERE
    (b.blocking_user_id = $1 AND b.blocked_user_id = u.user_id) OR
    (b.blocked_user_id = $1 AND b.blocking_user_id = u.user_id))
  AND u.is_active AND email_access_allowed(u.is_verified)
  AND EXISTS (
    SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
    WHERE ur.user_id = u.user_id AND r.name IN ('student', 'lecturer')
  )
  AND (
    trim(concat_ws(' ', u.first_name, u.last_name)) ILIKE '%' || $2 || '%'
    OR u.email ILIKE '%' || $2 || '%'
  )
ORDER BY u.first_name, u.last_name, u.user_id
LIMIT 30;
