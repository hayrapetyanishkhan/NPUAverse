select user_id from users where lower(email) = $1 for update
