UPDATE connections SET connection_status = 'accepted', responded_at_utc = CURRENT_TIMESTAMP
      WHERE connection_id = $1 AND target_user_id = $2 AND connection_status = 'pending'
      RETURNING requester_user_id, connection_id
