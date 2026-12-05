SELECT notification_settings AS "notificationSettings",
    privacy_settings AS "privacySettings", preferences,
    admin_notification_settings AS "adminNotificationSettings",
    admin_preferences AS "adminPreferences"
FROM user_settings WHERE user_id = $1;
