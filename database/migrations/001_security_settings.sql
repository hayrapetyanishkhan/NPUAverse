BEGIN;

CREATE TABLE IF NOT EXISTS platform_security_settings (
    singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
    require_email_verification BOOLEAN NOT NULL DEFAULT TRUE,
    session_timeout_minutes INTEGER NOT NULL DEFAULT 30 CHECK (session_timeout_minutes BETWEEN 5 AND 1440)
);

INSERT INTO platform_security_settings DEFAULT VALUES ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION email_access_allowed(verified BOOLEAN)
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
    SELECT verified OR NOT require_email_verification
    FROM platform_security_settings WHERE singleton;
$$;

COMMIT;
