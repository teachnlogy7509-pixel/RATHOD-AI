create table public.rathod_daily_usage(
 member uuid not null references auth.users(id) on delete cascade,
 usage_date date not null, chats integer not null default 0 check(chats between 0 and 30),
 images integer not null default 0 check(images between 0 and 3), primary key(member,usage_date));
alter table public.rathod_daily_usage enable row level security;
revoke all on public.rathod_daily_usage from public,anon,authenticated;
create function public.rathod_usage(kind text default 'read') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid := auth.uid();
 d date := (now() at time zone 'Asia/Kolkata')::date;
 w date := date_trunc('week',d::timestamp)::date;
 c int; i int; wc int; wi int; accepted boolean:=true;
begin
 if u is null or kind is null or kind not in ('read','chat','image') then raise exception 'invalid usage request'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text, 91832));
 select coalesce(sum(chats) filter(where usage_date=d),0),coalesce(sum(images) filter(where usage_date=d),0),coalesce(sum(chats),0),coalesce(sum(images),0)
 into c,i,wc,wi from public.rathod_daily_usage where member=u and usage_date between w and d;
 if kind='chat' then
   if c>=30 or wc>=150 then accepted:=false; else c:=c+1; wc:=wc+1; end if;
 elsif kind='image' then
   if i>=3 then accepted:=false; else i:=i+1; wi:=wi+1; end if;
 end if;
 if kind!='read' and accepted then
   insert into public.rathod_daily_usage(member,usage_date,chats,images) values(u,d,c,i)
   on conflict(member,usage_date) do update set chats=excluded.chats,images=excluded.images;
 end if;
 return jsonb_build_object('day',d,'week',w,'daily',c,'weekly',wc,'images',i,'weekImages',wi,'ok',accepted);
end $$;
revoke execute on function public.rathod_usage(text) from public,anon;
grant execute on function public.rathod_usage(text) to authenticated;
