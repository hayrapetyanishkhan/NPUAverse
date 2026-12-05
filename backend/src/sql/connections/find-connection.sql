SELECT * FROM connections WHERE
        (requester_user_id = $1 AND target_user_id = $2) OR (requester_user_id = $2 AND target_user_id = $1) FOR UPDATE
