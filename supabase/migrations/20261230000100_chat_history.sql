create table public.rathod_chats (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null check(char_length(title) between 1 and 150),
 messages jsonb not null check(jsonb_typeof(messages)='array' and pg_column_size(messages)<1000000),
 updated_at timestamptz not null default now()
);
create index rathod_user_history on public.rathod_chats(owner_id,updated_at desc);
alter table public.rathod_chats enable row level security;
revoke all on public.rathod_chats from public,anon,authenticated;
grant select,insert,update,delete on public.rathod_chats to authenticated;
create policy own_chats on public.rathod_chats for all to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);