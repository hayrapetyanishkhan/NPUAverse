SELECT u.user_id AS id, u.email, u.first_name AS "firstName",
    u.last_name AS "lastName", u.bio, u.avatar_url AS "avatarUrl",
    g.name AS "groupName", d.name AS department
FROM users u
LEFT JOIN students s ON s.user_id = u.user_id
LEFT JOIN academic_groups g ON g.group_id = s.group_id
LEFT JOIN lecturers l ON l.user_id = u.user_id
LEFT JOIN departments d ON d.department_id = l.department_id
WHERE u.user_id = $1;
