-- 0002_domain_lock.sql
-- Hard server-side domain lock: rejects any auth.users insert whose email
-- does not end with @rvce.edu.in (Google's hd param is only a UI hint).

create or replace function public.enforce_rvce_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email is null or lower(new.email) not like '%@rvce.edu.in' then
    raise exception 'Only @rvce.edu.in accounts are allowed';
  end if;
  return new;
end;
$$;

create trigger enforce_rvce_email
  before insert on auth.users
  for each row execute function public.enforce_rvce_email();
