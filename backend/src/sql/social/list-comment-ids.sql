SELECT comment.comment_id
FROM post_comments comment
WHERE comment.post_id = $1
  AND comment.parent_comment_id IS NOT DISTINCT FROM $2
  AND (
    NOT comment.is_deleted
    OR ($2::integer IS NULL AND EXISTS (
      SELECT 1 FROM post_comments reply
      WHERE reply.parent_comment_id = comment.comment_id AND NOT reply.is_deleted
    ))
  )
ORDER BY comment.created_at_utc ASC, comment.comment_id ASC
LIMIT $3 OFFSET $4;
