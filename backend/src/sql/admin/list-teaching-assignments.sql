SELECT gs.group_subject_id AS id, gs.group_id AS "groupId",
    g.name AS "groupName", gs.subject_id AS "subjectId",
    s.name AS "subjectName", gs.lecturer_user_id AS "lecturerUserId",
    concat_ws(' ', u.first_name, u.last_name) AS "lecturerName"
FROM group_subjects gs
JOIN academic_groups g ON g.group_id = gs.group_id
JOIN subjects s ON s.subject_id = gs.subject_id
JOIN users u ON u.user_id = gs.lecturer_user_id
ORDER BY s.name, g.name, u.last_name;
