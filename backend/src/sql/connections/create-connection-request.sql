INSERT INTO connections (requester_user_id, target_user_id)
            VALUES ($1,$2) RETURNING connection_id
