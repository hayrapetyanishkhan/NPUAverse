SELECT comment.post_id
FROM post_comments comment
WHERE comment.comment_id = $1 AND comment.parent_comment_id IS NULL
  AND (
    NOT comment.is_deleted
    OR EXISTS (
      SELECT 1 FROM post_comments reply
      WHERE reply.parent_comment_id = comment.comment_id AND NOT reply.is_deleted
    )
  );
