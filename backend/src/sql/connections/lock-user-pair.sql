SELECT pg_advisory_xact_lock(LEAST($1::integer,$2::integer), GREATEST($1::integer,$2::integer))
