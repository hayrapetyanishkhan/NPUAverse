insert into users (email, password_hash, first_name, last_name, is_verified) values ($1,$2,$3,$4,$5) returning user_id, email, first_name, last_name
