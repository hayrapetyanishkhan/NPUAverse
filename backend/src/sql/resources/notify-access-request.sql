INSERT INTO notifications
  (recipient_user_id, sender_user_id, notification_type, message_text, related_request_id)
SELECT gs.lecturer_user_id, $1, 'resource_request',
       trim(concat_ws(' ', u.first_name, u.last_name)) || ' requested access to ' ||
       s.name || ' (' || g.name || ')', $2
FROM resource_access_requests rar
JOIN group_subjects gs ON gs.group_subject_id = rar.group_subject_id
JOIN subjects s ON s.subject_id = gs.subject_id
JOIN academic_groups g ON g.group_id = gs.group_id
JOIN users u ON u.user_id = $1
WHERE rar.request_id = $2;
