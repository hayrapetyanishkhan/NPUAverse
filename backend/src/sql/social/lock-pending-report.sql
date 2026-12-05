SELECT post_id, comment_id FROM content_reports
WHERE report_id = $1 AND status = $2 FOR UPDATE;
