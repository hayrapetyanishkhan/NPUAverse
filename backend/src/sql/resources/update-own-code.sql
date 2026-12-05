UPDATE group_subjects SET access_code = $1
WHERE group_subject_id = $2 AND lecturer_user_id = $3
RETURNING group_subject_id AS id, access_code AS code
