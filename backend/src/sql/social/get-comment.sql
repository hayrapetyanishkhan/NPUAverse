SELECT c.comment_id AS id, c.post_id AS "postId", c.parent_comment_id AS "parentId",
      CASE WHEN c.is_deleted THEN 'This comment was deleted.' ELSE c.content END AS content,
      c.is_deleted AS "isDeleted", c.created_at_utc AS "createdAt",
      CASE WHEN c.is_deleted THEN NULL ELSE c.author_user_id END AS "authorId",
      CASE WHEN c.is_deleted THEN 'Deleted comment'
        ELSE trim(concat_ws(' ', u.first_name, u.last_name)) END AS author,
      CASE WHEN c.is_deleted THEN NULL ELSE COALESCE(u.avatar_url, CASE WHEN EXISTS (
        SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = u.user_id AND r.name = 'lecturer'
      ) THEN '/assets/images/professor.png' WHEN EXISTS (
    SELECT 1 FROM user_roles ur2 JOIN roles r2 ON r2.role_id = ur2.role_id
    WHERE ur2.user_id = u.user_id AND r2.name = 'student'
  ) THEN '/assets/images/student.png' ELSE '/assets/images/costumer-service.png' END) END AS "avatarUrl",
      CASE WHEN c.is_deleted THEN 0 ELSE
        (SELECT count(*)::integer FROM comment_likes cl WHERE cl.comment_id = c.comment_id) END AS likes,
      NOT c.is_deleted AND EXISTS (
        SELECT 1 FROM comment_likes cl WHERE cl.comment_id = c.comment_id AND cl.user_id = $2
      ) AS "likedByMe",
      (SELECT count(*)::integer FROM post_comments r WHERE r.parent_comment_id = c.comment_id AND NOT r.is_deleted) AS "replyCount"
    FROM post_comments c JOIN users u ON u.user_id = c.author_user_id
    WHERE c.comment_id = $1 AND (
      NOT c.is_deleted OR (c.parent_comment_id IS NULL AND EXISTS (
        SELECT 1 FROM post_comments reply
        WHERE reply.parent_comment_id = c.comment_id AND NOT reply.is_deleted
      ))
    );
