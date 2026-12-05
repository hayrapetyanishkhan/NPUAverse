SELECT cr.report_id AS id,
       CASE WHEN cr.comment_id IS NOT NULL THEN 'comment' ELSE 'post' END AS type,
       COALESCE(cr.comment_id, cr.post_id) AS "contentId",
       cr.status, cr.reason_text AS reason, cr.description_text AS description,
       cr.created_at_utc::date AS date,
       COALESCE(comment.content, post.content) AS content,
       reporter.email AS "reportedBy",
       trim(concat_ws(' ', author.first_name, author.last_name)) AS author
FROM content_reports cr
JOIN users reporter ON reporter.user_id = cr.reported_by_user_id
LEFT JOIN posts post ON post.post_id = cr.post_id
LEFT JOIN post_comments comment ON comment.comment_id = cr.comment_id
LEFT JOIN users author ON author.user_id = COALESCE(comment.author_user_id, post.author_user_id)
ORDER BY cr.created_at_utc DESC, cr.report_id DESC
LIMIT 100;
