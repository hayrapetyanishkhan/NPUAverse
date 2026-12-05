DELETE FROM resource_access_grants rag USING group_subjects gs
WHERE rag.grant_id = $1 AND rag.group_subject_id = gs.group_subject_id
  AND gs.lecturer_user_id = $2
RETURNING rag.grant_id AS id
