INSERT INTO resources
  (title, resource_type, resource_url, description_text, subject_id,
   uploaded_by_user_id, published_date)
VALUES ($1, 'mixed', NULL, $2, $3, $4, CURRENT_DATE)
RETURNING resource_id
