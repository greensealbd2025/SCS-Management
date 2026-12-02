-- Supabase SQL Editor এ একবার Run করুন (বারবার Run করলেও সমস্যা নেই)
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
    and coalesce(r ->> 1, '') <> '' and coalesce(r ->> 0, '') !~ '^u-' and not (lower(r ->> 1) = any(ids)) and (r ->> 1) !~* '\(left ' and not public.scs_rekeyed('attendance', r ->> 1, r ->> 2);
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
    select distinct on (lower(btrim(n.nm))) btrim(n.nm) as nm from (
      select r ->> 1 as nm
        from public.gas_sheets s, jsonb_array_elements(s.data) with ordinality as x(r, o)
       where s.app_key = 'chemical-order' and s.name = 'DB_Sellers' and x.o > 1 and jsonb_typeof(r) = 'array'
      union all
      select r ->> 16
        from public.gas_sheets s, jsonb_array_elements(s.data) with ordinality as x(r, o)
       where s.app_key = 'chemical-order' and s.name not like 'DB\_%' and x.o > 1 and jsonb_typeof(r) = 'array' and coalesce(r ->> 1, '') ~ '^\d{6}-\d+'
    ) n
    where coalesce(btrim(n.nm), '') <> ''
      and not exists (select 1 from public.profiles p where lower(btrim(coalesce(p.full_name, ''))) = lower(btrim(n.nm)))
      and not public.scs_rekeyed('chemical-order', '', btrim(n.nm))
    order by lower(btrim(n.nm))
  ) z;
  return out;
end $$;
revoke execute on function public.scs_emp_candidates() from public, anon;
grant execute on function public.scs_emp_candidates() to authenticated;
