SELECT tg.post_id, g.name FROM post_target_groups tg JOIN academic_groups g ON g.group_id = tg.group_id WHERE tg.post_id = ANY($1)
