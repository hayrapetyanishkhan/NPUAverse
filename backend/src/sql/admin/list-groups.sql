SELECT g.group_id AS id, g.name, g.department_id AS "departmentId",
    d.name AS "departmentName"
FROM academic_groups g
JOIN departments d ON d.department_id = g.department_id
ORDER BY g.name;
