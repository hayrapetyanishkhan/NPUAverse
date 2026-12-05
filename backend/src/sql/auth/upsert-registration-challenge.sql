insert into registration_challenges (email, role_name, code_hash, expires_at_utc)
        values ($1, $2, $3, $4) on conflict (email) do update set role_name = excluded.role_name,
        code_hash = excluded.code_hash, expires_at_utc = excluded.expires_at_utc, created_at_utc = excluded.created_at_utc,
        attempts = 0, verified_at_utc = null, completion_token_hash = null
        where registration_challenges.created_at_utc <= current_timestamp - interval '1 minute'
        returning created_at_utc, expires_at_utc
