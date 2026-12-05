update registration_challenges set verified_at_utc = current_timestamp, completion_token_hash = $2, expires_at_utc = $3 where email = $1
