INSERT INTO resource_access_grants
  (student_user_id, group_subject_id, grant_status, granted_via, granted_by_user_id)
SELECT $1, $2, 'pending', 'lecturer', $3
WHERE EXISTS (SELECT 1 FROM students WHERE user_id = $1)
ON CONFLICT (student_user_id, group_subject_id) DO NOTHING
RETURNING grant_id AS id
