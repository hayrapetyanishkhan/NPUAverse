UPDATE admin_signin_challenges SET attempts = attempts + 1 WHERE user_id = $1;
