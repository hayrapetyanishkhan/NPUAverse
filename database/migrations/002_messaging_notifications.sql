BEGIN;

ALTER TABLE message_receipts ALTER COLUMN delivered_at_utc DROP NOT NULL;
ALTER TABLE message_receipts ALTER COLUMN delivered_at_utc DROP DEFAULT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS related_chat_id INTEGER REFERENCES chats(chat_id) ON DELETE SET NULL;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS push_pending BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE notifications ALTER COLUMN push_pending SET DEFAULT TRUE;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS push_attempts SMALLINT NOT NULL DEFAULT 0;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS push_retry_at_utc TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS ix_notifications_push_pending ON notifications (notification_id) WHERE push_pending;

CREATE TABLE IF NOT EXISTS push_subscriptions (
    endpoint TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    public_key TEXT NOT NULL,
    auth_key TEXT NOT NULL,
    time_zone TEXT NOT NULL DEFAULT 'UTC'
);
CREATE INDEX IF NOT EXISTS ix_push_subscriptions_user ON push_subscriptions (user_id);

CREATE OR REPLACE FUNCTION respect_notification_preferences() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
DECLARE setting_name TEXT;
DECLARE prefs JSONB;
BEGIN
    IF NEW.sender_user_id = NEW.recipient_user_id OR EXISTS (
        SELECT 1 FROM blocked_users b WHERE
            (b.blocking_user_id = NEW.recipient_user_id AND b.blocked_user_id = NEW.sender_user_id)
            OR (b.blocked_user_id = NEW.recipient_user_id AND b.blocking_user_id = NEW.sender_user_id)
    ) THEN RETURN NULL; END IF;

    IF NEW.related_chat_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM chat_participants cp
        WHERE cp.chat_id = NEW.related_chat_id AND cp.user_id = NEW.recipient_user_id AND cp.is_muted
    ) THEN RETURN NULL; END IF;

    setting_name := CASE NEW.notification_type
        WHEN 'announcement' THEN 'announcements'
        WHEN 'mention' THEN 'mentionsOrTags'
        WHEN 'comment_mention' THEN 'taggedInPostOrComment'
        WHEN 'post_comment' THEN 'commentsOnPost'
        WHEN 'comment_reply' THEN 'repliesToComment'
        WHEN 'post_reaction' THEN 'reactionsToPostOrComment'
        WHEN 'course_material' THEN 'courseMaterialsAdded'
        WHEN 'course_update' THEN 'lecturerUpdates'
        WHEN 'chat_message' THEN 'newMessages'
        WHEN 'chat_added' THEN 'addedToGroupChat'
        WHEN 'chat_reaction' THEN 'reactionsToMessage'
        WHEN 'chat_removed' THEN 'removedFromChat'
        WHEN 'connection_request' THEN 'connectionRequests'
        WHEN 'connection_accepted' THEN 'requestAccepted'
        WHEN 'admin_report' THEN 'userReports'
        WHEN 'admin_registration' THEN 'userRegistrations'
        WHEN 'admin_moderation' THEN 'contentModeration'
    END;
    SELECT CASE WHEN NEW.notification_type LIKE 'admin_%' THEN admin_notification_settings
                ELSE notification_settings END INTO prefs
    FROM user_settings WHERE user_id = NEW.recipient_user_id;
    IF (NEW.notification_type = 'mention' AND prefs ->> 'taggedInPostOrComment' = 'false')
       OR (NEW.notification_type = 'comment_mention' AND prefs ->> 'mentionsOrTags' = 'false')
       OR prefs ->> setting_name = 'false'
       OR (NEW.notification_type = 'admin_registration' AND COALESCE(prefs ->> setting_name, 'false') = 'false')
    THEN RETURN NULL; END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION check_message_recipient() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM messages m
        JOIN chat_participants cp ON cp.chat_id = m.chat_id AND cp.user_id = NEW.user_id
        WHERE m.message_id = NEW.message_id AND m.sender_user_id <> NEW.user_id
          AND (NEW.delivered_at_utc IS NULL OR NEW.delivered_at_utc >= m.sent_at_utc)
          AND (NEW.read_at_utc IS NULL OR
               (NEW.delivered_at_utc IS NOT NULL AND NEW.read_at_utc >= NEW.delivered_at_utc))
    ) THEN
        RAISE EXCEPTION 'Message receipt must belong to another chat participant after sending';
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION notify_chat_message() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO message_receipts (message_id, user_id)
    SELECT NEW.message_id, user_id FROM chat_participants
    WHERE chat_id = NEW.chat_id AND user_id <> NEW.sender_user_id AND left_at_utc IS NULL
    ON CONFLICT DO NOTHING;

    IF NEW.message_kind <> 'call' THEN
        INSERT INTO notifications (recipient_user_id, sender_user_id, notification_type, message_text, related_chat_id)
        SELECT user_id, NEW.sender_user_id, 'chat_message', 'You have a new chat message.', NEW.chat_id
        FROM chat_participants
        WHERE chat_id = NEW.chat_id AND user_id <> NEW.sender_user_id AND left_at_utc IS NULL;
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS tr_notify_chat_message ON messages;
CREATE TRIGGER tr_notify_chat_message AFTER INSERT ON messages
FOR EACH ROW EXECUTE FUNCTION notify_chat_message();

