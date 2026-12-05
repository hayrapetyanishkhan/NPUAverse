UPDATE registration_challenges
SET completion_token_hash = $2, expires_at_utc = $3
WHERE email = $1;
