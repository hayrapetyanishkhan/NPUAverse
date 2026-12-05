UPDATE resource_access_requests rar
SET request_status = $3, reviewed_by_user_id = $2,
    reviewed_at_utc = CURRENT_TIMESTAMP
FROM group_subjects gs
WHERE rar.request_id = $1 AND rar.group_subject_id = gs.group_subject_id
  AND gs.lecturer_user_id = $2 AND rar.request_status = 'pending'
RETURNING rar.request_id AS id, rar.student_user_id AS "studentId",
          rar.request_status AS status;
