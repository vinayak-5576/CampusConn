-- 0003_profiles_grants.sql
-- Supabase CLI v3 creates tables via the temporary cli_login_postgres role,
-- which does not inherit default privileges for the authenticated role.
-- Grant explicit least-privilege table access to authenticated (RLS still enforces row rules).

grant usage on schema public to authenticated;
grant select, update on table public.profiles to authenticated;
grant all on table public.profiles to service_role;
