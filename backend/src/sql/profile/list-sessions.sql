SELECT session_id AS id, user_agent AS "userAgent", host(ip_address) AS "ipAddress",
    created_at_utc AS "createdAt", expires_at_utc AS "expiresAt",
    token_hash = $2 AS current
FROM user_sessions
JOIN platform_security_settings security ON security.singleton
WHERE user_id = $1 AND revoked_at_utc IS NULL AND expires_at_utc > CURRENT_TIMESTAMP
  AND COALESCE(last_active_at_utc, created_at_utc) > CURRENT_TIMESTAMP
      - make_interval(mins => security.session_timeout_minutes)
ORDER BY created_at_utc DESC;
