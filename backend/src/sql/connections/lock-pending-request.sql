SELECT connection_id
FROM connections
WHERE connection_id = $1 AND requester_user_id = $2 AND connection_status = 'pending'
FOR UPDATE;
