SELECT rf.file_name AS name, r.resource_id AS id
FROM resource_files rf
JOIN resources r ON r.resource_id = rf.resource_id AND NOT r.is_deleted
WHERE rf.file_url = $2 AND (
  ($3::boolean AND r.uploaded_by_user_id = $1 AND EXISTS (
     SELECT 1 FROM group_subjects gs
     WHERE gs.subject_id = r.subject_id AND gs.lecturer_user_id = $1))
  OR ($4::boolean AND EXISTS (
     SELECT 1 FROM resource_access_users rau
     WHERE rau.resource_id = r.resource_id AND rau.user_id = $1))
  OR ($4::boolean AND EXISTS (SELECT 1 FROM resource_groups rg
             JOIN resource_access_grants rag ON rag.group_subject_id = rg.group_subject_id
             WHERE rg.resource_id = r.resource_id AND rag.student_user_id = $1
               AND rag.grant_status = 'active'))
  OR ($4::boolean AND EXISTS (SELECT 1 FROM resource_groups rg
             JOIN group_subjects gs ON gs.group_subject_id = rg.group_subject_id
             JOIN students st ON st.group_id = gs.group_id
             WHERE rg.resource_id = r.resource_id AND st.user_id = $1))
)
