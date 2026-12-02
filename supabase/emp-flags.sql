-- =====================================================================
--  v31: হাজিরা ও স্যালারি শিটের অনুমতি (Admin Console → Employees → ম্যানেজ)
--   att_enabled    = হাজিরা দিতে পারবে / Attendance অ্যাপের কর্মী তালিকায় থাকবে
--   salary_enabled = মান্থলি স্যালারি শিটে নাম যাবে
--  (কোম্পানির মালিক/অ্যাডমিনদের দুটোই বন্ধ রাখা যায়) — বারবার Run করলেও সমস্যা নেই
-- =====================================================================
alter table public.profiles add column if not exists att_enabled boolean not null default true;
alter table public.profiles add column if not exists salary_enabled boolean not null default true;

create or replace function public.scs_profile_flags_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super_admin() and coalesce(current_setting('scs.sys', true), '') <> '1' then
    new.att_enabled := old.att_enabled; new.salary_enabled := old.salary_enabled;
  end if;
  return new;
end $$;
drop trigger if exists scs_profile_flags_guard on public.profiles;
create trigger scs_profile_flags_guard before update on public.profiles for each row execute function public.scs_profile_flags_guard();

drop function if exists public.scs_app_employees(text);
create or replace function public.scs_app_employees(p_app text)
returns table (user_id uuid, employee_id text, full_name text, phone text, email text, photo_url text, designation text, department text, app_role text, created_at timestamptz, att_enabled boolean, salary_enabled boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.employee_id, coalesce(nullif(trim(p.full_name), ''), p.email), p.phone, p.email, p.photo_url, p.designation, p.department,
         case when p.is_super_admin then 'admin' else (select a.role from public.app_access a where a.user_id = p.id and a.app_key = p_app) end,
         p.created_at, p.att_enabled, p.salary_enabled
  from public.profiles p
  where public.has_app(p_app) and p.status = 'active' and p.is_employee and p.employee_id is not null
  order by p.created_at;
$$;
revoke execute on function public.scs_app_employees(text) from public, anon;
grant execute on function public.scs_app_employees(text) to authenticated;