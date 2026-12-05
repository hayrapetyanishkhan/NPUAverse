UPDATE user_sessions SET revoked_at_utc = CURRENT_TIMESTAMP
WHERE user_id = $1 AND token_hash <> $2 AND revoked_at_utc IS NULL
RETURNING session_id;
