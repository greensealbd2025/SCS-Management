-- Supabase SQL Editor এ Run করুন (emp-flags.sql এর পরে; বারবার Run করলেও সমস্যা নেই)
-- v31d: Attendance / Monthly Report / Chemical Order এ মালিক-অ্যাডমিনরাও পাওয়া যায় (হাজিরা ও স্যালারিতে বন্ধ থাকলে বাদ),
--       Leave এ শুধু Super Admin রা (অ্যাপ্রুভার হিসেবে); is_super / is_employee কলাম যোগ
drop function if exists public.scs_app_employees(text);
create or replace function public.scs_app_employees(p_app text)
returns table (user_id uuid, employee_id text, full_name text, phone text, email text, photo_url text, designation text, department text, app_role text, created_at timestamptz, att_enabled boolean, salary_enabled boolean, is_super boolean, is_employee boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.employee_id, coalesce(nullif(trim(p.full_name), ''), p.email), p.phone, p.email, p.photo_url, p.designation, p.department,
         case when p.is_super_admin then 'admin' else (select a.role from public.app_access a where a.user_id = p.id and a.app_key = p_app) end,
         p.created_at, (p.att_enabled and p.is_employee), (p.salary_enabled and p.is_employee), p.is_super_admin, p.is_employee
  from public.profiles p
  where public.has_app(p_app) and p.status = 'active' and p.employee_id is not null
    and (p.is_employee or p_app in ('attendance', 'monthly-report', 'chemical-order') or (p_app = 'leave' and p.is_super_admin))
  order by p.created_at;
$$;
revoke execute on function public.scs_app_employees(text) from public, anon;
grant execute on function public.scs_app_employees(text) to authenticated;