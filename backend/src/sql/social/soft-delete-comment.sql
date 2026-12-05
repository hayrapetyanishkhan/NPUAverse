UPDATE post_comments comment
SET is_deleted = TRUE, deleted_at_utc = CURRENT_TIMESTAMP
FROM posts post
WHERE comment.comment_id = $1
  AND post.post_id = comment.post_id
  AND NOT comment.is_deleted
  AND NOT post.is_deleted
  AND (comment.author_user_id = $2 OR post.author_user_id = $2)
RETURNING comment.comment_id, comment.parent_comment_id AS "parentId",
  EXISTS (
    SELECT 1 FROM post_comments reply
    WHERE reply.parent_comment_id = comment.comment_id AND NOT reply.is_deleted
  ) AS "hasReplies";
