INSERT INTO group_subjects (group_id, subject_id, lecturer_user_id)
SELECT $1, $2, l.user_id
FROM lecturers l
WHERE l.user_id = $3
RETURNING group_subject_id AS id;
