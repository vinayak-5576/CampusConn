-- Migration 0008: Post-acceptance teammate RVCE email reveal RPC
-- Allows accepted members of a team (present in public.team_members) to view
-- each other's RVCE email address from public.profile_private without exposing
-- phone numbers or non-teammate contact details.

create or replace function public.get_team_member_contacts(p_team_id uuid)
returns table (
  user_id uuid,
  email text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1
    from public.team_members tm
    where tm.team_id = p_team_id
      and tm.user_id = v_user_id
  ) then
    raise exception 'Only accepted team members can view teammate emails';
  end if;

  return query
  select tm.user_id, priv.email
  from public.team_members tm
  join public.profile_private priv on priv.user_id = tm.user_id
  where tm.team_id = p_team_id;
end;
$$;

revoke all on function public.get_team_member_contacts(uuid) from public, anon;
grant execute on function public.get_team_member_contacts(uuid) to authenticated;
