DELETE FROM connections
WHERE connection_status = 'accepted'
  AND ((requester_user_id = $1 AND target_user_id = $2)
    OR (requester_user_id = $2 AND target_user_id = $1))
RETURNING connection_id
