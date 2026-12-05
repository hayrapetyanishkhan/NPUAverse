update password_reset_codes set attempts = attempts + 1 where password_reset_id = $1
