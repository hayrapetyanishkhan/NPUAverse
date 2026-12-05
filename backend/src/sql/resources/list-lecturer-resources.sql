SELECT r.resource_id AS id, r.title, r.resource_type AS type,
       r.resource_url AS url, r.description_text AS description,
       s.subject_id AS "subjectId", s.name AS subject,
       trim(concat_ws(' ', u.first_name, u.last_name)) AS author,
       COALESCE(r.published_date, r.created_at_utc::date) AS date
FROM resources r
JOIN subjects s ON s.subject_id = r.subject_id
JOIN users u ON u.user_id = r.uploaded_by_user_id
WHERE r.uploaded_by_user_id = $1 AND NOT r.is_deleted
  AND EXISTS (SELECT 1 FROM group_subjects gs
              WHERE gs.subject_id = r.subject_id AND gs.lecturer_user_id = $1)
ORDER BY r.created_at_utc DESC, r.resource_id DESC
