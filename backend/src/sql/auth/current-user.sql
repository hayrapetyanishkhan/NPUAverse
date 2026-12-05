SELECT u.user_id, u.email, u.first_name, u.last_name, u.avatar_url,
       array_agg(r.name ORDER BY r.name) AS roles
FROM user_sessions s
JOIN users u ON u.user_id = s.user_id
JOIN user_roles ur ON ur.user_id = u.user_id
JOIN roles r ON r.role_id = ur.role_id
JOIN platform_security_settings security ON security.singleton
WHERE s.token_hash = $1
  AND s.expires_at_utc > CURRENT_TIMESTAMP
  AND s.revoked_at_utc IS NULL
  AND COALESCE(s.last_active_at_utc, s.created_at_utc) > CURRENT_TIMESTAMP
      - make_interval(mins => security.session_timeout_minutes)
  AND u.is_active
  AND email_access_allowed(u.is_verified)
GROUP BY u.user_id
HAVING NOT bool_or(r.name = 'admin') OR (u.is_verified AND EXISTS (
    SELECT 1 FROM admin_email_allowlist WHERE email = lower(u.email)
));
