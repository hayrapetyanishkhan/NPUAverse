WITH previous AS (
    SELECT session_timeout_minutes FROM platform_security_settings WHERE singleton FOR UPDATE
), updated AS (
    UPDATE platform_security_settings
    SET require_email_verification = COALESCE($1::boolean, require_email_verification),
        session_timeout_minutes = COALESCE($2::integer, platform_security_settings.session_timeout_minutes)
    FROM previous
    WHERE singleton
    RETURNING require_email_verification, platform_security_settings.session_timeout_minutes,
              previous.session_timeout_minutes AS previous_timeout
), expired_sessions AS (
    UPDATE user_sessions AS session
    SET revoked_at_utc = CURRENT_TIMESTAMP
    FROM updated
    WHERE session.revoked_at_utc IS NULL
      AND session.expires_at_utc > CURRENT_TIMESTAMP
      AND $2::integer IS NOT NULL
      AND COALESCE(session.last_active_at_utc, session.created_at_utc) <= CURRENT_TIMESTAMP
          - make_interval(mins => LEAST(updated.session_timeout_minutes, updated.previous_timeout))
)
SELECT require_email_verification AS "requireEmailVerification",
       session_timeout_minutes AS "sessionTimeoutMinutes"
FROM updated;