CREATE OR REPLACE FUNCTION notify_chat_membership() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM chats WHERE chat_id = NEW.chat_id AND chat_type = 'group') THEN
        RETURN NEW;
    END IF;
    IF NEW.left_at_utc IS NULL AND (TG_OP = 'INSERT' OR OLD.left_at_utc IS NOT NULL)
        AND NEW.user_id <> (SELECT created_by_user_id FROM chats WHERE chat_id = NEW.chat_id) THEN
        INSERT INTO notifications (recipient_user_id, notification_type, message_text, related_chat_id)
        VALUES (NEW.user_id, 'chat_added', 'You were added to a group chat.', NEW.chat_id);
    ELSIF TG_OP = 'UPDATE' AND OLD.left_at_utc IS NULL AND NEW.left_at_utc IS NOT NULL AND NOT NEW.left_voluntarily THEN
        INSERT INTO notifications (recipient_user_id, notification_type, message_text, related_chat_id)
        VALUES (NEW.user_id, 'chat_removed', 'You were removed from a group chat.', NEW.chat_id);
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS tr_notify_chat_membership ON chat_participants;
CREATE TRIGGER tr_notify_chat_membership AFTER INSERT OR UPDATE OF left_at_utc ON chat_participants
FOR EACH ROW EXECUTE FUNCTION notify_chat_membership();

