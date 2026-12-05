SELECT gs.group_subject_id AS id,
       gs.subject_id AS "subjectId",
       s.name AS subject,
       gs.group_id AS "groupId",
       g.name AS "group",
       trim(concat_ws(' ', u.first_name, u.last_name)) AS lecturer,
       EXISTS (
         SELECT 1 FROM resource_access_grants rag
         WHERE rag.group_subject_id = gs.group_subject_id
           AND rag.student_user_id = $1 AND rag.grant_status = 'active'
       ) OR EXISTS (
         SELECT 1 FROM students st
         WHERE st.user_id = $1 AND st.group_id = gs.group_id
       ) OR EXISTS (
         SELECT 1 FROM resource_groups rg
         JOIN resource_access_users rau ON rau.resource_id = rg.resource_id
         JOIN resources r ON r.resource_id = rg.resource_id AND NOT r.is_deleted
         WHERE rg.group_subject_id = gs.group_subject_id AND rau.user_id = $1
       ) AS "hasAccess",
       recent.request_id AS "requestId",
       recent.request_status AS "requestStatus"
FROM group_subjects gs
JOIN subjects s ON s.subject_id = gs.subject_id
JOIN academic_groups g ON g.group_id = gs.group_id
JOIN users u ON u.user_id = gs.lecturer_user_id AND u.is_active
LEFT JOIN LATERAL (
  SELECT request_id, request_status
  FROM resource_access_requests rar
  WHERE rar.group_subject_id = gs.group_subject_id
    AND rar.student_user_id = $1
    AND rar.request_status <> 'approved'
  ORDER BY requested_at_utc DESC, request_id DESC
  LIMIT 1
) recent ON TRUE
WHERE EXISTS (
  SELECT 1 FROM resource_groups rg
  JOIN resources r ON r.resource_id = rg.resource_id AND NOT r.is_deleted
  WHERE rg.group_subject_id = gs.group_subject_id
)
ORDER BY g.name, s.name, gs.group_subject_id;
