UPDATE user_sessions SET revoked_at_utc = CURRENT_TIMESTAMP
WHERE user_id = $1 AND session_id = $2 AND token_hash <> $3
    AND revoked_at_utc IS NULL RETURNING session_id;
