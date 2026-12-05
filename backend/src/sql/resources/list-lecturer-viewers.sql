SELECT rag.grant_id AS id, rag.student_user_id AS "studentId",
       rag.group_subject_id AS "assignmentId", rag.grant_status AS status,
       trim(concat_ws(' ', u.first_name, u.last_name)) AS "fullName",
       u.email, own_group.name AS "groupName",
       gs.group_id AS "assignedGroupId", assigned_group.name AS "assignedGroupName",
       gs.subject_id AS "subjectId"
FROM resource_access_grants rag
JOIN group_subjects gs ON gs.group_subject_id = rag.group_subject_id
JOIN academic_groups assigned_group ON assigned_group.group_id = gs.group_id
JOIN students s ON s.user_id = rag.student_user_id
LEFT JOIN academic_groups own_group ON own_group.group_id = s.group_id
JOIN users u ON u.user_id = s.user_id
WHERE gs.lecturer_user_id = $1
ORDER BY rag.grant_id
