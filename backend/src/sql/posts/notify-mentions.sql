INSERT INTO notifications (
  recipient_user_id, sender_user_id, notification_type, message_text, related_post_id
)
SELECT u.user_id, $2, 'mention', $3, $4
FROM users u
WHERE u.is_active AND email_access_allowed(u.is_verified)
  AND u.user_id <> $2
  AND lower(u.email) = ANY($1::text[])
  AND EXISTS (
    SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
    WHERE ur.user_id = u.user_id AND r.name IN ('student', 'lecturer')
  )
  AND (
    $5::text = 'public'
    OR EXISTS (
      SELECT 1
      FROM post_target_groups tg
      LEFT JOIN students s ON s.group_id = tg.group_id AND s.user_id = u.user_id
      LEFT JOIN group_subjects gs ON gs.group_id = tg.group_id AND gs.lecturer_user_id = u.user_id
      WHERE tg.post_id = $4
        AND (s.user_id IS NOT NULL OR gs.lecturer_user_id IS NOT NULL)
    )
  );
