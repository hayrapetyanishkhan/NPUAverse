SELECT p.*, u.first_name, u.last_name,
  COALESCE(u.avatar_url, CASE WHEN EXISTS (
    SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = u.user_id AND r.name = 'lecturer'
  ) THEN '/assets/images/professor.png' WHEN EXISTS (
    SELECT 1 FROM user_roles ur2 JOIN roles r2 ON r2.role_id = ur2.role_id
    WHERE ur2.user_id = u.user_id AND r2.name = 'student'
  ) THEN '/assets/images/student.png' ELSE '/assets/images/costumer-service.png' END) AS avatar_url,
  (SELECT count(*)::integer FROM post_likes pl WHERE pl.post_id = p.post_id) AS like_count,
  (SELECT count(*)::integer FROM post_comments pc WHERE pc.post_id = p.post_id AND NOT pc.is_deleted) AS comment_count,
  EXISTS (SELECT 1 FROM post_likes pl WHERE pl.post_id = p.post_id AND pl.user_id = $1) AS liked_by_me,
  EXISTS (SELECT 1 FROM post_comments pc WHERE pc.post_id = p.post_id AND pc.author_user_id = $1 AND NOT pc.is_deleted) AS commented_by_me,
  GREATEST(
    COALESCE((SELECT max(pl.liked_at_utc) FROM post_likes pl WHERE pl.post_id = p.post_id AND pl.user_id = $1), p.created_at_utc),
    COALESCE((SELECT max(pc.created_at_utc) FROM post_comments pc WHERE pc.post_id = p.post_id AND pc.author_user_id = $1 AND NOT pc.is_deleted), p.created_at_utc)
  ) AS last_interaction_at,
  EXISTS (SELECT 1 FROM saved_posts sp WHERE sp.post_id = p.post_id AND sp.user_id = $1) AS saved_by_me,
  CASE WHEN $4::integer IS NOT NULL THEN GREATEST(
      COALESCE((SELECT max(pl.liked_at_utc) FROM post_likes pl
        WHERE pl.post_id = p.post_id AND pl.user_id = $4), '-infinity'::timestamptz),
      COALESCE((SELECT max(pc.created_at_utc) FROM post_comments pc
        WHERE pc.post_id = p.post_id AND pc.author_user_id = $4 AND NOT pc.is_deleted),
        '-infinity'::timestamptz)
    ) ELSE NULL END AS activity_at
FROM posts p
JOIN users u ON u.user_id = p.author_user_id
WHERE p.is_deleted = false
  AND NOT EXISTS (
    SELECT 1 FROM blocked_users b
    WHERE (b.blocking_user_id = $1 AND b.blocked_user_id = p.author_user_id)
       OR (b.blocked_user_id = $1 AND b.blocking_user_id = p.author_user_id)
  )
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
  )
  AND ($2::integer IS NULL OR p.post_id = $2)
  AND (
    NOT $3::boolean
    OR EXISTS (SELECT 1 FROM saved_posts sp WHERE sp.post_id = p.post_id AND sp.user_id = $1)
  )
  AND ($4::integer IS NULL OR EXISTS (
    SELECT 1 FROM post_likes pl WHERE pl.post_id = p.post_id AND pl.user_id = $4
  ) OR EXISTS (
    SELECT 1 FROM post_comments pc WHERE pc.post_id = p.post_id
      AND pc.author_user_id = $4 AND NOT pc.is_deleted
  ))
ORDER BY activity_at DESC NULLS LAST, p.created_at_utc DESC, p.post_id DESC
LIMIT 100;
