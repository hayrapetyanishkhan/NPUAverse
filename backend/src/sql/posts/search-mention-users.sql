SELECT user_id AS id,
       email,
       concat_ws(' ', first_name, last_name) AS name,
       COALESCE(avatar_url, CASE WHEN EXISTS (
         SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = users.user_id AND r.name = 'lecturer'
       ) THEN '/assets/images/professor.png' WHEN EXISTS (
    SELECT 1 FROM user_roles ur2 JOIN roles r2 ON r2.role_id = ur2.role_id
    WHERE ur2.user_id = users.user_id AND r2.name = 'student'
  ) THEN '/assets/images/student.png' ELSE '/assets/images/costumer-service.png' END) AS avatar
FROM users
WHERE is_active
  AND email_access_allowed(is_verified)
  AND user_id <> $1
  AND EXISTS (
    SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
    WHERE ur.user_id = users.user_id AND r.name IN ('student', 'lecturer')
  )
  AND (
    email ILIKE '%' || $2 || '%'
    OR concat_ws(' ', first_name, last_name) ILIKE '%' || $2 || '%'
  )
ORDER BY first_name, last_name, user_id
LIMIT 8;
