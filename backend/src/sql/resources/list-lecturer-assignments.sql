SELECT gs.group_subject_id AS id, s.subject_id AS "subjectId", s.name AS subject,
       g.group_id AS "groupId", g.name AS "groupName", gs.access_code AS code
FROM group_subjects gs
JOIN subjects s ON s.subject_id = gs.subject_id
JOIN academic_groups g ON g.group_id = gs.group_id
WHERE gs.lecturer_user_id = $1
ORDER BY s.name, g.name, gs.group_subject_id
