SELECT s.user_id AS id, trim(concat_ws(' ', u.first_name, u.last_name)) AS "fullName",
       u.email, g.name AS "groupName"
FROM students s
JOIN users u ON u.user_id = s.user_id
LEFT JOIN academic_groups g ON g.group_id = s.group_id
WHERE u.is_active AND email_access_allowed(u.is_verified)
  AND ($1 = '' OR trim(concat_ws(' ', u.first_name, u.last_name)) ILIKE '%' || $1 || '%'
       OR u.email ILIKE '%' || $1 || '%')
ORDER BY "fullName", s.user_id
LIMIT 100
