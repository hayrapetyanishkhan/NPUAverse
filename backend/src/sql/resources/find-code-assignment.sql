SELECT group_subject_id AS id
FROM group_subjects
WHERE group_subject_id = $1 AND upper(access_code) = $2
FOR UPDATE;
