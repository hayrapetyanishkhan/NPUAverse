SELECT u.user_id AS id, concat_ws(' ', u.first_name, u.last_name) AS name,
    u.email, b.created_at_utc AS "blockedDate",
    COALESCE(u.avatar_url, CASE WHEN EXISTS (
      SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
      WHERE ur.user_id = u.user_id AND r.name = 'lecturer'
    ) THEN '/assets/images/professor.png' WHEN EXISTS (
      SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
      WHERE ur.user_id = u.user_id AND r.name = 'student'
    ) THEN '/assets/images/student.png' ELSE '/assets/images/costumer-service.png' END) AS avatar
FROM blocked_users b JOIN users u ON u.user_id = b.blocked_user_id
WHERE b.blocking_user_id = $1 ORDER BY b.created_at_utc DESC;
