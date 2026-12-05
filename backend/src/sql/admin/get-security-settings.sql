SELECT require_email_verification AS "requireEmailVerification",
       session_timeout_minutes AS "sessionTimeoutMinutes"
FROM platform_security_settings
WHERE singleton;
