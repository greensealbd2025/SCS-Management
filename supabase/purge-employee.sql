-- =====================================================================
--  v101: অ্যাকাউন্ট পুরো মুছলে (ভুল করে খোলা) অ্যাপগুলো থেকেও মুছে যায়
--  Admin Console → ডিলিট → "ভুল করে খোলা" বাছলে আগে এই ফাংশন চলে: নাম/Employee ID নোট হয় (kind = 'purge'),
--  তারপর Attendance, Leave আর Monthly Report (Salary, Transport Cost) পরের বার খুললে ওই মানুষের সব রেকর্ড মুছে ফেলে।
--  "চাকরি ছেড়েছে — ইতিহাস থাকবে" বাছলে কিছু বদলায় না, আগের মতোই সব থাকে। বারবার Run করলেও সমস্যা নেই।
-- =====================================================================
alter table public.emp_rekeys drop constraint if exists emp_rekeys_kind_check;
alter table public.emp_rekeys add constraint emp_rekeys_kind_check check (kind in ('left', 'merge', 'name', 'purge'));

create or replace function public.scs_user_purge_prepare(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.profiles; nm text; k text; keys text[] := '{}'; n int := 0;
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  if p_user = auth.uid() then raise exception 'You cannot do this to your own account. / নিজের অ্যাকাউন্টে এটা করা যায় না।'; end if;
  select * into p from public.profiles where id = p_user for update;
  if p.id is null then raise exception 'Account not found'; end if;
  nm := coalesce(nullif(trim(p.full_name), ''), p.email);
  keys := array_remove(array[p.employee_id, p.former_employee_id], null)
       || coalesce((select array_agg(x) from (select distinct unnest(array[h.archive_key, h.employee_id]) x from public.employee_history h where h.user_id = p.id) z where x is not null), '{}');
  foreach k in array keys loop
    continue when coalesce(trim(k), '') = '';
    insert into public.emp_rekeys (kind, from_key, to_key, from_name, to_name, user_id, apps, note, created_by)
    values ('purge', trim(k), '', coalesce(nm, ''), '', p.id, array['attendance', 'leave', 'monthly-report'], 'account deleted completely', auth.uid());
    n := n + 1;
  end loop;
  if n = 0 then   -- Employee ID নেই: অ্যাকাউন্ট দিয়েই চেনা যায় (Attendance এ u-... ID)
    insert into public.emp_rekeys (kind, from_key, to_key, from_name, to_name, user_id, apps, note, created_by)
    values ('purge', '', '', coalesce(nm, ''), '', p.id, array['attendance', 'leave', 'monthly-report'], 'account deleted completely', auth.uid());
    n := 1;
  end if;
  delete from public.employee_history where user_id = p.id;
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, actor_id, actor_email, actor_name)
  select 'core', 'profiles', 'User', coalesce(nm, ''), 'Delete', jsonb_build_object('employee_id', p.employee_id), jsonb_build_object('removed_from_apps', array['attendance', 'leave', 'monthly-report']),
         auth.uid(), a.email, a.full_name from public.profiles a where a.id = auth.uid();
  return jsonb_build_object('ok', true, 'keys', n);
end $$;
revoke execute on function public.scs_user_purge_prepare(uuid) from public, anon;
grant execute on function public.scs_user_purge_prepare(uuid) to authenticated;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 46; $$;
