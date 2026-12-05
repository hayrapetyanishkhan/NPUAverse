SELECT rar.request_id AS id,
       rar.group_subject_id AS "assignmentId",
       rar.student_user_id AS "studentId",
       trim(concat_ws(' ', u.first_name, u.last_name)) AS "studentName",
       u.email AS "studentEmail",
       g.name AS "group",
       s.name AS subject,
       rar.request_status AS status,
       rar.requested_at_utc AS date
FROM resource_access_requests rar
JOIN group_subjects gs ON gs.group_subject_id = rar.group_subject_id
JOIN academic_groups g ON g.group_id = gs.group_id
JOIN subjects s ON s.subject_id = gs.subject_id
JOIN users u ON u.user_id = rar.student_user_id
WHERE gs.lecturer_user_id = $1
ORDER BY rar.requested_at_utc DESC, rar.request_id DESC;
