UPDATE users SET email = 'deleted-' || user_id || '@npuaverse.invalid',
    password_hash = 'account-deleted', first_name = 'Deleted', last_name = 'User',
    avatar_url = '/assets/icons/user.svg', bio = NULL,
    is_active = FALSE, is_verified = FALSE, deleted_at_utc = CURRENT_TIMESTAMP
WHERE user_id = $1 AND deleted_at_utc IS NULL RETURNING user_id;
