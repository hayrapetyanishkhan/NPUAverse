UPDATE chat_participants
SET is_pinned = COALESCE($3::boolean, is_pinned),
    is_archived = COALESCE($4::boolean, is_archived),
    is_muted = COALESCE($5::boolean, is_muted)
WHERE chat_id = $1 AND user_id = $2 AND left_at_utc IS NULL
RETURNING is_pinned AS pinned, is_archived AS archived, is_muted AS muted;
