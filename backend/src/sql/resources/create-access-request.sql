INSERT INTO resource_access_requests (student_user_id, group_subject_id)
SELECT $1, gs.group_subject_id
FROM group_subjects gs
WHERE gs.group_subject_id = $2
  AND EXISTS (SELECT 1 FROM students WHERE user_id = $1)
  AND EXISTS (
    SELECT 1 FROM resource_groups rg
    JOIN resources r ON r.resource_id = rg.resource_id AND NOT r.is_deleted
    WHERE rg.group_subject_id = gs.group_subject_id
  )
  AND NOT EXISTS (
    SELECT 1 FROM students st WHERE st.user_id = $1 AND st.group_id = gs.group_id
  )
  AND NOT EXISTS (
    SELECT 1 FROM resource_access_grants rag
    WHERE rag.student_user_id = $1 AND rag.group_subject_id = $2
      AND rag.grant_status = 'active'
  )
  AND NOT EXISTS (
    SELECT 1 FROM resource_access_requests rar
    WHERE rar.student_user_id = $1 AND rar.group_subject_id = $2
      AND rar.request_status = 'pending'
  )
RETURNING request_id AS id, group_subject_id AS "assignmentId",
          request_status AS status, requested_at_utc AS date;
