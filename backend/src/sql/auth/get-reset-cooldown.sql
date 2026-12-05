select created_at_utc, expires_at_utc from password_reset_codes
        where user_id = $1 order by created_at_utc desc limit 1
