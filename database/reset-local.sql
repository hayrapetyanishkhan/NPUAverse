-- Destructive reset for the dedicated LOCAL npuaverse database only.
-- Deletes every table and row in its public schema, including accounts and posts.
-- Run manually in DataGrip against the local npuaverse database, then run npm run db:init.
-- Do not run against a shared or hosted database.

BEGIN;

DO $$
BEGIN
    IF current_database() <> 'npuaverse' THEN
        RAISE EXCEPTION 'Refusing to reset database %; expected npuaverse', current_database();
    END IF;
END;
$$;

DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
GRANT USAGE ON SCHEMA public TO PUBLIC;

COMMIT;
