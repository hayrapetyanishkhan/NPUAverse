INSERT INTO resource_access_grants
  (student_user_id, group_subject_id, grant_status, granted_via, granted_at_utc)
VALUES ($1, $2, 'active', 'code', CURRENT_TIMESTAMP)
ON CONFLICT (student_user_id, group_subject_id) DO UPDATE
SET grant_status = 'active',
    granted_via = CASE WHEN resource_access_grants.grant_status = 'active'
      THEN resource_access_grants.granted_via ELSE 'code' END,
    granted_by_user_id = CASE WHEN resource_access_grants.grant_status = 'active'
      THEN resource_access_grants.granted_by_user_id ELSE NULL END,
    granted_at_utc = COALESCE(resource_access_grants.granted_at_utc, CURRENT_TIMESTAMP)
RETURNING grant_id AS id;
