select p.* from password_reset_codes p join users u on u.user_id = p.user_id
        where lower(u.email) = $1 and p.is_used = false for update of p
