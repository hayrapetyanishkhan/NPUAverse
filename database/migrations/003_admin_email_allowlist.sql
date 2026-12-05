BEGIN;

CREATE TABLE IF NOT EXISTS admin_email_allowlist (
    email VARCHAR(255) PRIMARY KEY,
    CHECK (email = lower(email) AND email ~ '^[^[:space:]@]+@polytechnic[.]am$')
);

-- Preserve verified admins during the first upgrade only.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_description
                   WHERE objoid = 'admin_email_allowlist'::regclass
                     AND classoid = 'pg_class'::regclass AND objsubid = 0) THEN
        INSERT INTO admin_email_allowlist (email)
        SELECT lower(u.email) FROM users u
        JOIN user_roles ur USING (user_id)
        JOIN roles r USING (role_id)
        WHERE r.name = 'admin' AND u.is_verified AND u.deleted_at_utc IS NULL
          AND lower(u.email) ~ '^[^[:space:]@]+@polytechnic[.]am$'
        ON CONFLICT DO NOTHING;
        COMMENT ON TABLE admin_email_allowlist IS 'University addresses approved for administrator access.';
    END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS admin_signin_challenges (
    user_id INTEGER PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
    code_hash CHAR(64) NOT NULL,
    attempts SMALLINT NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
    created_at_utc TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at_utc TIMESTAMPTZ NOT NULL
);

COMMIT;
