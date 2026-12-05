select p.password_reset_id, p.user_id from password_reset_codes p
        join users u on u.user_id = p.user_id where lower(u.email) = $1 and p.is_used = true
        and p.completion_token_hash = $2 and p.completion_token_expires_at_utc > current_timestamp
        and u.is_active = true for update of p
