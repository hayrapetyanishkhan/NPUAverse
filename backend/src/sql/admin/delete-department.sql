DELETE FROM departments WHERE department_id = $1 RETURNING department_id;
