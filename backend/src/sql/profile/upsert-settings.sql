INSERT INTO user_settings (user_id, notification_settings, privacy_settings, preferences,
    admin_notification_settings, admin_preferences)
VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb, $5::jsonb, $6::jsonb)
ON CONFLICT (user_id) DO UPDATE SET
    notification_settings = EXCLUDED.notification_settings,
    privacy_settings = EXCLUDED.privacy_settings,
    preferences = EXCLUDED.preferences,
    admin_notification_settings = EXCLUDED.admin_notification_settings,
    admin_preferences = EXCLUDED.admin_preferences
RETURNING notification_settings AS "notificationSettings",
    privacy_settings AS "privacySettings", preferences,
    admin_notification_settings AS "adminNotificationSettings",
    admin_preferences AS "adminPreferences";
