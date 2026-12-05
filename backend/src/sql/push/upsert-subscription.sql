INSERT INTO push_subscriptions (endpoint, user_id, public_key, auth_key, time_zone)
VALUES ($1, $2, $3, $4, $5)
ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id,
    public_key = EXCLUDED.public_key, auth_key = EXCLUDED.auth_key, time_zone = EXCLUDED.time_zone;
