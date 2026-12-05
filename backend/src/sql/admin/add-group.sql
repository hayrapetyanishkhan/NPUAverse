INSERT INTO academic_groups (name, department_id) VALUES ($1, $2)
RETURNING group_id AS id, name, department_id AS "departmentId";
