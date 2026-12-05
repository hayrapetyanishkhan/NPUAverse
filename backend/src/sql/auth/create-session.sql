INSERT INTO user_sessions (user_id, token_hash, expires_at_utc, user_agent, ip_address)
VALUES ($1, $2, $3, $4, $5::inet);
