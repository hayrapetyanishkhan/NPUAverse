update user_sessions set revoked_at_utc = current_timestamp where user_id = $1 and revoked_at_utc is null
