SELECT DISTINCT g.group_id AS id, g.name
FROM academic_groups g
JOIN group_subjects gs ON gs.group_id = g.group_id
WHERE gs.lecturer_user_id = $1
ORDER BY g.name;
