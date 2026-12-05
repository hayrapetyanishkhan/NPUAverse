SELECT a.file_type
FROM post_attachments a
JOIN posts p ON p.post_id = a.post_id
WHERE a.file_url = $2
  AND p.is_deleted = false
  AND (
    p.visibility = 'public'
    OR p.author_user_id = $1
    OR (
      p.visibility = 'group'
      AND EXISTS (
        SELECT 1
        FROM post_target_groups tg
        LEFT JOIN students s ON s.group_id = tg.group_id AND s.user_id = $1
        LEFT JOIN group_subjects gs ON gs.group_id = tg.group_id AND gs.lecturer_user_id = $1
        WHERE tg.post_id = p.post_id
          AND (s.user_id IS NOT NULL OR gs.lecturer_user_id IS NOT NULL)
      )
    )
  );
