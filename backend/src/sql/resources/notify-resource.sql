INSERT INTO notifications (recipient_user_id, sender_user_id, notification_type, message_text)
SELECT DISTINCT student.user_id, resource.uploaded_by_user_id, $2,
    CASE WHEN $2 = 'course_material' THEN 'New course material is available.' ELSE 'Your lecturer updated course material.' END
FROM resources resource JOIN resource_groups rg USING (resource_id)
JOIN group_subjects gs USING (group_subject_id)
JOIN students student ON student.group_id = gs.group_id OR EXISTS (
    SELECT 1 FROM resource_access_grants grant_row
    WHERE grant_row.group_subject_id = gs.group_subject_id
      AND grant_row.student_user_id = student.user_id AND grant_row.grant_status = 'active'
)
JOIN users u ON u.user_id = student.user_id AND u.is_active AND email_access_allowed(u.is_verified)
WHERE resource.resource_id = $1;
