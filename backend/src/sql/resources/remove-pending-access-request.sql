DELETE FROM resource_access_requests
WHERE student_user_id = $1 AND group_subject_id = $2 AND request_status = 'pending';
