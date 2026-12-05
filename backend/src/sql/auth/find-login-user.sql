select u.user_id, u.email, u.first_name, u.last_name, u.avatar_url, u.password_hash, u.is_active, u.is_verified,
      email_access_allowed(u.is_verified) AS email_access_allowed,
      array_agg(r.name order by r.name) as roles from users u join user_roles ur on ur.user_id = u.user_id
      join roles r on r.role_id = ur.role_id where lower(u.email) = $1 group by u.user_id
