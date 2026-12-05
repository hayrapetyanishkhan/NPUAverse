SELECT c.user_id, c.code_hash
FROM admin_signin_challenges c JOIN users u USING (user_id)
JOIN admin_email_allowlist allowlist ON allowlist.email = lower(u.email)
JOIN user_roles ur USING (user_id) JOIN roles r USING (role_id)
WHERE lower(u.email) = $1 AND u.is_active AND u.is_verified AND r.name = 'admin'
  AND c.attempts < 5 AND c.expires_at_utc > CURRENT_TIMESTAMP
FOR UPDATE OF c;
