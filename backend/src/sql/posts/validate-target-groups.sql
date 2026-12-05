SELECT DISTINCT group_id
FROM group_subjects
WHERE group_id = ANY($1)
  AND lecturer_user_id = $2;
