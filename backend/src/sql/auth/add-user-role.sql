insert into user_roles (user_id, role_id) select $1, role_id from roles where name = $2
