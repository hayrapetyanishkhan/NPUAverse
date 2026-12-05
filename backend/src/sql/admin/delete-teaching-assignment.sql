DELETE FROM group_subjects WHERE group_subject_id = $1 RETURNING group_subject_id;
