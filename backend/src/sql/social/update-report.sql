UPDATE content_reports SET status = $1, resolved_by_user_id = $2,
        resolved_at_utc = CURRENT_TIMESTAMP WHERE report_id = $3
