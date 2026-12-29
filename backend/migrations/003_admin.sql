begin;
create function public.gz_can_manage() returns boolean language sql stable security definer set search_path=''
as $$ select gz_private.is_master() $$;
revoke all on function public.gz_can_manage() from public,anon,authenticated;
grant execute on function public.gz_can_manage() to authenticated;
commit;
