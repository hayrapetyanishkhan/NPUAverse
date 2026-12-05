UPDATE user_sessions s
SET last_active_at_utc = CURRENT_TIMESTAMP
FROM platform_security_settings security
WHERE security.singleton AND s.token_hash = $1 AND s.user_id = $2
  AND s.revoked_at_utc IS NULL AND s.expires_at_utc > CURRENT_TIMESTAMP
  AND COALESCE(s.last_active_at_utc, s.created_at_utc) > CURRENT_TIMESTAMP
      - make_interval(mins => security.session_timeout_minutes)
RETURNING s.session_id;
