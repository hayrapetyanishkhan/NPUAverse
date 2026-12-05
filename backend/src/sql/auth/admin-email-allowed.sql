SELECT EXISTS (SELECT 1 FROM admin_email_allowlist WHERE email = $1) AS allowed;