CREATE OR REPLACE FUNCTION notify_platform_activity() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
DECLARE target_post INTEGER;
BEGIN
    IF TG_TABLE_NAME = 'post_comments' THEN
        INSERT INTO notifications (recipient_user_id, sender_user_id, notification_type, message_text, related_post_id)
        SELECT author_user_id, NEW.author_user_id, 'post_comment', 'Someone commented on your post.', NEW.post_id
        FROM posts WHERE post_id = NEW.post_id AND NEW.parent_comment_id IS NULL AND NOT is_deleted
        UNION ALL
        SELECT author_user_id, NEW.author_user_id, 'comment_reply', 'Someone replied to your comment.', NEW.post_id
        FROM post_comments WHERE comment_id = NEW.parent_comment_id
        UNION
        SELECT u.user_id, NEW.author_user_id, 'comment_mention', 'You were tagged in a comment.', NEW.post_id
        FROM users u JOIN posts p ON p.post_id = NEW.post_id AND NOT p.is_deleted
        WHERE u.is_active AND email_access_allowed(u.is_verified)
          AND lower(u.email) IN (
            SELECT lower(tag[1]) FROM regexp_matches(NEW.content, '@([a-zA-Z0-9._%+-]+@polytechnic[.]am)\y', 'gi') tag
          )
          AND (p.visibility = 'public' OR u.user_id = p.author_user_id OR EXISTS (
            SELECT 1 FROM post_target_groups tg
            WHERE tg.post_id = p.post_id AND (
                EXISTS (SELECT 1 FROM students s WHERE s.user_id = u.user_id AND s.group_id = tg.group_id)
                OR EXISTS (SELECT 1 FROM group_subjects gs WHERE gs.lecturer_user_id = u.user_id AND gs.group_id = tg.group_id)
            )
          ));
    ELSIF TG_TABLE_NAME IN ('post_likes', 'comment_likes') THEN
        IF TG_TABLE_NAME = 'post_likes' THEN
            INSERT INTO notifications (recipient_user_id, sender_user_id, notification_type, message_text, related_post_id)
            SELECT author_user_id, NEW.user_id, 'post_reaction', 'Someone liked your post.', post_id
            FROM posts WHERE post_id = NEW.post_id AND NOT is_deleted;
        ELSE
            INSERT INTO notifications (recipient_user_id, sender_user_id, notification_type, message_text, related_post_id)
            SELECT author_user_id, NEW.user_id, 'post_reaction', 'Someone liked your comment.', post_id
            FROM post_comments WHERE comment_id = NEW.comment_id AND NOT is_deleted;
        END IF;
    ELSIF TG_TABLE_NAME = 'message_reactions' THEN
        IF TG_OP = 'UPDATE' AND OLD.emoji = NEW.emoji THEN RETURN NEW; END IF;
        INSERT INTO notifications (recipient_user_id, sender_user_id, notification_type, message_text, related_chat_id)
        SELECT sender_user_id, NEW.user_id, 'chat_reaction', 'Someone reacted to your message.', m.chat_id
        FROM messages m JOIN chat_participants cp ON cp.chat_id = m.chat_id AND cp.user_id = m.sender_user_id
        WHERE m.message_id = NEW.message_id AND cp.left_at_utc IS NULL AND NOT cp.is_hidden;
    ELSIF TG_TABLE_NAME = 'content_reports' THEN
        IF TG_OP = 'UPDATE' AND (NEW.status = OLD.status OR NEW.status NOT IN ('resolved', 'rejected')) THEN
            RETURN NEW;
        END IF;
        target_post := COALESCE(NEW.post_id, (SELECT post_id FROM post_comments WHERE comment_id = NEW.comment_id));
        INSERT INTO notifications (recipient_user_id, sender_user_id, notification_type, message_text, related_post_id)
        SELECT u.user_id, CASE WHEN TG_OP = 'INSERT' THEN NEW.reported_by_user_id ELSE NEW.resolved_by_user_id END,
            CASE WHEN TG_OP = 'INSERT' THEN 'admin_report' ELSE 'admin_moderation' END,
            CASE WHEN TG_OP = 'INSERT' THEN 'A new report needs review.' ELSE 'A content report was reviewed.' END, target_post
        FROM users u JOIN user_roles ur USING (user_id) JOIN roles r USING (role_id)
        WHERE r.name = 'admin' AND u.is_active AND u.is_verified
          AND EXISTS (SELECT 1 FROM admin_email_allowlist a WHERE a.email = lower(u.email));
    ELSIF TG_TABLE_NAME = 'user_roles' THEN
        INSERT INTO notifications (recipient_user_id, sender_user_id, notification_type, message_text)
        SELECT u.user_id, NEW.user_id, 'admin_registration', 'A user role was added.'
        FROM users u JOIN user_roles ur USING (user_id) JOIN roles r USING (role_id)
        WHERE r.name = 'admin' AND u.is_active AND u.is_verified
          AND EXISTS (SELECT 1 FROM admin_email_allowlist a WHERE a.email = lower(u.email));
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_notify_comment ON post_comments;
CREATE TRIGGER tr_notify_comment AFTER INSERT ON post_comments FOR EACH ROW EXECUTE FUNCTION notify_platform_activity();
DROP TRIGGER IF EXISTS tr_notify_post_reaction ON post_likes;
CREATE TRIGGER tr_notify_post_reaction AFTER INSERT ON post_likes FOR EACH ROW EXECUTE FUNCTION notify_platform_activity();
DROP TRIGGER IF EXISTS tr_notify_comment_reaction ON comment_likes;
CREATE TRIGGER tr_notify_comment_reaction AFTER INSERT ON comment_likes FOR EACH ROW EXECUTE FUNCTION notify_platform_activity();
DROP TRIGGER IF EXISTS tr_notify_chat_reaction ON message_reactions;
CREATE TRIGGER tr_notify_chat_reaction AFTER INSERT OR UPDATE ON message_reactions FOR EACH ROW EXECUTE FUNCTION notify_platform_activity();
DROP TRIGGER IF EXISTS tr_notify_report ON content_reports;
CREATE TRIGGER tr_notify_report AFTER INSERT OR UPDATE OF status ON content_reports FOR EACH ROW EXECUTE FUNCTION notify_platform_activity();
DROP TRIGGER IF EXISTS tr_notify_registration ON user_roles;
CREATE TRIGGER tr_notify_registration AFTER INSERT ON user_roles FOR EACH ROW EXECUTE FUNCTION notify_platform_activity();

COMMIT;
