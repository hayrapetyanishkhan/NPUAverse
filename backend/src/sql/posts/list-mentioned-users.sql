SELECT user_id AS id,
       email,
       concat_ws(' ', first_name, last_name) AS name
FROM users
WHERE is_active AND email_access_allowed(is_verified) AND lower(email) = ANY($1::text[])
  AND EXISTS (
    SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
    WHERE ur.user_id = users.user_id AND r.name IN ('student', 'lecturer')
  );
