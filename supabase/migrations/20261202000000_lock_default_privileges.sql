-- Secure-by-default permissions for everything created in future migrations.
--
-- Supabase grants EXECUTE on every new function, and full access on every new
-- table, to the anon and authenticated roles. The init migration revoked those
-- grants for the objects it created, but any future object would start open.
-- Flip the defaults so new objects start locked; each migration must then
-- grant exactly what clients need (as init already does).

-- PostgreSQL's built-in "PUBLIC may execute new functions" default can only be
-- removed globally (per-schema defaults can add grants, never remove them).
alter default privileges for role postgres
  revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;

-- Existing tables keep their read access (policies decide which rows);
-- clients never get write access. Re-assert in case anything drifted.
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
