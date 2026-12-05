INSERT INTO content_reports (reported_by_user_id, post_id, reason_text, description_text)
    VALUES ($1,$2,$3,$4) RETURNING report_id
