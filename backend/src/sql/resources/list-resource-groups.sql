SELECT rg.resource_id AS "resourceId", gs.group_subject_id AS "assignmentId",
       g.name AS name
FROM resource_groups rg
JOIN group_subjects gs ON gs.group_subject_id = rg.group_subject_id
JOIN academic_groups g ON g.group_id = gs.group_id
WHERE rg.resource_id = ANY($1)
ORDER BY rg.resource_id, g.name
