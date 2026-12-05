INSERT INTO content_reports (reported_by_user_id, comment_id, reason_text, description_text)
VALUES ($1, $2, $3, $4)
ON CONFLICT (reported_by_user_id, comment_id)
  WHERE comment_id IS NOT NULL AND status = 'pending'
DO NOTHING
RETURNING report_id;
