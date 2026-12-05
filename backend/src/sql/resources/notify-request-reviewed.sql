INSERT INTO notifications
  (recipient_user_id, sender_user_id, notification_type, message_text, related_request_id)
SELECT rar.student_user_id, $1, 'resource_request',
       'Your request for ' || s.name || ' (' || g.name || ') was ' || rar.request_status,
       rar.request_id
FROM resource_access_requests rar
JOIN group_subjects gs ON gs.group_subject_id = rar.group_subject_id
JOIN subjects s ON s.subject_id = gs.subject_id
JOIN academic_groups g ON g.group_id = gs.group_id
WHERE rar.request_id = $2;
