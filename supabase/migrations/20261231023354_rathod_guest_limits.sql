create table public.rathod_guest_counts(day date, visitor uuid, calls int not null, primary key(day,visitor));
alter table public.rathod_guest_counts enable row level security;
revoke all on public.rathod_guest_counts from public,anon,authenticated;
grant select,insert,update,delete on public.rathod_guest_counts to service_role;
create function public.rathod_guest_reserve(visitor_id uuid) returns boolean language plpgsql security invoker set search_path='' as $$
declare d date:=(now() at time zone 'Asia/Kolkata')::date;
begin
perform pg_advisory_xact_lock(839436725);
delete from public.rathod_guest_counts where day<d-7;
if visitor_id is null or (select coalesce(sum(calls),0) from public.rathod_guest_counts where day=d)>=150 or (select coalesce(sum(calls),0) from public.rathod_guest_counts where visitor=visitor_id and day>=date_trunc('week',d::timestamp)::date)>=150 then return false; end if;
insert into public.rathod_guest_counts as g values(d,visitor_id,1) on conflict(day,visitor) do update set calls=g.calls+1 where g.calls<30;
return found;
end $$;
revoke all on function public.rathod_guest_reserve(uuid) from public,anon,authenticated;
grant execute on function public.rathod_guest_reserve(uuid) to service_role;
