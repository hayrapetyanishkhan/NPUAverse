INSERT INTO admin_signin_challenges (user_id, code_hash, expires_at_utc)
SELECT u.user_id, $2, $3
FROM users u JOIN admin_email_allowlist allowlist ON allowlist.email = lower(u.email)
JOIN user_roles ur USING (user_id) JOIN roles r USING (role_id)
WHERE lower(u.email) = $1 AND u.is_active AND u.is_verified AND r.name = 'admin'
ON CONFLICT (user_id) DO UPDATE SET code_hash = EXCLUDED.code_hash,
    expires_at_utc = EXCLUDED.expires_at_utc, attempts = 0, created_at_utc = CURRENT_TIMESTAMP
WHERE admin_signin_challenges.created_at_utc <= CURRENT_TIMESTAMP - INTERVAL '1 minute'
RETURNING user_id;
