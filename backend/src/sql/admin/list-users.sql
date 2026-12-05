SELECT
    u.user_id AS id,
    u.first_name AS name,
    u.last_name AS surname,
    u.email,
    array_agg(r.name ORDER BY r.name) AS roles,
    s.group_id AS "groupId",
    g.name AS "groupName",
    l.department_id AS "departmentId",
    d.name AS "departmentName",
    u.is_active AS "active",
    u.is_verified AS verified,
    u.created_at_utc AS "registeredDate",
    s.graduation_date AS "graduationDate",
    COALESCE(s.is_archived, FALSE) AS archived
FROM users u
-- Deleted identities remain as anonymous authors of shared content.
JOIN user_roles ur ON ur.user_id = u.user_id
JOIN roles r ON r.role_id = ur.role_id
LEFT JOIN students s ON s.user_id = u.user_id
LEFT JOIN academic_groups g ON g.group_id = s.group_id
LEFT JOIN lecturers l ON l.user_id = u.user_id
LEFT JOIN departments d ON d.department_id = l.department_id
WHERE u.deleted_at_utc IS NULL
GROUP BY u.user_id, s.group_id, g.name, l.department_id, d.name,
    s.graduation_date, s.is_archived
ORDER BY u.created_at_utc DESC;
