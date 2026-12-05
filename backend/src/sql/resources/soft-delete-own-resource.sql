UPDATE resources SET is_deleted = TRUE, deleted_at_utc = CURRENT_TIMESTAMP
WHERE resource_id = $1 AND uploaded_by_user_id = $2 AND NOT is_deleted
RETURNING resource_id;
