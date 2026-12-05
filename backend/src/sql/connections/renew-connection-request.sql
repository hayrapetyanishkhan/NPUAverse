UPDATE connections SET requester_user_id = $1, target_user_id = $2,
            connection_status = 'pending', responded_at_utc = NULL, created_at_utc = CURRENT_TIMESTAMP
            WHERE connection_id = $3 RETURNING connection_id
