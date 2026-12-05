DELETE FROM academic_groups WHERE group_id = $1 RETURNING group_id;
