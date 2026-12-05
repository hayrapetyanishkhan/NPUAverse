SELECT group_subject_id FROM group_subjects
WHERE group_subject_id = ANY($1) AND lecturer_user_id = $2 AND subject_id = $3
