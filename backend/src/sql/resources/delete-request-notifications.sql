DELETE FROM notifications
WHERE related_request_id IN (
  SELECT request_id FROM resource_access_requests
  WHERE request_id = $1 AND student_user_id = $2 AND request_status = 'pending'
);
