-- =====================================================================
--  v103: আগেই মুছে যাওয়া অ্যাকাউন্টের পড়ে থাকা রেকর্ড (Attendance / Leave) Admin Console থেকে মুছে ফেলা
--  Employee Management → মার্জ ট্যাবে পুরনো রেকর্ড টিক দিয়ে "🗑 মুছুন"। বারবার Run করলেও সমস্যা নেই।
-- =====================================================================
create or replace function public.scs_rekeyed(p_app text, p_key text, p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.emp_rekeys k where (k.apps is null or p_app = any(k.apps)) and (
    (coalesce(p_key, '') <> '' and k.kind in ('merge', 'left', 'purge') and lower(k.from_key) = lower(p_key)) or
    (coalesce(p_key, '') = '' and k.kind = 'name' and lower(k.from_name) = lower(coalesce(p_name, '')))));
$$;

create or replace function public.scs_emp_candidates() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare out jsonb := '[]'::jsonb; ids text[];
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  select coalesce(array_agg(lower(employee_id)), '{}') into ids from public.profiles where employee_id is not null;
  -- Attendance: Employees শিট [ID, EmpID, Name, …] — ID "u-…" = অ্যাকাউন্টের
  select out || coalesce(jsonb_agg(jsonb_build_object('app', 'attendance', 'id', r ->> 1, 'name', r ->> 2)), '[]'::jsonb) into out
  from public.gas_sheets s, jsonb_array_elements(s.data) with ordinality as x(r, o)
  where s.app_key = 'attendance' and lower(s.name) in ('employees', 'staff', 'কর্মকর্তাবৃন্দ', 'কর্মকর্তা') and x.o > 1 and jsonb_typeof(r) = 'array'
    and coalesce(r ->> 1, '') <> '' and (coalesce(r ->> 0, '') !~ '^u-' or not exists (select 1 from public.profiles pp where 'u-' || replace(pp.id::text, '-', '') = r ->> 0)) and not (lower(r ->> 1) = any(ids)) and (r ->> 1) !~* '\(left ' and not public.scs_rekeyed('attendance', r ->> 1, r ->> 2);
  -- Leave: Employee List [SL, Name, Designation, Mobile, ID, …]
  select out || coalesce(jsonb_agg(jsonb_build_object('app', 'leave', 'id', r ->> 4, 'name', r ->> 1)), '[]'::jsonb) into out
  from public.gas_sheets s, jsonb_array_elements(s.data) with ordinality as x(r, o)
  where s.app_key = 'leave' and s.name = 'Employee List' and x.o > 1 and jsonb_typeof(r) = 'array'
    and coalesce(r ->> 4, '') <> '' and not (lower(r ->> 4) = any(ids)) and (r ->> 4) !~* '\(left ' and not public.scs_rekeyed('leave', r ->> 4, r ->> 1);
  -- Daily Expense: Employees [EmpID, Name, …]
  select out || coalesce(jsonb_agg(jsonb_build_object('app', 'daily-expense', 'id', r ->> 0, 'name', r ->> 1)), '[]'::jsonb) into out
  from public.gas_sheets s, jsonb_array_elements(s.data) with ordinality as x(r, o)
  where s.app_key = 'daily-expense' and s.name = 'Employees' and x.o > 1 and jsonb_typeof(r) = 'array'
    and coalesce(r ->> 0, '') <> '' and not (lower(r ->> 0) = any(ids)) and (r ->> 0) !~* '\(left ' and not public.scs_rekeyed('daily-expense', r ->> 0, r ->> 1);
  -- Chemical Order: বিক্রেতার নাম (DB_Sellers [ID, Seller Name, …])
  -- v31: সেলারের তালিকা (DB_Sellers) + অর্ডারে সত্যিই "Order By" এ যত নাম আছে (মান্থলি রিপোর্টের সেলার গোনার উৎস), একই নাম একবার;
  --      যে নাম কোনো অ্যাকাউন্টের পুরো নামের সাথে হুবহু মেলে সেটা বাদ (ওটা আগেই মিলে আছে)
  select out || coalesce(jsonb_agg(jsonb_build_object('app', 'chemical-order', 'id', '', 'name', z.nm)), '[]'::jsonb) into out
  from (
    select distinct on (btrim(n.nm)) btrim(n.nm) as nm from (
      select r ->> 1 as nm
        from public.gas_sheets s, jsonb_array_elements(s.data) with ordinality as x(r, o)
       where s.app_key = 'chemical-order' and s.name = 'DB_Sellers' and x.o > 1 and jsonb_typeof(r) = 'array'
      union all
      select r ->> 16
        from public.gas_sheets s, jsonb_array_elements(s.data) with ordinality as x(r, o)
       where s.app_key = 'chemical-order' and s.name not like 'DB\_%' and x.o > 1 and jsonb_typeof(r) = 'array' and coalesce(r ->> 1, '') ~ '^\d{6}-\d+'
    ) n
    where coalesce(btrim(n.nm), '') <> ''
      and not exists (select 1 from public.profiles p where btrim(coalesce(p.full_name, '')) = btrim(n.nm))
      and not public.scs_rekeyed('chemical-order', '', btrim(n.nm))
    order by btrim(n.nm)
  ) z;
  return out;
end $$;

create or replace function public.scs_legacy_purge(p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare it jsonb; a text; k text; nm text; n int := 0;
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    a := it ->> 'app'; k := trim(coalesce(it ->> 'id', '')); nm := trim(coalesce(it ->> 'name', ''));
    continue when a not in ('attendance', 'leave') or k = '';
    if exists (select 1 from public.profiles p where lower(p.employee_id) = lower(k)) then
      raise exception 'This ID belongs to a live account: % / এটা চলমান অ্যাকাউন্টের ID: %', k, k;
    end if;
    insert into public.emp_rekeys (kind, from_key, to_key, from_name, to_name, user_id, apps, note, created_by)
    values ('purge', k, '', nm, '', null, array[a, 'monthly-report'], 'old record deleted', auth.uid());
    n := n + 1;
  end loop;
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, actor_id, actor_email, actor_name)
  select 'core', 'emp_rekeys', 'Old employee records', n::text, 'Delete', p_items, jsonb_build_object('deleted', n), auth.uid(), a2.email, a2.full_name
  from public.profiles a2 where a2.id = auth.uid();
  return jsonb_build_object('ok', true, 'n', n);
end $$;
revoke execute on function public.scs_legacy_purge(jsonb) from public, anon;
grant execute on function public.scs_legacy_purge(jsonb) to authenticated;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 48; $$;
