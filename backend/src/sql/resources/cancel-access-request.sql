DELETE FROM resource_access_requests
WHERE request_id = $1 AND student_user_id = $2 AND request_status = 'pending'
RETURNING request_id AS id;
