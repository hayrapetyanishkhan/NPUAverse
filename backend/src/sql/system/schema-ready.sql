SELECT to_regclass('public.users') IS NOT NULL
   AND to_regclass('public.platform_security_settings') IS NOT NULL
   AND to_regclass('public.admin_email_allowlist') IS NOT NULL
   AND to_regclass('public.admin_signin_challenges') IS NOT NULL
   AND to_regclass('public.push_subscriptions') IS NOT NULL AS schema_ready;
