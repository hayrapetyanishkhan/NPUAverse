SELECT 1 FROM users u WHERE u.user_id = $1 AND u.is_active AND email_access_allowed(u.is_verified)
      AND EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = u.user_id AND r.name IN ('student', 'lecturer'))
