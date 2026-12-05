SELECT DISTINCT r.resource_id AS id, r.title, r.resource_type AS type,
       r.resource_url AS url, r.description_text AS description,
       s.subject_id AS "subjectId", s.name AS subject,
       trim(concat_ws(' ', u.first_name, u.last_name)) AS author,
       COALESCE(r.published_date, r.created_at_utc::date) AS date
FROM resources r
JOIN subjects s ON s.subject_id = r.subject_id
JOIN users u ON u.user_id = r.uploaded_by_user_id
WHERE NOT r.is_deleted AND (
  EXISTS (SELECT 1 FROM resource_access_users rau
          WHERE rau.resource_id = r.resource_id AND rau.user_id = $1)
  OR EXISTS (SELECT 1 FROM resource_groups rg
             JOIN resource_access_grants rag ON rag.group_subject_id = rg.group_subject_id
             WHERE rg.resource_id = r.resource_id AND rag.student_user_id = $1
               AND rag.grant_status = 'active')
  OR EXISTS (SELECT 1 FROM resource_groups rg
             JOIN group_subjects gs ON gs.group_subject_id = rg.group_subject_id
             JOIN students st ON st.group_id = gs.group_id
             WHERE rg.resource_id = r.resource_id AND st.user_id = $1)
)
ORDER BY date DESC, id DESC
