INSERT INTO departments (name) VALUES ($1) RETURNING department_id AS id, name;
