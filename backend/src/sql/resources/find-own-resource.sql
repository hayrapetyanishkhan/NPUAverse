SELECT resource_id FROM resources
WHERE resource_id = $1 AND uploaded_by_user_id = $2 AND NOT is_deleted
FOR UPDATE;
