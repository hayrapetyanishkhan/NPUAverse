DELETE FROM subjects WHERE subject_id = $1 RETURNING subject_id;
