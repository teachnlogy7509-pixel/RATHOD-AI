alter table public.rathod_chats
 drop constraint rathod_chats_messages_check,
 add constraint rathod_chats_messages_check check (
 jsonb_typeof(messages)='array' and jsonb_array_length(messages)<=150
 and pg_column_size(messages)<18000000);
create or replace function public.rathod_recall(active_chat uuid default null, terms text[] default '{}')
returns table (chat_title text, opening text, relevant text, followup text, latest text)
language sql stable security invoker set search_path='' as $$
 with recent as materialized (
   select c.id,c.title,c.messages,c.updated_at from public.rathod_chats c
   where c.owner_id=(select auth.uid()) and c.id is distinct from active_chat
   order by c.updated_at desc,c.id desc limit 10
 ), words as (
   select distinct lower(left(t,42)) w from unnest(terms[1:8]) t where length(t)>2
 )
 select left(r.title,90),left(r.messages->0->>'content',180),
 left(best.content,320),left(r.messages->(best.pos::int)->>'content',180),
 left(r.messages->-2->>'content',140)
 from recent r
 left join lateral (
   select el->>'content' as content,idx as pos,
    (select count(*) from words where strpos(lower(left(el->>'content',2000)),w)>0) as score
   from jsonb_array_elements(r.messages) with ordinality as a(el,idx)
   where el->>'role'='user'
   order by score desc,idx desc limit 1
 ) best on true
 order by r.updated_at desc,r.id desc
$$;
revoke all on function public.rathod_recall(uuid,text[]) from public,anon;
grant execute on function public.rathod_recall(uuid,text[]) to authenticated;
notify pgrst, 'reload schema';
