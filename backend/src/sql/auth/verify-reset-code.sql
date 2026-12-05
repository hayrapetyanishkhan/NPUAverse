update password_reset_codes set is_used = true, used_at_utc = current_timestamp,
        completion_token_hash = $2, completion_token_expires_at_utc = $3 where password_reset_id = $1
