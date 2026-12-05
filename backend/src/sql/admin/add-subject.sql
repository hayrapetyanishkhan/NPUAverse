INSERT INTO subjects (name) VALUES ($1) RETURNING subject_id AS id, name;
