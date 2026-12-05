UPDATE resources SET title = $3, description_text = $4, subject_id = $5,
    resource_type = 'mixed', resource_url = NULL
WHERE resource_id = $1 AND uploaded_by_user_id = $2 AND NOT is_deleted
RETURNING resource_id;
