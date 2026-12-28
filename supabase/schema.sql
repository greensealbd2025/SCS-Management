-- =====================================================================
--  SCS Management — Supabase database schema
--  Swarup Construction Solution
-- ---------------------------------------------------------------------
--  Supabase Dashboard > SQL Editor > New query > এই পুরো ফাইল পেস্ট > Run
--  ফাইলটি একাধিকবার Run করলেও সমস্যা নেই (idempotent)।
--
--  কাঠামো:
--   * profiles / app_access / apps  -> অ্যাকাউন্ট, অনুমোদন, কোন অ্যাপে কী রোল
--   * audit_log                      -> সব অ্যাপের লাইফটাইম অ্যাক্টিভিটি লগ
--                                       (ডাটাবেস ট্রিগার লেখে; এডিট কেউ পারে না, ডিলিট শুধু Super Admin)
--   * v2: profile = employee, profile_documents, sys_settings, app_pins,
--         notifications / push_subscriptions, password_reset_codes
--   * chem_*   -> SCS Chemical Order
--   * att_*    -> SCS Employee Attendance
--   * mr_*     -> SCS Monthly Report
--   * শেয়ার্ড ডাটা:
--       chem_orders          -> Chemical Order লেখে, Monthly Report শুধু পড়ে
--       att_monthly_summary  -> Attendance লেখে,     Monthly Report শুধু পড়ে
-- =====================================================================

create extension if not exists pgcrypto;

-- =====================================================================
--  1. CORE: apps, profiles, app_access
-- =====================================================================
create table if not exists public.apps (
  key         text primary key,
  name        text not null,
  name_bn     text,
  description text,
  path        text not null,
  icon        text default '📦',
  color       text default '#e91e63',
  sort_order  int  default 0,
  active      boolean not null default true
);

insert into public.apps (key, name, name_bn, description, path, icon, color, sort_order) values
  ('monthly-report', 'SCS Monthly Report',      'এসসিএস মান্থলি রিপোর্ট',   'Monthly sales, store, transport, salary & loan reports', '/apps/monthly-report/', '📊', '#7c3aed', 1),
  ('attendance',     'SCS Employee Attendance', 'এসসিএস এমপ্লয়ি অ্যাটেন্ডেন্স', 'GPS clock-in, leave record & monthly attendance',     '/apps/attendance/',     '🕘', '#e91e63', 2),
  ('chemical-order', 'SCS Chemical Order',      'এসসিএস কেমিক্যাল অর্ডার',  'Orders, bill & challan, SMS, products & sellers',      '/apps/chemical-order/', '🧪', '#db2777', 3)
-- v20: আগে থেকে থাকলে কিছুই বদলায় না — Admin Console এ দেওয়া নাম, ক্রম, আইকন, রং যেমন আছে থাকে
on conflict (key) do nothing;

create table if not exists public.profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  email          text not null,
  full_name      text default '',
  phone          text default '',
  status         text not null default 'pending' check (status in ('pending','active','disabled')),
  is_super_admin boolean not null default false,
  approved_by    uuid,
  approved_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  updated_by     uuid
);

create table if not exists public.app_access (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  app_key    text not null references public.apps(key) on delete cascade on update cascade,
  role       text not null default 'user' check (role in ('user','admin')),
  granted_by uuid,
  granted_at timestamptz not null default now(),
  primary key (user_id, app_key)
);

-- নতুন সাইন-আপ -> profiles এ 'pending' রো
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          coalesce(new.raw_user_meta_data->>'phone', ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- permission helpers ----------
create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and is_super_admin and status = 'active');
$$;

-- p_role = 'user' -> user বা admin হলেই চলবে; 'admin' -> শুধু admin
create or replace function public.has_app(p_app text, p_role text default 'user') returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_super_admin() or exists (
    select 1 from public.app_access a
    join public.profiles p on p.id = a.user_id
    where a.user_id = auth.uid() and p.status = 'active' and a.app_key = p_app
      and (p_role = 'user' or a.role = 'admin'));
$$;

-- সাধারণ ইউজার নিজের status / super-admin ফ্ল্যাগ বদলাতে পারবে না
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then            -- SQL Editor / service role
    new.updated_at := now(); return new;
  end if;
  if not public.is_super_admin() then
    new.status := old.status;
    new.is_super_admin := old.is_super_admin;
    new.approved_by := old.approved_by;
    new.approved_at := old.approved_at;
    new.email := old.email;
  elsif new.status = 'active' and old.status <> 'active' then
    new.approved_by := auth.uid(); new.approved_at := now();
  end if;
  new.updated_at := now(); new.updated_by := auth.uid();
  return new;
end $$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

create or replace function public.app_access_stamp() returns trigger
language plpgsql as $$
begin
  new.granted_by := coalesce(auth.uid(), new.granted_by);
  new.granted_at := now();
  return new;
end $$;

drop trigger if exists app_access_stamp on public.app_access;
create trigger app_access_stamp before insert or update on public.app_access
  for each row execute function public.app_access_stamp();

-- =====================================================================
--  2. AUDIT LOG (lifetime activity history, ডাটাবেস নিজেই লেখে)
-- =====================================================================
create table if not exists public.audit_log (
  id             bigint generated always as identity primary key,
  at             timestamptz not null default now(),
  app_key        text not null,
  table_name     text not null,
  entity         text,
  record_ref     text,
  action         text not null,           -- Add / Edit / Delete
  old_data       jsonb,
  new_data       jsonb,
  changed_fields text[],
  actor_id       uuid,
  actor_email    text,
  actor_name     text
);
create index if not exists audit_log_app_at on public.audit_log (app_key, at desc);
create index if not exists audit_log_ref    on public.audit_log (app_key, record_ref);
create index if not exists audit_log_actor  on public.audit_log (actor_id, at desc);

-- TG_ARGV[0] = app_key, TG_ARGV[1] = entity label, TG_ARGV[2] = ref column
create or replace function public.audit_trigger() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_old jsonb; v_new jsonb; v_changed text[]; v_ref text;
  v_uid uuid := auth.uid(); v_email text; v_name text;
begin
  -- ব্যাকআপ রিস্টোরের সময় লগ লেখা হয় না (পুরনো লগ ব্যাকআপ থেকেই আসে)
  if current_setting('scs.restoring', true) = '1' then return coalesce(new, old); end if;
  if tg_op in ('UPDATE','DELETE') then v_old := to_jsonb(old); end if;
  if tg_op in ('INSERT','UPDATE') then v_new := to_jsonb(new); end if;

  if tg_op = 'UPDATE' then
    select array_agg(k order by k) into v_changed from (
      select n.key as k from jsonb_each(v_new) n
       where n.key not in ('updated_at','updated_by') and (v_old -> n.key) is distinct from n.value
      union
      select o.key from jsonb_each(v_old) o where not (v_new ? o.key)
    ) s;
    if v_changed is null then return new; end if;   -- কিছুই বদলায়নি -> লগ নয়
  end if;

  v_ref := coalesce(v_new ->> tg_argv[2], v_old ->> tg_argv[2]);

  if v_uid is not null then
    select email, coalesce(nullif(full_name, ''), email) into v_email, v_name
      from public.profiles where id = v_uid;
  else
    v_name := 'System';
  end if;

  insert into public.audit_log (app_key, table_name, entity, record_ref, action,
                                old_data, new_data, changed_fields, actor_id, actor_email, actor_name)
  values (tg_argv[0], tg_table_name, tg_argv[1], v_ref,
          case tg_op when 'INSERT' then 'Add' when 'UPDATE' then 'Edit' else 'Delete' end,
          v_old, v_new, v_changed, v_uid, v_email, v_name);
  return coalesce(new, old);
end $$;

-- created_by / updated_by / updated_at স্বয়ংক্রিয়
create or replace function public.stamp_row() returns trigger
language plpgsql as $$
begin
  if current_setting('scs.restoring', true) = '1' then return new; end if;
  if tg_op = 'INSERT' then
    new.created_at := coalesce(new.created_at, now());
    new.created_by := coalesce(auth.uid(), new.created_by);
  else
    new.created_at := old.created_at;
    new.created_by := old.created_by;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

-- helper to attach both triggers
create or replace function public.scs_attach_triggers(p_table text, p_app text, p_entity text, p_ref text, p_stamp boolean default true)
returns void language plpgsql as $$
begin
  execute format('drop trigger if exists zz_audit on public.%I', p_table);
  execute format('create trigger zz_audit after insert or update or delete on public.%I for each row execute function public.audit_trigger(%L, %L, %L)', p_table, p_app, p_entity, p_ref);
  if p_stamp then
    execute format('drop trigger if exists aa_stamp on public.%I', p_table);
    execute format('create trigger aa_stamp before insert or update on public.%I for each row execute function public.stamp_row()', p_table);
  end if;
end $$;

-- কে কাকে কোন অ্যাপের অ্যাক্সেস দিল / অনুমোদন দিল — সেটাও লগে থাকবে
select public.scs_attach_triggers('profiles',   'core', 'User',       'email',   false);
select public.scs_attach_triggers('app_access', 'core', 'App Access', 'user_id', false);

-- =====================================================================
--  3. SCS CHEMICAL ORDER
-- =====================================================================
create table if not exists public.chem_products (
  id           text primary key default substr(md5(gen_random_uuid()::text), 1, 8),
  product_name text not null,
  unit         text not null default '',
  pack_sizes   text[] not null default '{}',
  sort_order   int not null default 0,
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);
create unique index if not exists chem_products_name_unit on public.chem_products (lower(product_name), lower(unit));

create table if not exists public.chem_sellers (
  id         text primary key default substr(md5(gen_random_uuid()::text), 1, 8),
  name       text not null,
  sort_order int not null default 0,
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);
create unique index if not exists chem_sellers_name on public.chem_sellers (lower(name));

-- একটি অর্ডার = একটি রো; প্রোডাক্টগুলো items (jsonb) এ
create table if not exists public.chem_orders (
  order_no               text primary key,
  delivery_at            text not null default '',
  client_name            text not null default '',
  mobile                 text not null default '',
  address                text not null default '',
  transport_fee          numeric not null default 0,
  scs_transport_cost     numeric not null default 0,
  order_by               text not null default '',
  commission_holder_name text not null default '',
  items                  jsonb not null default '[]'::jsonb,
  sms_status             text not null default 'Pending',
  pdf_status             text not null default 'Not Uploaded',
  pdf_path               text,
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);
create index if not exists chem_orders_created on public.chem_orders (created_at desc);
create index if not exists chem_orders_mobile  on public.chem_orders (mobile);

create table if not exists public.chem_settings (
  key   text primary key,
  value jsonb,
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);

-- গোপন তথ্য (SMS API key) — কেউ পড়তে পারে না, শুধু Netlify function (service role)
create table if not exists public.chem_secrets (
  key        text primary key,
  value      text,
  updated_at timestamptz default now(),
  updated_by uuid
);

select public.scs_attach_triggers('chem_products', 'chemical-order', 'Product',  'product_name');
select public.scs_attach_triggers('chem_sellers',  'chemical-order', 'Seller',   'name');
select public.scs_attach_triggers('chem_orders',   'chemical-order', 'Order',    'order_no');
select public.scs_attach_triggers('chem_settings', 'chemical-order', 'Settings', 'key');

create or replace function public.chem_set_secret(p_key text, p_value text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_app('chemical-order', 'admin') then raise exception 'Admin access required'; end if;
  insert into public.chem_secrets (key, value, updated_at, updated_by) values (p_key, p_value, now(), auth.uid())
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = auth.uid();
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, changed_fields, actor_id, actor_email, actor_name)
  select 'chemical-order', 'chem_secrets', 'Settings', p_key, 'Edit', null, jsonb_build_object('value','•••• (changed)'), array['value'],
         auth.uid(), p.email, coalesce(nullif(p.full_name,''), p.email) from public.profiles p where p.id = auth.uid();
end $$;

create or replace function public.chem_next_order_no() returns text
language sql stable set search_path = public as $$
  select to_char(now() at time zone 'Asia/Dhaka', 'YYYYMM') || '-' ||
         lpad((coalesce(max(split_part(order_no, '-', 2)::int), 0) + 1)::text, 2, '0')
  from public.chem_orders
  where order_no like to_char(now() at time zone 'Asia/Dhaka', 'YYYYMM') || '-%'
    and split_part(order_no, '-', 2) ~ '^[0-9]+$';
$$;

-- নতুন অর্ডার: অর্ডার নম্বর এখানেই (লক করে) তৈরি হয় — দুজন একসাথে সাবমিট করলেও নম্বর ডুপ্লিকেট হবে না
create or replace function public.chem_create_order(p jsonb) returns text
language plpgsql security invoker set search_path = public as $$
declare v_no text;
begin
  if not public.has_app('chemical-order') then raise exception 'Chemical Order access required'; end if;
  perform pg_advisory_xact_lock(hashtext('scs_chem_order_no'));
  v_no := public.chem_next_order_no();
  insert into public.chem_orders (order_no, delivery_at, client_name, mobile, address, transport_fee,
                                  scs_transport_cost, order_by, commission_holder_name, items, sms_status, pdf_status)
  values (v_no, coalesce(p->>'delivery_at',''), coalesce(p->>'client_name',''), coalesce(p->>'mobile',''),
          coalesce(p->>'address',''), coalesce((p->>'transport_fee')::numeric, 0),
          coalesce((p->>'scs_transport_cost')::numeric, 0), coalesce(p->>'order_by',''),
          coalesce(p->>'commission_holder_name',''), coalesce(p->'items','[]'::jsonb), 'Pending', 'Not Uploaded');
  return v_no;
end $$;

-- লাইভ রিফ্রেশের জন্য হালকা "ভার্সন"
create or replace function public.chem_data_version() returns text
language sql stable set search_path = public as $$
  select coalesce((select max(id) from public.audit_log where app_key = 'chemical-order'), 0)::text || '-' ||
         (select count(*) from public.chem_orders)::text;
$$;

-- =====================================================================
--  4. SCS EMPLOYEE ATTENDANCE
-- =====================================================================
create table if not exists public.att_employees (
  id          text primary key,
  emp_id      text not null,
  name        text not null default '',
  designation text not null default '',
  department  text not null default '',
  mobile      text not null default '',
  photo_url   text not null default '',
  sort_order  int not null default 0,
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);

create table if not exists public.att_records (
  id               text primary key,
  emp_id           text not null,
  date             text not null,          -- yyyy-MM-dd
  type             text not null,          -- Clock IN / Clock Out
  time             text not null default '',
  lat              double precision default 0,
  lng              double precision default 0,
  location_text    text default '',
  note             text default '',
  created_by_label text default 'user',
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);
create index if not exists att_records_date on public.att_records (date);
create index if not exists att_records_emp  on public.att_records (emp_id, date);

create table if not exists public.att_settings (
  key   text primary key,
  value jsonb,
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);

-- শেয়ার্ড টেবিল: Attendance লেখে, Monthly Report পড়ে
create table if not exists public.att_monthly_summary (
  month_key       text not null,           -- yyyy-MM
  emp_id          text not null,
  sl_no           int  not null default 0,
  name            text not null default '',
  designation     text not null default '',
  department      text not null default '',
  photo_url       text not null default '',
  present         int  not null default 0,
  absent          int  not null default 0,
  late_days       int  not null default 0,
  attendance_rate text not null default '0%',
  updated_at      timestamptz default now(),
  updated_by      uuid,
  primary key (month_key, emp_id)
);

select public.scs_attach_triggers('att_employees', 'attendance', 'Employee',   'emp_id');
select public.scs_attach_triggers('att_records',   'attendance', 'Attendance', 'emp_id');
select public.scs_attach_triggers('att_settings',  'attendance', 'Settings',   'key');

-- =====================================================================
--  5. SCS MONTHLY REPORT
-- =====================================================================
create table if not exists public.mr_month_data (
  month_key text primary key check (month_key ~ '^\d{4}-\d{2}$'),
  data      jsonb not null default '{}'::jsonb,
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);

create table if not exists public.mr_settings (
  key   text primary key,
  value text,
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);

select public.scs_attach_triggers('mr_month_data', 'monthly-report', 'Monthly Report', 'month_key');
select public.scs_attach_triggers('mr_settings',   'monthly-report', 'Settings',       'key');

-- =====================================================================
--  6. ROW LEVEL SECURITY
-- =====================================================================
alter table public.apps                enable row level security;
alter table public.profiles            enable row level security;
alter table public.app_access          enable row level security;
alter table public.audit_log           enable row level security;
alter table public.chem_products       enable row level security;
alter table public.chem_sellers        enable row level security;
alter table public.chem_orders         enable row level security;
alter table public.chem_settings       enable row level security;
alter table public.chem_secrets        enable row level security;
alter table public.att_employees       enable row level security;
alter table public.att_records         enable row level security;
alter table public.att_settings        enable row level security;
alter table public.att_monthly_summary enable row level security;
alter table public.mr_month_data       enable row level security;
alter table public.mr_settings         enable row level security;

do $$
declare r record;
begin
  -- পুরনো পলিসি মুছে নতুন করে বানানো (বারবার Run করা যায়)
  for r in select schemaname, tablename, policyname from pg_policies
           where schemaname = 'public' and policyname like 'scs_%' loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- core
create policy scs_apps_read   on public.apps for select to authenticated using (true);
create policy scs_apps_write  on public.apps for all    to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

create policy scs_prof_read   on public.profiles for select to authenticated using (id = auth.uid() or public.is_super_admin());
create policy scs_prof_update on public.profiles for update to authenticated using (id = auth.uid() or public.is_super_admin()) with check (id = auth.uid() or public.is_super_admin());
create policy scs_prof_delete on public.profiles for delete to authenticated using (public.is_super_admin() and id <> auth.uid());

create policy scs_acc_read    on public.app_access for select to authenticated using (user_id = auth.uid() or public.is_super_admin());
create policy scs_acc_write   on public.app_access for all    to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

-- audit log: শুধু পড়া যায় (যে অ্যাপে অ্যাক্সেস আছে); 'core' লগ শুধু সুপার অ্যাডমিন
create policy scs_audit_read  on public.audit_log for select to authenticated
  using (case when app_key = 'core' then public.is_super_admin() else public.has_app(app_key) end);

-- chemical order
create policy scs_cp_read   on public.chem_products for select to authenticated using (public.has_app('chemical-order'));
create policy scs_cp_write  on public.chem_products for all    to authenticated using (public.has_app('chemical-order','admin')) with check (public.has_app('chemical-order','admin'));
create policy scs_cs_read   on public.chem_sellers  for select to authenticated using (public.has_app('chemical-order'));
create policy scs_cs_write  on public.chem_sellers  for all    to authenticated using (public.has_app('chemical-order','admin')) with check (public.has_app('chemical-order','admin'));

create policy scs_co_read   on public.chem_orders for select to authenticated using (public.has_app('chemical-order') or public.has_app('monthly-report'));
create policy scs_co_insert on public.chem_orders for insert to authenticated with check (public.has_app('chemical-order'));
create policy scs_co_update on public.chem_orders for update to authenticated using (public.has_app('chemical-order')) with check (public.has_app('chemical-order'));
create policy scs_co_delete on public.chem_orders for delete to authenticated using (public.has_app('chemical-order','admin'));

create policy scs_cset_read  on public.chem_settings for select to authenticated using (public.has_app('chemical-order'));
create policy scs_cset_write on public.chem_settings for all    to authenticated using (public.has_app('chemical-order','admin')) with check (public.has_app('chemical-order','admin'));
-- chem_secrets: কোনো পলিসি নেই = কেউ পড়তে/লিখতে পারে না (শুধু chem_set_secret ফাংশন ও service role)

-- attendance
create policy scs_ae_read   on public.att_employees for select to authenticated using (public.has_app('attendance') or public.has_app('monthly-report'));
create policy scs_ae_write  on public.att_employees for all    to authenticated using (public.has_app('attendance','admin')) with check (public.has_app('attendance','admin'));

create policy scs_ar_read   on public.att_records for select to authenticated using (public.has_app('attendance'));
create policy scs_ar_insert on public.att_records for insert to authenticated with check (public.has_app('attendance'));
create policy scs_ar_update on public.att_records for update to authenticated using (public.has_app('attendance','admin')) with check (public.has_app('attendance','admin'));
create policy scs_ar_delete on public.att_records for delete to authenticated using (public.has_app('attendance','admin'));

create policy scs_aset_read  on public.att_settings for select to authenticated using (public.has_app('attendance'));
create policy scs_aset_write on public.att_settings for all    to authenticated using (public.has_app('attendance','admin')) with check (public.has_app('attendance','admin'));

create policy scs_asum_read  on public.att_monthly_summary for select to authenticated using (public.has_app('attendance') or public.has_app('monthly-report'));
create policy scs_asum_write on public.att_monthly_summary for all    to authenticated using (public.has_app('attendance')) with check (public.has_app('attendance'));

-- monthly report
create policy scs_mm_read   on public.mr_month_data for select to authenticated using (public.has_app('monthly-report'));
create policy scs_mm_insert on public.mr_month_data for insert to authenticated with check (public.has_app('monthly-report'));
create policy scs_mm_update on public.mr_month_data for update to authenticated using (public.has_app('monthly-report')) with check (public.has_app('monthly-report'));
create policy scs_mm_delete on public.mr_month_data for delete to authenticated using (public.has_app('monthly-report','admin'));

create policy scs_ms_read   on public.mr_settings for select to authenticated using (public.has_app('monthly-report'));
create policy scs_ms_write  on public.mr_settings for all    to authenticated using (public.has_app('monthly-report')) with check (public.has_app('monthly-report'));

-- =====================================================================
--  7. STORAGE (লোগো, লেটারহেড, গান, PDF) — bucket: scs-files (private)
--     পাথের প্রথম ফোল্ডার = app key, যেমন chemical-order/letterhead.png
-- =====================================================================
insert into storage.buckets (id, name, public) values ('scs-files', 'scs-files', false)
on conflict (id) do nothing;

drop policy if exists scs_files_read   on storage.objects;
drop policy if exists scs_files_insert on storage.objects;
drop policy if exists scs_files_update on storage.objects;
drop policy if exists scs_files_delete on storage.objects;
create policy scs_files_read   on storage.objects for select to authenticated
  using (bucket_id = 'scs-files' and public.has_app((storage.foldername(name))[1]));
create policy scs_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'scs-files' and public.has_app((storage.foldername(name))[1]));
create policy scs_files_update on storage.objects for update to authenticated
  using (bucket_id = 'scs-files' and public.has_app((storage.foldername(name))[1]));
create policy scs_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'scs-files' and public.has_app((storage.foldername(name))[1]));

-- =====================================================================
--  8. v2: প্রোফাইল = এমপ্লয়ি, ডকুমেন্ট, সিস্টেম সেটিংস, অ্যাডমিন পিন,
--     নোটিফিকেশন / পুশ, পাসওয়ার্ড রিসেট কোড
-- =====================================================================

-- ---------- profiles: এমপ্লয়ি তথ্য ----------
alter table public.profiles add column if not exists employee_id text;
alter table public.profiles add column if not exists photo_url   text not null default '';
alter table public.profiles add column if not exists designation text not null default '';
alter table public.profiles add column if not exists department  text not null default '';
alter table public.profiles add column if not exists is_employee boolean not null default true;
create unique index if not exists profiles_employee_id on public.profiles (employee_id) where employee_id is not null;

alter table public.att_employees add column if not exists user_id uuid references public.profiles(id) on delete set null;
alter table public.att_employees add column if not exists active  boolean not null default true;
create unique index if not exists att_employees_user on public.att_employees (user_id) where user_id is not null;

-- পরের Employee ID (SCS-101, SCS-102 ...)
create or replace function public.scs_next_emp_id() returns text
language sql stable security definer set search_path = public as $$
  select 'SCS-' || (greatest(
    100,
    coalesce((select max(substring(emp_id from '^SCS-(\d+)$')::int) from public.att_employees where emp_id ~ '^SCS-\d+$'), 100),
    coalesce((select max(substring(employee_id from '^SCS-(\d+)$')::int) from public.profiles where employee_id ~ '^SCS-\d+$'), 100)
  ) + 1)::text;
$$;

-- সাধারণ ইউজার নিজের status / super-admin / Employee ID / পদবি বদলাতে পারবে না
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    if not public.is_super_admin() then
      new.status := old.status;
      new.is_super_admin := old.is_super_admin;
      new.approved_by := old.approved_by;
      new.approved_at := old.approved_at;
      new.email := old.email;
      -- Employee ID নিজে বদলাতে পারে (ইউনিক হতে হবে); অ্যাডমিনও যে কারোটা বদলাতে পারেন
      new.designation := old.designation;
      new.department := old.department;
      new.is_employee := old.is_employee;
    elsif new.status = 'active' and old.status <> 'active' then
      new.approved_by := auth.uid(); new.approved_at := now();
    end if;
    new.updated_by := auth.uid();
  end if;
  new.employee_id := nullif(trim(coalesce(new.employee_id, '')), '');
  if new.status = 'active' and new.is_employee and new.employee_id is null then
    new.employee_id := public.scs_next_emp_id();
  end if;
  new.updated_at := now();
  return new;
end $$;

-- অনুমোদিত অ্যাকাউন্ট -> Attendance-এর এমপ্লয়ি (নাম, মোবাইল, ছবি, ID সবসময় প্রোফাইল থেকে)
create or replace function public.sync_employee_from_profile() returns trigger
language plpgsql security definer set search_path = public as $$
declare e record; v_name text;
begin
  if current_setting('scs.restoring', true) = '1' then return null; end if;
  v_name := coalesce(nullif(trim(new.full_name), ''), new.email);
  select * into e from public.att_employees where user_id = new.id;
  if not (new.status = 'active' and new.is_employee) then
    if found and e.active then update public.att_employees set active = false where id = e.id; end if;
    return null;
  end if;
  if not found then
    -- পুরনো শিট থেকে আনা একই Employee ID থাকলে সেটার সাথেই জুড়ে দেওয়া (হাজিরার ইতিহাস ঠিক থাকে)
    select * into e from public.att_employees where emp_id = new.employee_id and user_id is null limit 1;
    if found then
      update public.att_employees set user_id = new.id where id = e.id;
    else
      insert into public.att_employees (id, emp_id, name, designation, department, mobile, photo_url, sort_order, user_id, active)
      values ('u-' || replace(new.id::text, '-', ''), new.employee_id, v_name, new.designation, new.department,
              new.phone, new.photo_url, coalesce((select max(sort_order) from public.att_employees), 0) + 1, new.id, true);
      return null;
    end if;
  end if;
  if e.emp_id is distinct from new.employee_id then
    update public.att_records set emp_id = new.employee_id where emp_id = e.emp_id;
    delete from public.att_monthly_summary where emp_id = new.employee_id;
    update public.att_monthly_summary set emp_id = new.employee_id where emp_id = e.emp_id;
  end if;
  update public.att_employees set
    emp_id = new.employee_id, name = v_name, mobile = new.phone,
    photo_url   = case when new.photo_url   <> '' then new.photo_url   else photo_url   end,
    designation = case when new.designation <> '' then new.designation else designation end,
    department  = case when new.department  <> '' then new.department  else department  end,
    active = true, user_id = new.id
  where id = e.id;
  return null;
exception when others then
  -- এমপ্লয়ি সিঙ্কে সমস্যা হলেও অ্যাকাউন্ট অনুমোদন/সেভ আটকাবে না
  raise warning 'SCS employee sync skipped for %: %', new.email, sqlerrm;
  return null;
end $$;

drop trigger if exists zz_sync_employee on public.profiles;
create trigger zz_sync_employee after insert or update on public.profiles
  for each row execute function public.sync_employee_from_profile();

-- ---------- প্রোফাইল ডকুমেন্ট (NID, সার্টিফিকেট) ----------
create table if not exists public.profile_documents (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  kind       text not null check (kind in ('nid_front','nid_back','certificate','other')),
  title      text not null default '',
  path       text not null,
  mime       text not null default '',
  size       int  not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists profile_documents_user on public.profile_documents (user_id);
select public.scs_attach_triggers('profile_documents', 'core', 'Document', 'title', false);

-- ---------- সিস্টেম সেটিংস (লোগো, SMS গেটওয়ে) ও গোপন তথ্য ----------
create table if not exists public.sys_settings (
  key   text primary key,
  value jsonb,
  updated_at timestamptz default now(),
  updated_by uuid
);
create table if not exists public.sys_secrets (      -- কোনো পলিসি নেই: শুধু Netlify function (service role)
  key        text primary key,
  value      text,
  updated_at timestamptz default now(),
  updated_by uuid
);
select public.scs_attach_triggers('sys_settings', 'core', 'System Settings', 'key', false);

create or replace function public.sys_set_secret(p_key text, p_value text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  insert into public.sys_secrets (key, value, updated_at, updated_by) values (p_key, p_value, now(), auth.uid())
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = auth.uid();
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, new_data, changed_fields, actor_id, actor_email, actor_name)
  select 'core', 'sys_secrets', 'System Settings', p_key, 'Edit', jsonb_build_object('value', '•••• (changed)'), array['value'],
         auth.uid(), p.email, coalesce(nullif(p.full_name, ''), p.email) from public.profiles p where p.id = auth.uid();
end $$;

-- কোন গোপন তথ্য সেট করা আছে (মান নয়, শুধু হ্যাঁ/না)
create or replace function public.sys_secret_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.is_super_admin()
    then coalesce((select jsonb_object_agg(key, (coalesce(value, '') <> '')) from public.sys_secrets where key not like 'vapid%'), '{}'::jsonb)
    else '{}'::jsonb end;
$$;

-- ---------- প্রতিটি অ্যাপের অ্যাডমিন পিন ----------
create table if not exists public.app_pins (
  app_key    text primary key references public.apps(key) on delete cascade on update cascade,
  pin        text not null default '2026' check (pin ~ '^\d{4}$'),
  updated_at timestamptz default now(),
  updated_by uuid
);
insert into public.app_pins (app_key) select key from public.apps on conflict (app_key) do nothing;

create or replace function public.app_pins_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now(); new.updated_by := auth.uid();
  if tg_op = 'UPDATE' and new.pin is distinct from old.pin then
    insert into public.audit_log (app_key, table_name, entity, record_ref, action, new_data, changed_fields, actor_id, actor_email, actor_name)
    select 'core', 'app_pins', 'Admin PIN', new.app_key, 'Edit', jsonb_build_object('pin', '•••• (changed)'), array['pin'],
           auth.uid(), p.email, coalesce(nullif(p.full_name, ''), p.email) from public.profiles p where p.id = auth.uid();
  end if;
  return new;
end $$;
drop trigger if exists app_pins_log on public.app_pins;
create trigger app_pins_log before insert or update on public.app_pins
  for each row execute function public.app_pins_log();

-- নতুন অ্যাপ যোগ হলে তার পিনও তৈরি
create or replace function public.apps_add_pin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.app_pins (app_key) values (new.key) on conflict (app_key) do nothing;
  return null;
end $$;
drop trigger if exists apps_add_pin on public.apps;
create trigger apps_add_pin after insert on public.apps
  for each row execute function public.apps_add_pin();
select public.scs_attach_triggers('apps', 'core', 'App', 'key', false);

-- ---------- নোটিফিকেশন ও পুশ ----------
create table if not exists public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  app_key    text not null default 'core',
  title      text not null,
  body       text not null default '',
  url        text not null default '/',
  created_at timestamptz not null default now(),
  read_at    timestamptz,
  pushed_at  timestamptz
);
create index if not exists notifications_user on public.notifications (user_id, id desc);
create index if not exists notifications_push on public.notifications (pushed_at) where pushed_at is null;

create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);

-- একটি অ্যাপের সব ইউজার (+ Super Admin) কে নোটিফিকেশন; p_app = 'core' হলে শুধু Super Admin
create or replace function public.scs_notify(p_app text, p_title text, p_body text, p_url text, p_exclude uuid default null)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into public.notifications (user_id, app_key, title, body, url)
  select p.id, p_app, p_title, coalesce(p_body, ''), coalesce(p_url, '/')
  from public.profiles p
  where p.status = 'active' and p.id is distinct from p_exclude
    and (p.is_super_admin or exists (select 1 from public.app_access a where a.user_id = p.id and a.app_key = p_app));
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.scs_notify(text, text, text, text, uuid) from public, anon, authenticated;

-- নতুন অ্যাকাউন্ট -> Super Admin দের নোটিফিকেশন
create or replace function public.notify_new_account() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('scs.restoring', true) = '1' then return null; end if;
  perform public.scs_notify('core', 'New account waiting for approval',
    coalesce(nullif(new.full_name, ''), new.email) || ' · ' || coalesce(nullif(new.phone, ''), new.email), '/admin.html', new.id);
  return null;
exception when others then
  return null;
end $$;
drop trigger if exists zz_notify_new_account on public.profiles;
create trigger zz_notify_new_account after insert on public.profiles
  for each row execute function public.notify_new_account();

-- নতুন অর্ডার: নম্বর তৈরি + সবাইকে নোটিফিকেশন (রিস্টোর করা পুরনো অর্ডারে নোটিফিকেশন যায় না)
drop function if exists public.chem_notify_order(text, text, numeric, text);
create or replace function public.chem_create_order(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare v_no text; v_total numeric; v_by text;
begin
  if not public.has_app('chemical-order') then raise exception 'Chemical Order access required'; end if;
  perform pg_advisory_xact_lock(hashtext('scs_chem_order_no'));
  v_no := public.chem_next_order_no();
  insert into public.chem_orders (order_no, delivery_at, client_name, mobile, address, transport_fee,
                                  scs_transport_cost, order_by, commission_holder_name, items, sms_status, pdf_status)
  values (v_no, coalesce(p->>'delivery_at',''), coalesce(p->>'client_name',''), coalesce(p->>'mobile',''),
          coalesce(p->>'address',''), coalesce((p->>'transport_fee')::numeric, 0),
          coalesce((p->>'scs_transport_cost')::numeric, 0), coalesce(p->>'order_by',''),
          coalesce(p->>'commission_holder_name',''), coalesce(p->'items','[]'::jsonb), 'Pending', 'Not Uploaded');
  select coalesce(sum(coalesce(nullif(i->>'quantity','')::numeric, 0) * coalesce(nullif(i->>'discountUnitPrice','')::numeric, 0)), 0)
    into v_total from jsonb_array_elements(coalesce(p->'items','[]'::jsonb)) i;
  v_total := v_total + coalesce((p->>'transport_fee')::numeric, 0);
  v_by := coalesce(p->>'order_by', '');
  perform public.scs_notify('chemical-order', 'New order ' || v_no,
    coalesce(nullif(p->>'client_name', ''), 'Customer') || ' · Tk ' || to_char(v_total, 'FM999,999,999,990') ||
    case when v_by <> '' then ' · by ' || v_by else '' end,
    '/apps/chemical-order/', auth.uid());
  return v_no;
end $$;

-- নোটিফিকেশন লাইভ (Realtime)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- ---------- মোবাইলে পাসওয়ার্ড রিসেট কোড (শুধু Netlify function ব্যবহার করে) ----------
create table if not exists public.password_reset_codes (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  code_hash  text not null,
  expires_at timestamptz not null,
  attempts   int not null default 0,
  sent_count int not null default 1,
  window_start timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- ---------- v2 RLS ----------
alter table public.profile_documents    enable row level security;
alter table public.sys_settings         enable row level security;
alter table public.sys_secrets          enable row level security;
alter table public.app_pins             enable row level security;
alter table public.notifications        enable row level security;
alter table public.push_subscriptions   enable row level security;
alter table public.password_reset_codes enable row level security;

-- Activity Log শুধু Super Admin মুছতে পারেন
create policy scs_audit_delete on public.audit_log for delete to authenticated using (public.is_super_admin());

create policy scs_doc_read   on public.profile_documents for select to authenticated using (user_id = auth.uid() or public.is_super_admin());
create policy scs_doc_insert on public.profile_documents for insert to authenticated with check (user_id = auth.uid() or public.is_super_admin());
create policy scs_doc_delete on public.profile_documents for delete to authenticated using (user_id = auth.uid() or public.is_super_admin());

-- লোগো (branding) লগইনের আগেও দেখা যায়; SMS সেটিং শুধু Super Admin
create policy scs_sys_read  on public.sys_settings for select to anon, authenticated using (key = 'branding' or public.is_super_admin());
create policy scs_sys_write on public.sys_settings for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

-- অ্যাডমিন পিন: শুধু সেই অ্যাপের Admin পড়তে পারে, শুধু Super Admin বদলাতে পারে
create policy scs_pin_read  on public.app_pins for select to authenticated using (public.has_app(app_key, 'admin'));
create policy scs_pin_write on public.app_pins for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

create policy scs_ntf_read   on public.notifications for select to authenticated using (user_id = auth.uid());
create policy scs_ntf_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy scs_ntf_delete on public.notifications for delete to authenticated using (user_id = auth.uid());

create policy scs_push_all on public.push_subscriptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- v2 Storage ----------
-- scs-public (পাবলিক): avatars/<user id>/..., branding/...
insert into storage.buckets (id, name, public) values ('scs-public', 'scs-public', true)
on conflict (id) do update set public = true;

drop policy if exists scs_pub_read   on storage.objects;
drop policy if exists scs_pub_insert on storage.objects;
drop policy if exists scs_pub_update on storage.objects;
drop policy if exists scs_pub_delete on storage.objects;
create policy scs_pub_read on storage.objects for select to authenticated using (bucket_id = 'scs-public');
create policy scs_pub_insert on storage.objects for insert to authenticated with check (bucket_id = 'scs-public' and (
  ((storage.foldername(name))[1] = 'avatars' and (storage.foldername(name))[2] = auth.uid()::text) or public.is_super_admin()));
create policy scs_pub_update on storage.objects for update to authenticated using (bucket_id = 'scs-public' and (
  ((storage.foldername(name))[1] = 'avatars' and (storage.foldername(name))[2] = auth.uid()::text) or public.is_super_admin()));
create policy scs_pub_delete on storage.objects for delete to authenticated using (bucket_id = 'scs-public' and (
  ((storage.foldername(name))[1] = 'avatars' and (storage.foldername(name))[2] = auth.uid()::text) or public.is_super_admin()));

-- scs-files/profiles/<user id>/... : NID ও সার্টিফিকেট (নিজে ও Super Admin)
drop policy if exists scs_prof_files_read   on storage.objects;
drop policy if exists scs_prof_files_insert on storage.objects;
drop policy if exists scs_prof_files_delete on storage.objects;
drop policy if exists scs_prof_files_update on storage.objects;
create policy scs_prof_files_update on storage.objects for update to authenticated using (bucket_id = 'scs-files' and
  (storage.foldername(name))[1] = 'profiles' and ((storage.foldername(name))[2] = auth.uid()::text or public.is_super_admin()));
create policy scs_prof_files_read on storage.objects for select to authenticated using (bucket_id = 'scs-files' and
  (storage.foldername(name))[1] = 'profiles' and ((storage.foldername(name))[2] = auth.uid()::text or public.is_super_admin()));
create policy scs_prof_files_insert on storage.objects for insert to authenticated with check (bucket_id = 'scs-files' and
  (storage.foldername(name))[1] = 'profiles' and ((storage.foldername(name))[2] = auth.uid()::text or public.is_super_admin()));
create policy scs_prof_files_delete on storage.objects for delete to authenticated using (bucket_id = 'scs-files' and
  (storage.foldername(name))[1] = 'profiles' and ((storage.foldername(name))[2] = auth.uid()::text or public.is_super_admin()));

-- আগে থেকে অনুমোদিত অ্যাকাউন্টগুলোকে এমপ্লয়ি তালিকায় আনা (বারবার Run করলেও ক্ষতি নেই)
update public.profiles set is_employee = is_employee where status = 'active';

-- =====================================================================
--  9. v3: SMS কোড টেবিল, Google Drive ব্যাকআপ (pg_cron + pg_net), রিস্টোর, স্কিমা ভার্সন
-- =====================================================================

-- ---------- মোবাইল SMS কোড (অ্যাকাউন্ট খোলা / লগইন / রিসেট) — শুধু Netlify function পড়ে ----------
create table if not exists public.sms_codes (
  phone        text not null,
  purpose      text not null check (purpose in ('signup','login','reset')),
  code_hash    text not null,
  expires_at   timestamptz not null,
  attempts     int not null default 0,
  sent_count   int not null default 1,
  window_start timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  primary key (phone, purpose)
);
alter table public.sms_codes enable row level security;   -- কোনো পলিসি নেই = ব্রাউজার থেকে কেউ পড়তে পারে না

-- ---------- ব্যাকআপের জন্য extension (Supabase ফ্রি প্ল্যানেও আছে) ----------
do $$
begin
  begin create extension if not exists pg_cron with schema pg_catalog; exception when others then raise notice 'pg_cron: %', sqlerrm; end;
  begin create extension if not exists pg_net with schema extensions; exception when others then raise notice 'pg_net: %', sqlerrm; end;
end $$;

create table if not exists public.sys_backup_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  request_id bigint,
  filename   text,
  manual     boolean not null default false,
  error      text
);
alter table public.sys_backup_log enable row level security;
create policy scs_bkl_read on public.sys_backup_log for select to authenticated using (public.is_super_admin());

-- ব্যাকআপে যেসব টেবিল যায় না (গোপন বা অস্থায়ী)
create or replace function public.scs_backup_excluded() returns text[]
language sql immutable as $$
  select array['sys_secrets','chem_secrets','password_reset_codes','sms_codes','push_subscriptions','notifications','sys_backup_log'];
$$;

-- পুরো ডাটাবেসের লাইফটাইম ব্যাকআপ (JSON) — ভবিষ্যতের নতুন অ্যাপের টেবিলও নিজে থেকে আসে
create or replace function public.scs_backup_snapshot() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; v jsonb; tbls jsonb := '{}'::jsonb; cnt jsonb := '{}'::jsonb;
begin
  if auth.uid() is not null and not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  for r in select tablename from pg_tables where schemaname = 'public' and tablename <> all (public.scs_backup_excluded()) order by tablename loop
    execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from public.%I t', r.tablename) into v;
    tbls := tbls || jsonb_build_object(r.tablename, v);
    cnt := cnt || jsonb_build_object(r.tablename, jsonb_array_length(v));
  end loop;
  return jsonb_build_object('format', 'scs-management-backup', 'version', 1, 'created_at', now(),
    'note', 'Restore: SCS Management > Admin Console > Backup > Restore from file. Storage files (photos, PDFs) are not inside this file.',
    'counts', cnt, 'tables', tbls);
end $$;
revoke execute on function public.scs_backup_snapshot() from public, anon;

-- Google Drive (Apps Script Web App) এ ব্যাকআপ পাঠানো
create or replace function public.scs_backup_run(p_manual boolean default false) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare cfg jsonb; url text; fname text; rid bigint;
begin
  if auth.uid() is not null and not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  select value into cfg from public.sys_settings where key = 'backup';
  url := coalesce(cfg ->> 'scriptUrl', '');
  if url = '' then raise exception 'Google Drive backup is not set up (Admin Console > Backup)'; end if;
  fname := 'SCS-backup-' || to_char(now() at time zone 'Asia/Dhaka', 'YYYY-MM-DD_HH24-MI-SS') || '.json';
  begin
    select net.http_post(
      url := url,
      body := jsonb_build_object('token', coalesce(cfg ->> 'token', ''), 'folderId', coalesce(cfg ->> 'folderId', ''),
                                 'filename', fname, 'keep', coalesce(nullif(cfg ->> 'keep', '')::int, 0),
                                 'data', public.scs_backup_snapshot()),
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 120000) into rid;
  exception when others then
    insert into public.sys_backup_log (filename, manual, error) values (fname, p_manual, sqlerrm);
    raise exception 'Backup could not be sent: % (is the pg_net extension enabled? Supabase > Database > Extensions)', sqlerrm;
  end;
  insert into public.sys_backup_log (request_id, filename, manual) values (rid, fname, p_manual);
  delete from public.sys_backup_log where id < (select max(id) - 300 from public.sys_backup_log);
  return jsonb_build_object('request_id', rid, 'filename', fname);
end $$;
revoke execute on function public.scs_backup_run(boolean) from public, anon;

-- কতক্ষণ পরপর অটো ব্যাকআপ: off | 1m | 5m | 15m | 30m | 1h | 6h | 12h | 1d | 1w
create or replace function public.scs_backup_schedule(p_interval text) returns text
language plpgsql security definer set search_path = public as $$
declare expr text;
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  expr := case p_interval
    when '1m' then '* * * * *'      when '5m' then '*/5 * * * *'   when '15m' then '*/15 * * * *'
    when '30m' then '*/30 * * * *'  when '1h' then '0 * * * *'     when '6h' then '0 */6 * * *'
    when '12h' then '0 */12 * * *'  when '1d' then '0 21 * * *'    -- প্রতিদিন রাত ৩টা (ঢাকা)
    when '1w' then '0 21 * * 4'     -- প্রতি শুক্রবার রাত ৩টা (ঢাকা)
    else null end;
  begin perform cron.unschedule('scs-backup'); exception when others then null; end;
  if expr is not null then
    begin
      perform cron.schedule('scs-backup', expr, 'select public.scs_backup_run(false)');
    exception when others then
      raise exception 'Auto backup could not be scheduled: % (enable pg_cron: Supabase > Database > Extensions)', sqlerrm;
    end;
  end if;
  return coalesce(expr, 'off');
end $$;

-- শেষ কয়েকটা ব্যাকআপের অবস্থা (Google Drive কী উত্তর দিল)
create or replace function public.scs_backup_status() returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare res jsonb; job jsonb := null;
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  begin
    select jsonb_build_object('schedule', schedule, 'active', active) into job from cron.job where jobname = 'scs-backup';
  exception when others then job := jsonb_build_object('error', sqlerrm); end;
  begin
    select coalesce(jsonb_agg(x order by x.id desc), '[]'::jsonb) into res from (
      select l.id, l.at, l.filename, l.manual, l.error, r.status_code, left(r.content, 300) as response, r.error_msg, r.timed_out
      from public.sys_backup_log l left join net._http_response r on r.id = l.request_id
      order by l.id desc limit 15) x;
  exception when others then
    select coalesce(jsonb_agg(x order by x.id desc), '[]'::jsonb) into res from (
      select id, at, filename, manual, error from public.sys_backup_log order by id desc limit 15) x;
  end;
  return jsonb_build_object('job', job, 'runs', res);
end $$;

-- ব্যাকআপ ফাইল থেকে রিস্টোর: যা নেই শুধু সেগুলো যোগ হয় (আগের ডাটা মুছে না)
create or replace function public.scs_backup_restore(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text; rws jsonb; n int; res jsonb := '{}'::jsonb;
  first_tables text[] := array['audit_log','apps','profiles','app_access','app_pins'];
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  if coalesce(p ->> 'format', '') <> 'scs-management-backup' then raise exception 'This is not an SCS Management backup file'; end if;
  perform set_config('scs.restoring', '1', true);
  for t in
    select x from (
      select u.x, u.o from unnest(first_tables) with ordinality as u(x, o)
      union all
      select k, 100 from jsonb_object_keys(p -> 'tables') k where k <> all (first_tables)
    ) s order by s.o, s.x
  loop
    rws := p -> 'tables' -> t;
    continue when rws is null or jsonb_typeof(rws) <> 'array' or jsonb_array_length(rws) = 0;
    if t = any (public.scs_backup_excluded()) then continue; end if;
    if not exists (select 1 from pg_tables where schemaname = 'public' and tablename = t) then
      res := res || jsonb_build_object(t, 'skipped: table not in this database'); continue;
    end if;
    begin
      if t = 'profiles' then   -- লগইন অ্যাকাউন্ট (auth.users) না থাকলে প্রোফাইল আনা যায় না
        select coalesce(jsonb_agg(r), '[]'::jsonb) into rws from jsonb_array_elements(rws) r
         where exists (select 1 from auth.users u where u.id = (r ->> 'id')::uuid);
      elsif t in ('app_access', 'profile_documents') then
        select coalesce(jsonb_agg(r), '[]'::jsonb) into rws from jsonb_array_elements(rws) r
         where exists (select 1 from public.profiles pr where pr.id = (r ->> 'user_id')::uuid);
      end if;
      execute format('insert into public.%I overriding system value select * from jsonb_populate_recordset(null::public.%I, $1) on conflict do nothing', t, t) using rws;
      get diagnostics n = row_count;
      res := res || jsonb_build_object(t, n);
      if t = 'audit_log' then
        perform setval(pg_get_serial_sequence('public.audit_log', 'id'), greatest((select max(id) from public.audit_log), 1));
      end if;
    exception when others then
      res := res || jsonb_build_object(t, 'error: ' || sqlerrm);
    end;
  end loop;
  perform set_config('scs.restoring', '0', true);
  return res;
end $$;

-- ডাটাবেস কোন ভার্সনে আছে (Admin Console মিলিয়ে দেখে)
create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 14; $$;

-- =====================================================================
--  11. v4: SCS Leave Application, নোটিফিকেশন নিয়ম (কাস্টমাইজ করা যায়),
--      হাজিরার রিমাইন্ডার, Activity Log-এ পিন/পাসওয়ার্ড লুকানো ও কে কী দেখবে
-- =====================================================================

-- ---------- অ্যাপ তালিকায় Leave Application ----------
insert into public.apps (key, name, name_bn, description, path, icon, color, sort_order) values
  ('leave', 'SCS Leave Application', 'এসসিএস লিভ অ্যাপ্লিকেশন', 'Leave applications, approvals, leave record & balance', '/apps/leave/', '🌴', '#0891b2', 4)
on conflict (key) do nothing;
insert into public.app_pins (app_key) select key from public.apps on conflict (app_key) do nothing;

-- ---------- Activity Log: গোপন তথ্য (পিন, পাসওয়ার্ড, টোকেন, API key) কখনো লগে দেখাবে না ----------
create or replace function public.scs_secret_key(k text) returns boolean
language sql immutable as $$
  select k ~ '(^|_)(pin|pins|password|passwd|secret|token|api_?key|apikey|pin_hash|pin_len)(_|$)'
      or k ~ '[a-z](Pin|PIN|Password|Secret|Token|ApiKey|Apikey|PinHash|PinLen)([A-Z_]|$)'
      or k ~ '^(pin|password|secret|token|apiKey|adminPin|editPin|loginPin)$';
$$;

create or replace function public.scs_mask_secrets(j jsonb) returns jsonb
language plpgsql immutable as $$
declare k text; v jsonb; o jsonb;
begin
  if j is null then return null; end if;
  if jsonb_typeof(j) = 'object' then
    o := '{}'::jsonb;
    for k, v in select * from jsonb_each(j) loop
      if public.scs_secret_key(k) and v is not null and v <> 'null'::jsonb and v <> '""'::jsonb then
        o := o || jsonb_build_object(k, '•••• (hidden)');
      else
        o := o || jsonb_build_object(k, public.scs_mask_secrets(v));
      end if;
    end loop;
    return o;
  elsif jsonb_typeof(j) = 'array' then
    return coalesce((select jsonb_agg(public.scs_mask_secrets(x)) from jsonb_array_elements(j) x), '[]'::jsonb);
  elsif jsonb_typeof(j) = 'string' and left(j #>> '{}', 5) = 'data:' then
    return to_jsonb('[image]'::text);          -- ছবি/সিগনেচারের বড় ডাটা লগে রাখা হয় না
  end if;
  return j;
end $$;

create or replace function public.audit_trigger() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_old jsonb; v_new jsonb; v_changed text[]; v_ref text;
  v_uid uuid := auth.uid(); v_email text; v_name text;
begin
  if current_setting('scs.restoring', true) = '1' then return coalesce(new, old); end if;
  if tg_op in ('UPDATE','DELETE') then v_old := to_jsonb(old); end if;
  if tg_op in ('INSERT','UPDATE') then v_new := to_jsonb(new); end if;
  -- v31: ব্যাকআপের চলতি অবস্থা (বড় ডাটা) লগে লেখা হয় না
  if tg_table_name = 'sys_settings' then
    v_ref := coalesce(v_new ->> 'key', v_old ->> 'key');
    if v_ref like 'bkjob:%' or (v_ref like 'bk:%' and v_uid is null) then return coalesce(new, old); end if;
  end if;
  if tg_op = 'UPDATE' then
    select array_agg(k order by k) into v_changed from (
      select n.key as k from jsonb_each(v_new) n
       where n.key not in ('updated_at','updated_by') and (v_old -> n.key) is distinct from n.value
      union
      select o.key from jsonb_each(v_old) o where not (v_new ? o.key)
    ) s;
    if v_changed is null then return new; end if;
  end if;
  v_ref := coalesce(v_new ->> tg_argv[2], v_old ->> tg_argv[2]);
  -- আগে-পরে দুই জায়গাতেই পিন/পাসওয়ার্ড/টোকেন লুকানো (কী বদলেছে সেটা শুধু নামে দেখাবে)
  v_old := public.scs_mask_secrets(v_old);
  v_new := public.scs_mask_secrets(v_new);
  if v_uid is not null then
    select email, coalesce(nullif(full_name, ''), email) into v_email, v_name from public.profiles where id = v_uid;
  else
    v_name := 'System';
  end if;
  insert into public.audit_log (app_key, table_name, entity, record_ref, action,
                                old_data, new_data, changed_fields, actor_id, actor_email, actor_name)
  values (tg_argv[0], tg_table_name, tg_argv[1], v_ref,
          case tg_op when 'INSERT' then 'Add' when 'UPDATE' then 'Edit' else 'Delete' end,
          v_old, v_new, v_changed, v_uid, v_email, v_name);
  return coalesce(new, old);
end $$;

-- আগের লগে যদি কোনো পিন/পাসওয়ার্ড থেকে থাকে সেটাও লুকানো (একবার, বারবার Run করলেও সমস্যা নেই)
--  v29.1: লগ বড় হয়ে গেলে এই লাইনটা প্রতিবার Run এ পুরো লগ ঘেঁটে আবার লিখত (অনেকক্ষণ ঘুরত, সাইটও আটকে যেত)।
--  এখন শুধু ছোট লগে, আর একবারই চলে।
do $$
begin
  if not exists (select 1 from public.sys_settings where key = 'audit_masked') then
    if (select count(*) from (select 1 from public.audit_log limit 5001) t) <= 5000 then
      update public.audit_log set old_data = public.scs_mask_secrets(old_data), new_data = public.scs_mask_secrets(new_data)
       where coalesce(old_data::text, '') || coalesce(new_data::text, '') ~* '(pin|password|passwd|secret|token|api_?key|"data:)';
    end if;
    insert into public.sys_settings (key, value) values ('audit_masked', 'true'::jsonb) on conflict (key) do nothing;
  end if;
end $$;

-- ---------- Activity Log কে কী দেখবে (Admin Console > Notifications & Log থেকে বদলানো যায়) ----------
-- Super Admin ও অ্যাপের Admin সব দেখে; সাধারণ ইউজার লুকানো তালিকার বাইরেরগুলো দেখে
insert into public.sys_settings (key, value) values ('activity_visibility', jsonb_build_object('hidden', jsonb_build_array(
  'chemical-order:chem_settings', 'attendance:att_settings', 'monthly-report:mr_settings', 'leave:leave_settings', 'leave:leave_signatures')))
on conflict (key) do nothing;

create or replace function public.scs_audit_visible(p_app text, p_table text) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when p_app = 'core' then public.is_super_admin()
    when public.has_app(p_app, 'admin') then true
    when not public.has_app(p_app) then false
    else not coalesce((select (value -> 'hidden') ? (p_app || ':' || p_table) from public.sys_settings where key = 'activity_visibility'),
                      p_table ~ '_(settings|signatures)$')
  end;
$$;
drop policy if exists scs_audit_read on public.audit_log;
create policy scs_audit_read on public.audit_log for select to authenticated using (public.scs_audit_visible(app_key, table_name));
-- লগ মার্ক করে ডিলিট: Super Admin সব, অ্যাপের Admin শুধু নিজের অ্যাপের
drop policy if exists scs_audit_delete on public.audit_log;
create policy scs_audit_delete on public.audit_log for delete to authenticated
  using (public.is_super_admin() or (app_key <> 'core' and public.has_app(app_key, 'admin')));

-- ---------- SCS LEAVE APPLICATION ----------
create table if not exists public.leave_employees (
  id          text primary key,
  emp_id      text not null unique,
  user_id     uuid unique references public.profiles(id) on delete set null,
  name        text not null default '',
  designation text not null default '',
  mobile      text not null default '',
  photo_url   text not null default '',
  sl_no       int  not null default 0,
  quota       numeric not null default 12,
  leave_types text not null default '',
  approvers   text not null default '',
  active      boolean not null default true,
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);
create table if not exists public.leave_applications (
  id            text primary key,                 -- LA ID, যেমন SCS202611-01
  emp_id        text not null,
  user_id       uuid references public.profiles(id) on delete set null,
  employee_name text not null default '',
  designation   text not null default '',
  mobile        text not null default '',
  from_date     text not null,
  to_date       text not null,
  total_days    numeric not null default 0,
  leave_type    text not null default '',
  quota         numeric not null default 12,
  description   text not null default '',
  status        text not null default 'Pending' check (status in ('Pending','Approved','Rejected')),
  approved_by   text not null default '',
  reject_reason text not null default '',
  decided_at    timestamptz,
  decided_by    uuid,
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);
create index if not exists leave_applications_emp  on public.leave_applications (emp_id);
create index if not exists leave_applications_date on public.leave_applications (from_date, to_date);
create table if not exists public.leave_settings (
  key text primary key, value jsonb,
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);
create table if not exists public.leave_signatures (
  key text primary key,                           -- emp:<ID>, apr:<নাম>, seal:company
  s   text not null default '',
  i   text not null default '',
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);
insert into public.leave_settings (key, value) values ('global', jsonb_build_object(
  'leaveTypes', 'Casual Leave, Physical Leave, Family Problem Leave, Weeding Leave, Other',
  'approvers', 'Mr. Ujjal Majumder, Shamiran Halder')) on conflict (key) do nothing;

select public.scs_attach_triggers('leave_employees',    'leave', 'Employee',          'emp_id');
select public.scs_attach_triggers('leave_applications', 'leave', 'Leave Application', 'id');
select public.scs_attach_triggers('leave_settings',     'leave', 'Settings',          'key');
select public.scs_attach_triggers('leave_signatures',   'leave', 'Signature',         'key');

alter table public.leave_employees    enable row level security;
alter table public.leave_applications enable row level security;
alter table public.leave_settings     enable row level security;
alter table public.leave_signatures   enable row level security;
drop policy if exists scs_le_read on public.leave_employees;
drop policy if exists scs_le_write on public.leave_employees;
drop policy if exists scs_la_read on public.leave_applications;
drop policy if exists scs_la_write on public.leave_applications;
drop policy if exists scs_ls_read on public.leave_settings;
drop policy if exists scs_ls_write on public.leave_settings;
drop policy if exists scs_lg_read on public.leave_signatures;
drop policy if exists scs_lg_write on public.leave_signatures;
create policy scs_le_read  on public.leave_employees    for select to authenticated using (public.has_app('leave'));
create policy scs_le_write on public.leave_employees    for all    to authenticated using (public.has_app('leave','admin')) with check (public.has_app('leave','admin'));
create policy scs_la_read  on public.leave_applications for select to authenticated using (public.has_app('leave'));
-- নতুন আবেদন leave_submit() দিয়ে (নিজের জন্য); এডিট/অ্যাপ্রুভ/ডিলিট শুধু Admin
create policy scs_la_write on public.leave_applications for all    to authenticated using (public.has_app('leave','admin')) with check (public.has_app('leave','admin'));
create policy scs_ls_read  on public.leave_settings     for select to authenticated using (public.has_app('leave'));
create policy scs_ls_write on public.leave_settings     for all    to authenticated using (public.has_app('leave','admin')) with check (public.has_app('leave','admin'));
create policy scs_lg_read  on public.leave_signatures   for select to authenticated using (public.has_app('leave'));
create policy scs_lg_write on public.leave_signatures   for all    to authenticated using (public.has_app('leave','admin')) with check (public.has_app('leave','admin'));

-- নতুন আবেদন: ইউজার শুধু নিজের জন্য, Admin যে কারো জন্য। LA ID সার্ভারেই তৈরি হয় (একই নম্বর দুবার হয় না)
create or replace function public.leave_submit(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare e public.leave_employees; v_prefix text; v_n int; v_id text;
begin
  if not public.has_app('leave') then raise exception 'Leave Application access required'; end if;
  select * into e from public.leave_employees where emp_id = p ->> 'employeeId' and active;
  if not found then raise exception 'Employee not found'; end if;
  if not public.has_app('leave', 'admin') and e.user_id is distinct from auth.uid() then
    raise exception 'You can apply only for yourself / শুধু নিজের জন্য আবেদন করা যায়';
  end if;
  if coalesce(p ->> 'fromDate', '') = '' or coalesce(p ->> 'toDate', '') = '' or coalesce(nullif(p ->> 'totalDays', '')::numeric, 0) <= 0 then
    raise exception 'Fill all fields correctly';
  end if;
  perform pg_advisory_xact_lock(hashtext('scs_leave_id'));
  v_prefix := 'SCS' || to_char(now() at time zone 'Asia/Dhaka', 'YYYYMM') || '-';
  select coalesce(max(substring(id from length(v_prefix) + 1)::int), 0) + 1 into v_n
    from public.leave_applications where id like v_prefix || '%' and substring(id from length(v_prefix) + 1) ~ '^\d+$';
  v_id := v_prefix || lpad(v_n::text, 2, '0');
  insert into public.leave_applications (id, emp_id, user_id, employee_name, designation, mobile, from_date, to_date,
                                         total_days, leave_type, quota, description)
  values (v_id, e.emp_id, e.user_id, e.name, e.designation, e.mobile, p ->> 'fromDate', p ->> 'toDate',
          (p ->> 'totalDays')::numeric, coalesce(p ->> 'leaveType', ''), e.quota, coalesce(p ->> 'description', ''));
  return v_id;
end $$;

-- অ্যাপ্রুভার নাম বদলালে সব জায়গায় (গ্লোবাল তালিকা, কর্মী, আবেদন, সিগনেচার) একসাথে
create or replace function public.leave_csv_swap(v text, p_old text, p_new text) returns text
language sql immutable as $$
  select coalesce(string_agg(case when trim(x) = p_old then p_new else trim(x) end, ', ' order by o), '')
  from unnest(string_to_array(coalesce(v, ''), ',')) with ordinality as t(x, o) where trim(x) <> '';
$$;
create or replace function public.leave_rename_approver(p_old text, p_new text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_app('leave', 'admin') then raise exception 'Leave admin access required'; end if;
  p_old := trim(coalesce(p_old, '')); p_new := trim(coalesce(p_new, ''));
  if p_old = '' or p_new = '' then raise exception 'Name is required'; end if;
  update public.leave_settings set value = jsonb_set(coalesce(value, '{}'::jsonb), '{approvers}', to_jsonb(public.leave_csv_swap(value ->> 'approvers', p_old, p_new)))
   where key = 'global';
  update public.leave_employees set approvers = public.leave_csv_swap(approvers, p_old, p_new) where approvers like '%' || p_old || '%';
  update public.leave_applications set approved_by = public.leave_csv_swap(approved_by, p_old, p_new) where approved_by like '%' || p_old || '%';
  update public.leave_signatures set key = 'apr:' || p_new
   where key = 'apr:' || p_old and not exists (select 1 from public.leave_signatures where key = 'apr:' || p_new);
end $$;

-- SCS অ্যাকাউন্ট (অনুমোদিত এমপ্লয়ি) -> Leave অ্যাপের কর্মী (নাম, মোবাইল, ছবি, ID প্রোফাইল থেকে)
create or replace function public.sync_leave_employee_from_profile() returns trigger
language plpgsql security definer set search_path = public as $$
declare e record; o record; v_name text;
begin
  if current_setting('scs.restoring', true) = '1' then return null; end if;
  v_name := coalesce(nullif(trim(new.full_name), ''), new.email);
  select * into e from public.leave_employees where user_id = new.id;
  if not (new.status = 'active' and new.is_employee and new.employee_id is not null) then
    if found and e.active then update public.leave_employees set active = false where id = e.id; end if;
    return null;
  end if;
  if not found then
    -- পুরনো শিট থেকে আনা একই Employee ID থাকলে তার সাথেই জোড়া (ছুটির ইতিহাস থাকে)
    select * into e from public.leave_employees where emp_id = new.employee_id and user_id is null limit 1;
    if found then
      update public.leave_employees set user_id = new.id where id = e.id;
    else
      insert into public.leave_employees (id, emp_id, user_id, name, designation, mobile, photo_url, sl_no, active)
      values ('u-' || replace(new.id::text, '-', ''), new.employee_id, new.id, v_name, new.designation, new.phone, new.photo_url,
              coalesce((select max(sl_no) from public.leave_employees), 0) + 1, true);
      return null;
    end if;
  end if;
  if e.emp_id is distinct from new.employee_id then
    select * into o from public.leave_employees where emp_id = new.employee_id and id <> e.id;
    if found and o.user_id is null then
      -- পুরনো শিট থেকে আনা একই ID-র কর্মী আছে: দুটো এক করা (পুরনো ছুটির ইতিহাস থাকে)
      update public.leave_applications set emp_id = new.employee_id where emp_id = e.emp_id;
      delete from public.leave_employees where id = e.id;
      update public.leave_employees set user_id = new.id where id = o.id;
      e := o;
    elsif found then
      raise warning 'Employee ID % is already linked to another account', new.employee_id;
      return null;
    else
      update public.leave_applications set emp_id = new.employee_id where emp_id = e.emp_id;
      update public.leave_signatures set key = 'emp:' || new.employee_id
       where key = 'emp:' || e.emp_id and not exists (select 1 from public.leave_signatures where key = 'emp:' || new.employee_id);
    end if;
  end if;
  update public.leave_employees set
    emp_id = new.employee_id, name = v_name, mobile = new.phone,
    photo_url   = case when new.photo_url   <> '' then new.photo_url   else photo_url   end,
    designation = case when new.designation <> '' then new.designation else designation end,
    active = true, user_id = new.id
  where id = e.id;
  return null;
exception when others then
  raise warning 'SCS leave employee sync skipped for %: %', new.email, sqlerrm;
  return null;
end $$;
drop trigger if exists zz_sync_leave_employee on public.profiles;
create trigger zz_sync_leave_employee after insert or update on public.profiles
  for each row execute function public.sync_leave_employee_from_profile();

-- ---------- নোটিফিকেশন নিয়ম: কোন ঘটনায় কে নোটিফিকেশন পাবে (Admin Console থেকে চালু/বন্ধ ও প্রাপক বদলানো যায়) ----------
--  audience: app_users = অ্যাপের সব ইউজার, app_admins = অ্যাপের Admin, super_admins = শুধু Super Admin,
--            person = শুধু সংশ্লিষ্ট ব্যক্তি, person_admins = সংশ্লিষ্ট ব্যক্তি + অ্যাপের Admin
create table if not exists public.notif_rules (
  event_key  text primary key,
  app_key    text not null,
  label      text not null,
  label_bn   text,
  enabled    boolean not null default true,
  audience   text not null default 'app_users' check (audience in ('app_users','app_admins','super_admins','person','person_admins')),
  options    jsonb not null default '{}'::jsonb,
  sort_order int not null default 0,
  updated_at timestamptz default now(), updated_by uuid
);
insert into public.notif_rules (event_key, app_key, label, label_bn, audience, options, sort_order) values
  ('core.new_account',               'core',           'New account opened (waiting for approval)', 'নতুন অ্যাকাউন্ট খোলা হয়েছে (অনুমোদনের অপেক্ষায়)', 'super_admins', '{}', 1),
  ('core.account_approved',          'core',           'Your account was approved',                 'আপনার অ্যাকাউন্ট অনুমোদিত হয়েছে',               'person',       '{}', 2),
  ('chemical-order.new_order',       'chemical-order', 'New chemical order',                        'নতুন কেমিক্যাল অর্ডার',                          'app_users',    '{}', 10),
  ('leave.new_application',          'leave',          'New leave application',                     'নতুন ছুটির আবেদন',                               'app_admins',   '{}', 20),
  ('leave.decision',                 'leave',          'Leave approved / rejected (to applicant)',  'ছুটি অ্যাপ্রুভ / রিজেক্ট (আবেদনকারীকে)',           'person',       '{}', 21),
  ('attendance.clock_in_reminder',   'attendance',     'Reminder: Clock IN at office start time',   'রিমাইন্ডার: অফিস শুরুর সময় ক্লক ইন',             'person',       '{"offset": 0}', 30),
  ('attendance.clock_out_reminder',  'attendance',     'Reminder: Clock OUT at office end time',    'রিমাইন্ডার: অফিস শেষের সময় ক্লক আউট',             'person',       '{"offset": 0}', 31)
on conflict (event_key) do update set app_key = excluded.app_key, label = excluded.label, label_bn = excluded.label_bn, sort_order = excluded.sort_order;
alter table public.notif_rules enable row level security;
drop policy if exists scs_nr_read on public.notif_rules;
drop policy if exists scs_nr_write on public.notif_rules;
create policy scs_nr_read  on public.notif_rules for select to authenticated using (true);
create policy scs_nr_write on public.notif_rules for all    to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
select public.scs_attach_triggers('notif_rules', 'core', 'Notification Rule', 'event_key', false);

-- সার্ভার থেকেই পুশ পাঠানো (Netlify push function কে ডাকা) — সাইটের ঠিকানা Admin Console নিজে সেভ করে
insert into public.sys_secrets (key, value)
values ('cron_key', replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
on conflict (key) do nothing;

create or replace function public.scs_push_kick() returns void
language plpgsql security definer set search_path = public, extensions as $$
declare u text; k text;
begin
  select value ->> 'url' into u from public.sys_settings where key = 'site';
  if coalesce(u, '') = '' then return; end if;
  select value into k from public.sys_secrets where key = 'cron_key';
  perform net.http_post(url := rtrim(u, '/') || '/.netlify/functions/push',
                        body := jsonb_build_object('dispatch', true, 'cronKey', coalesce(k, '')),
                        headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 20000);
exception when others then
  null;   -- pg_net না থাকলে বা ঠিকানা না থাকলে: অ্যাপ খুললেই পুশ যাবে
end $$;
revoke execute on function public.scs_push_kick() from public, anon, authenticated;

create or replace function public.scs_notify_event(p_event text, p_title text, p_body text, p_url text,
                                                   p_target uuid default null, p_exclude uuid default null)
returns int language plpgsql security definer set search_path = public as $$
declare r public.notif_rules; v_app text; v_aud text; n int := 0;
begin
  select * into r from public.notif_rules where event_key = p_event;
  if found and not r.enabled then return 0; end if;
  v_app := coalesce(r.app_key, split_part(p_event, '.', 1));
  v_aud := coalesce(r.audience, 'app_users');
  insert into public.notifications (user_id, app_key, title, body, url)
  select p.id, v_app, p_title, coalesce(p_body, ''), coalesce(p_url, '/')
  from public.profiles p
  where p.status = 'active' and p.id is distinct from p_exclude and (
    case v_aud
      when 'person'       then p.id = p_target
      when 'super_admins' then p.is_super_admin
      when 'app_admins'   then p.is_super_admin or exists (select 1 from public.app_access a where a.user_id = p.id and a.app_key = v_app and a.role = 'admin')
      when 'person_admins' then p.id = p_target or p.is_super_admin
                               or exists (select 1 from public.app_access a where a.user_id = p.id and a.app_key = v_app and a.role = 'admin')
      else p.is_super_admin or exists (select 1 from public.app_access a where a.user_id = p.id and a.app_key = v_app)
    end);
  get diagnostics n = row_count;
  if n > 0 then perform public.scs_push_kick(); end if;
  return n;
end $$;
revoke execute on function public.scs_notify_event(text, text, text, text, uuid, uuid) from public, anon, authenticated;

-- পুরনো scs_notify এখনো কাজ করে (নতুন অ্যাপের জন্য)
create or replace function public.scs_notify(p_app text, p_title text, p_body text, p_url text, p_exclude uuid default null)
returns int language plpgsql security definer set search_path = public as $$
begin
  return public.scs_notify_event(p_app || '.general', p_title, p_body, p_url, null, p_exclude);
end $$;
revoke execute on function public.scs_notify(text, text, text, text, uuid) from public, anon, authenticated;

-- নতুন অ্যাকাউন্ট -> Super Admin; অনুমোদন পেলে -> সেই ব্যক্তি
create or replace function public.notify_new_account() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('scs.restoring', true) = '1' then return null; end if;
  perform public.scs_notify_event('core.new_account', 'New account waiting for approval',
    coalesce(nullif(new.full_name, ''), new.email) || ' · ' || coalesce(nullif(new.phone, ''), new.email), '/admin.html', null, new.id);
  return null;
exception when others then return null;
end $$;
create or replace function public.notify_account_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('scs.restoring', true) = '1' then return null; end if;
  if new.status = 'active' and old.status is distinct from 'active' then
    perform public.scs_notify_event('core.account_approved', 'Your account is approved ✅',
      'You can now open the apps you have access to. / এখন অ্যাক্সেস পাওয়া অ্যাপগুলো খুলতে পারবেন।', '/', new.id, null);
  end if;
  return null;
exception when others then return null;
end $$;
drop trigger if exists zz_notify_account_status on public.profiles;
create trigger zz_notify_account_status after update on public.profiles
  for each row execute function public.notify_account_status();

-- নতুন অর্ডার (নিয়ম: chemical-order.new_order)
create or replace function public.chem_create_order(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare v_no text; v_total numeric; v_by text;
begin
  if not public.has_app('chemical-order') then raise exception 'Chemical Order access required'; end if;
  perform pg_advisory_xact_lock(hashtext('scs_chem_order_no'));
  v_no := public.chem_next_order_no();
  insert into public.chem_orders (order_no, delivery_at, client_name, mobile, address, transport_fee,
                                  scs_transport_cost, order_by, commission_holder_name, items, sms_status, pdf_status)
  values (v_no, coalesce(p->>'delivery_at',''), coalesce(p->>'client_name',''), coalesce(p->>'mobile',''),
          coalesce(p->>'address',''), coalesce((p->>'transport_fee')::numeric, 0),
          coalesce((p->>'scs_transport_cost')::numeric, 0), coalesce(p->>'order_by',''),
          coalesce(p->>'commission_holder_name',''), coalesce(p->'items','[]'::jsonb), 'Pending', 'Not Uploaded');
  select coalesce(sum(coalesce(nullif(i->>'quantity','')::numeric, 0) * coalesce(nullif(i->>'discountUnitPrice','')::numeric, 0)), 0)
    into v_total from jsonb_array_elements(coalesce(p->'items','[]'::jsonb)) i;
  v_total := v_total + coalesce((p->>'transport_fee')::numeric, 0);
  v_by := coalesce(p->>'order_by', '');
  perform public.scs_notify_event('chemical-order.new_order', 'New order ' || v_no,
    coalesce(nullif(p->>'client_name', ''), 'Customer') || ' · Tk ' || to_char(v_total, 'FM999,999,999,990') ||
    case when v_by <> '' then ' · by ' || v_by else '' end,
    '/apps/chemical-order/', null, auth.uid());
  return v_no;
end $$;

-- ছুটির আবেদন -> Admin দের; অ্যাপ্রুভ/রিজেক্ট -> আবেদনকারীকে
create or replace function public.leave_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_target uuid; v_days text;
begin
  if current_setting('scs.restoring', true) = '1' then return null; end if;
  v_target := coalesce(new.user_id, (select user_id from public.leave_employees where emp_id = new.emp_id));
  v_days := trim(to_char(new.total_days, 'FM999990.##'));
  if tg_op = 'INSERT' then
    perform public.scs_notify_event('leave.new_application', 'New leave application · ' || new.employee_name,
      v_days || ' day(s) · ' || new.leave_type || ' · ' || new.from_date || ' → ' || new.to_date || ' · ' || new.id,
      '/apps/leave/', v_target, auth.uid());
  elsif new.status is distinct from old.status and new.status in ('Approved', 'Rejected') then
    perform public.scs_notify_event('leave.decision',
      case when new.status = 'Approved' then 'Your leave is approved ✅' else 'Your leave is rejected ❌' end,
      new.id || ' · ' || new.from_date || ' → ' || new.to_date || ' · ' || v_days || ' day(s)' ||
      case when new.status = 'Approved' and new.approved_by <> '' then ' · by ' || new.approved_by
           when new.status = 'Rejected' and new.reject_reason <> '' then ' · ' || new.reject_reason else '' end,
      '/apps/leave/', v_target, null);
  end if;
  return null;
exception when others then
  raise warning 'leave notify: %', sqlerrm; return null;
end $$;
drop trigger if exists zz_leave_notify on public.leave_applications;
create trigger zz_leave_notify after insert or update on public.leave_applications
  for each row execute function public.leave_notify();

-- ---------- হাজিরার রিমাইন্ডার: অফিস শুরুর সময় Clock IN, শেষের সময় Clock OUT ----------
create table if not exists public.notif_sent (k text primary key, at timestamptz not null default now());
alter table public.notif_sent enable row level security;

create or replace function public.scs_time_min(t text) returns int
language plpgsql immutable as $$
declare m text[]; h int; mi int;
begin
  m := regexp_match(coalesce(t, ''), '(\d{1,2}):(\d{2})');
  if m is null then return null; end if;
  h := m[1]::int; mi := m[2]::int;
  if t ~* 'pm' and h < 12 then h := h + 12; end if;
  if t ~* 'am' and h = 12 then h := 0; end if;
  return h * 60 + mi;
end $$;

create or replace function public.scs_attendance_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare o jsonb; d text; now_min int; wd int; v_in text; v_out text; in_min int; out_min int;
  rin public.notif_rules; rout public.notif_rules; n int := 0; c int; hol text;
begin
  d := to_char(now() at time zone 'Asia/Dhaka', 'YYYY-MM-DD');
  now_min := extract(hour from now() at time zone 'Asia/Dhaka')::int * 60 + extract(minute from now() at time zone 'Asia/Dhaka')::int;
  wd := extract(dow from now() at time zone 'Asia/Dhaka')::int;
  if wd = 5 then return 0; end if;                                    -- শুক্রবার সাপ্তাহিক ছুটি
  select value into o from public.att_settings where key = 'office';
  hol := coalesce((o -> 'holidays')::text, coalesce(o ->> 'holidays', ''));
  if position(d in hol) > 0 then return 0; end if;                    -- সরকারি/অফিস ছুটি
  v_in := coalesce(nullif(o ->> 'officeInTime', ''), '09:00');
  v_out := coalesce(nullif(o ->> 'officeOutTime', ''), '17:00');
  in_min := public.scs_time_min(v_in); out_min := public.scs_time_min(v_out);
  select * into rin from public.notif_rules where event_key = 'attendance.clock_in_reminder';
  select * into rout from public.notif_rules where event_key = 'attendance.clock_out_reminder';

  if in_min is not null and coalesce(rin.enabled, true) then
    in_min := in_min + coalesce(nullif(rin.options ->> 'offset', '')::int, 0);
    if now_min >= in_min and now_min < in_min + 20 and not exists (select 1 from public.notif_sent where k = 'in:' || d) then
      insert into public.notif_sent (k) values ('in:' || d) on conflict do nothing;
      insert into public.notifications (user_id, app_key, title, body, url)
      select e.user_id, 'attendance', 'Time to Clock IN ⏰ / ক্লক ইন করুন',
             'Office starts at ' || v_in || '. Please give your attendance now. / অফিস শুরু ' || v_in || '। এখনই হাজিরা দিন।', '/apps/attendance/'
      from public.att_employees e join public.profiles p on p.id = e.user_id
      where e.active and p.status = 'active'
        and (p.is_super_admin or exists (select 1 from public.app_access a where a.user_id = p.id and a.app_key = 'attendance'))
        and not exists (select 1 from public.att_records r where r.emp_id = e.emp_id and r.date = d and r.type = 'Clock IN')
        and not exists (select 1 from public.leave_applications l where l.emp_id = e.emp_id and l.status = 'Approved' and l.from_date <= d and l.to_date >= d);
      get diagnostics c = row_count; n := n + c;
    end if;
  end if;

  if out_min is not null and coalesce(rout.enabled, true) then
    out_min := out_min + coalesce(nullif(rout.options ->> 'offset', '')::int, 0);
    if now_min >= out_min and now_min < out_min + 20 and not exists (select 1 from public.notif_sent where k = 'out:' || d) then
      insert into public.notif_sent (k) values ('out:' || d) on conflict do nothing;
      insert into public.notifications (user_id, app_key, title, body, url)
      select e.user_id, 'attendance', 'Time to Clock OUT 🏁 / ক্লক আউট করুন',
             'Office ends at ' || v_out || '. Do not forget to Clock OUT. / অফিস শেষ ' || v_out || '। ক্লক আউট দিতে ভুলবেন না।', '/apps/attendance/'
      from public.att_employees e join public.profiles p on p.id = e.user_id
      where e.active and p.status = 'active'
        and (p.is_super_admin or exists (select 1 from public.app_access a where a.user_id = p.id and a.app_key = 'attendance'))
        and exists (select 1 from public.att_records r where r.emp_id = e.emp_id and r.date = d and r.type = 'Clock IN')
        and not exists (select 1 from public.att_records r where r.emp_id = e.emp_id and r.date = d and r.type = 'Clock OUT');
      get diagnostics c = row_count; n := n + c;
    end if;
  end if;

  delete from public.notif_sent where at < now() - interval '10 days';
  if n > 0 then perform public.scs_push_kick(); end if;
  return n;
end $$;
revoke execute on function public.scs_attendance_reminders() from public, anon;

-- প্রতি মিনিটে চেক (কাজ খুব হালকা: সময় না হলে কিছুই করে না)
do $$
begin
  begin perform cron.unschedule('scs-reminders'); exception when others then null; end;
  begin
    perform cron.schedule('scs-reminders', '* * * * *', 'select public.scs_attendance_reminders()');
  exception when others then raise notice 'Reminders not scheduled (enable pg_cron): %', sqlerrm;
  end;
end $$;

-- ---------- Realtime: Leave অ্যাপ লাইভ আপডেট ----------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['leave_applications','leave_employees','leave_settings'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

-- ব্যাকআপে যায় না: গোপন/অস্থায়ী টেবিল
create or replace function public.scs_backup_excluded() returns text[]
language sql immutable as $$
  select array['sys_secrets','chem_secrets','password_reset_codes','sms_codes','push_subscriptions','notifications','sys_backup_log','notif_sent'];
$$;

-- পুরনো Google Sheet (Apps Script) থেকে Leave ডাটা আনা — migrate.html ব্যবহার করে (নোটিফিকেশন যায় না)
create or replace function public.leave_import(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e jsonb; a jsonb; s jsonb; n_e int := 0; n_a int := 0; n_s int := 0;
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  perform set_config('scs.restoring', '1', true);
  if jsonb_typeof(p -> 'config') = 'object' then
    insert into public.leave_settings (key, value) values ('global', p -> 'config')
    on conflict (key) do update set value = excluded.value;
  end if;
  for e in select * from jsonb_array_elements(coalesce(p -> 'employees', '[]'::jsonb)) loop
    continue when coalesce(e ->> 'emp_id', '') = '';
    update public.leave_employees set
      sl_no = coalesce(nullif(e ->> 'sl_no', '')::int, sl_no),
      quota = coalesce(nullif(e ->> 'quota', '')::numeric, quota),
      leave_types = coalesce(e ->> 'leave_types', leave_types),
      approvers = coalesce(e ->> 'approvers', approvers),
      name = case when user_id is null then coalesce(nullif(e ->> 'name', ''), name) else name end,
      designation = case when user_id is null or designation = '' then coalesce(nullif(e ->> 'designation', ''), designation) else designation end,
      mobile = case when user_id is null then coalesce(nullif(e ->> 'mobile', ''), mobile) else mobile end,
      photo_url = case when photo_url = '' then coalesce(e ->> 'photo_url', '') else photo_url end
    where emp_id = e ->> 'emp_id';
    if not found then
      insert into public.leave_employees (id, emp_id, name, designation, mobile, photo_url, sl_no, quota, leave_types, approvers, active, created_at, updated_at)
      values ('lv-' || md5(e ->> 'emp_id'), e ->> 'emp_id', coalesce(e ->> 'name', ''), coalesce(e ->> 'designation', ''), coalesce(e ->> 'mobile', ''),
              coalesce(e ->> 'photo_url', ''), coalesce(nullif(e ->> 'sl_no', '')::int, 0), coalesce(nullif(e ->> 'quota', '')::numeric, 12),
              coalesce(e ->> 'leave_types', ''), coalesce(e ->> 'approvers', ''), true, now(), now())
      on conflict (id) do nothing;
    end if;
    n_e := n_e + 1;
  end loop;
  for a in select * from jsonb_array_elements(coalesce(p -> 'applications', '[]'::jsonb)) loop
    continue when coalesce(a ->> 'id', '') = '' or coalesce(a ->> 'emp_id', '') = '';
    insert into public.leave_applications (id, emp_id, user_id, employee_name, designation, mobile, from_date, to_date, total_days,
                                           leave_type, quota, description, status, approved_by, created_at, updated_at)
    values (a ->> 'id', a ->> 'emp_id', (select user_id from public.leave_employees where emp_id = a ->> 'emp_id'),
            coalesce(a ->> 'employee_name', ''), coalesce(a ->> 'designation', ''), coalesce(a ->> 'mobile', ''),
            coalesce(a ->> 'from_date', ''), coalesce(a ->> 'to_date', ''), coalesce(nullif(a ->> 'total_days', '')::numeric, 0),
            coalesce(a ->> 'leave_type', ''), coalesce(nullif(a ->> 'quota', '')::numeric, 12), coalesce(a ->> 'description', ''),
            case when a ->> 'status' in ('Pending','Approved','Rejected') then a ->> 'status' else 'Pending' end,
            coalesce(a ->> 'approved_by', ''), coalesce(nullif(a ->> 'created_at', '')::timestamptz, now()), now())
    on conflict (id) do update set emp_id = excluded.emp_id, user_id = coalesce(excluded.user_id, public.leave_applications.user_id),
      employee_name = excluded.employee_name, designation = excluded.designation, mobile = excluded.mobile,
      from_date = excluded.from_date, to_date = excluded.to_date, total_days = excluded.total_days, leave_type = excluded.leave_type,
      quota = excluded.quota, description = excluded.description, status = excluded.status, approved_by = excluded.approved_by,
      created_at = excluded.created_at;
    n_a := n_a + 1;
  end loop;
  for s in select * from jsonb_array_elements(coalesce(p -> 'signatures', '[]'::jsonb)) loop
    continue when coalesce(s ->> 'key', '') = '';
    insert into public.leave_signatures (key, s, i, created_at, updated_at) values (s ->> 'key', coalesce(s ->> 's', ''), coalesce(s ->> 'i', ''), now(), now())
    on conflict (key) do update set s = excluded.s, i = excluded.i;
    n_s := n_s + 1;
  end loop;
  perform set_config('scs.restoring', '0', true);
  return jsonb_build_object('employees', n_e, 'applications', n_a, 'signatures', n_s);
end $$;
revoke execute on function public.leave_import(jsonb) from public, anon;

-- =====================================================================
--  12. v5: যেকোনো হোস্টে চলা (Netlify / GitHub Pages) + সব অ্যাপ রিয়েল-টাইম
-- =====================================================================

-- সব অ্যাপের টেবিল Realtime এ — কেউ কিছু বদলালে সবার স্ক্রিনে সাথে সাথে আসে
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['chem_orders','chem_products','chem_sellers','chem_settings',
                             'att_records','att_employees','att_settings','att_monthly_summary',
                             'mr_month_data','mr_settings','profiles','app_access',
                             'leave_applications','leave_employees','leave_settings'] loop
      if exists (select 1 from pg_tables where schemaname = 'public' and tablename = t)
         and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

-- পুশ নোটিফিকেশন পাঠানো: Supabase Edge Function "scs-api" (না থাকলে Netlify function)
-- ঠিকানা দুটো Super Admin সাইট খুললেই নিজে থেকে সেভ হয় (sys_settings: api, site)
create or replace function public.scs_push_kick() returns void
language plpgsql security definer set search_path = public, extensions as $$
declare api jsonb; u text; k text; h jsonb;
begin
  select value into k from public.sys_secrets where key = 'cron_key';
  select value into api from public.sys_settings where key = 'api';
  if coalesce(api ->> 'url', '') <> '' then
    h := jsonb_build_object('Content-Type', 'application/json', 'apikey', coalesce(api ->> 'anon', ''));
    if coalesce(api ->> 'anon', '') like 'eyJ%' then h := h || jsonb_build_object('Authorization', 'Bearer ' || (api ->> 'anon')); end if;
    perform net.http_post(url := (api ->> 'url') || '?fn=push', body := jsonb_build_object('dispatch', true, 'cronKey', coalesce(k, '')),
                          headers := h, timeout_milliseconds := 20000);
    return;
  end if;
  select value ->> 'url' into u from public.sys_settings where key = 'site';
  if coalesce(u, '') = '' then return; end if;
  perform net.http_post(url := rtrim(u, '/') || '/.netlify/functions/push',
                        body := jsonb_build_object('dispatch', true, 'cronKey', coalesce(k, '')),
                        headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 20000);
exception when others then
  null;
end $$;
revoke execute on function public.scs_push_kick() from public, anon, authenticated;

-- =====================================================================
--  13. v6: Apps Script কম্প্যাটিবিলিটি ইঞ্জিন
--  প্রতিটা অ্যাপের আসল Code.gs ব্রাউজারে চলে; Google Sheet / Properties / Drive এর জায়গায় এই টেবিলগুলো।
--  app_key = অ্যাপ (যেমন 'chemical-order'), প্রতিটা অ্যাপের ডাটা শুধু সেই অ্যাপের ইউজাররা দেখে।
-- =====================================================================

-- অ্যাপের "Google Sheet" এর প্রতিটা ট্যাব (data = 2D অ্যারে, তারিখ {"$d": "..."} আকারে)
create table if not exists public.gas_sheets (
  app_key    text not null,
  name       text not null,
  idx        int  not null default 0,
  data       jsonb not null default '[]'::jsonb,
  meta       jsonb not null default '{}'::jsonb,
  version    bigint not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (app_key, name)
);
-- PropertiesService (scope: script = সবার, user:<id> = একজনের)
create table if not exists public.gas_props (
  app_key    text not null,
  scope      text not null default 'script',
  key        text not null,
  value      text,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (app_key, scope, key)
);
-- DriveApp: ফাইল ও ফোল্ডার (ফাইলের আসল ডাটা Storage bucket "scs-files" এ gas/<app>/<id>)
create table if not exists public.gas_files (
  id          text primary key,
  app_key     text not null,
  name        text not null default '',
  mime        text not null default 'application/octet-stream',
  is_folder   boolean not null default false,
  parent_id   text,
  path        text,
  size        bigint not null default 0,
  description text not null default '',
  trashed     boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid
);
create index if not exists gas_files_parent on public.gas_files (app_key, parent_id, name);
-- কোন অ্যাপের কোন শিট কখন বদলেছে (রিয়েল-টাইম সংকেত — ছোট, তাই দ্রুত)
create table if not exists public.gas_versions (
  app_key    text not null,
  name       text not null,
  version    bigint not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (app_key, name)
);
-- LockService.getScriptLock() — একই অ্যাপে একসাথে দুজনের লেখা এক এক করে হয়
create table if not exists public.gas_locks (
  app_key  text primary key,
  holder   text,
  until_at timestamptz not null default now()
);
-- অন্য অ্যাপের শিট খোলা (SpreadsheetApp.openById): পুরনো Google Sheet ID -> কোন অ্যাপ
create table if not exists public.gas_aliases (
  sheet_id text primary key,
  app_key  text not null,
  note     text not null default ''
);

-- অ্যাপ-থেকে-অ্যাপ লিংক: from_app এর ইউজাররা to_app এর শিট পড়তে পারে (can_write = লিখতেও)
-- যেমন Report পড়ে Chemical Order এর অর্ডার, Attendance লেখে Report এ হাজিরার মাসিক সামারি
create table if not exists public.gas_links (
  from_app  text not null,
  to_app    text not null,
  can_write boolean not null default false,
  note      text not null default '',
  primary key (from_app, to_app)
);
insert into public.gas_links (from_app, to_app, can_write, note) values
  ('monthly-report', 'chemical-order', false, 'Report reads the SCS Order sheet'),
  ('monthly-report', 'attendance',     false, 'Report reads attendance data'),
  ('attendance',     'monthly-report', true,  'Attendance writes the monthly summary (Employee Attendance tab)')
on conflict (from_app, to_app) do nothing;
alter table public.gas_links enable row level security;
drop policy if exists scs_gl_read on public.gas_links;
drop policy if exists scs_gl_write on public.gas_links;
create policy scs_gl_read  on public.gas_links for select to authenticated using (true);
create policy scs_gl_write on public.gas_links for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

/** ইঞ্জিনের অ্যাপে অনুমতি: নিজের অ্যাপ, অথবা লিংক থাকা অ্যাপ থেকে (p_write = লেখার অনুমতি লাগবে কি না) */
create or replace function public.gas_can(p_app text, p_write boolean default false, p_via text default null)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_app(p_app) or exists (
    select 1 from public.gas_links l
    where l.to_app = p_app and (p_via is null or l.from_app = p_via) and (not p_write or l.can_write) and public.has_app(l.from_app));
$$;

alter table public.gas_sheets   enable row level security;
alter table public.gas_props    enable row level security;
alter table public.gas_files    enable row level security;
alter table public.gas_versions enable row level security;
alter table public.gas_locks    enable row level security;
alter table public.gas_aliases  enable row level security;
drop policy if exists scs_gs_read on public.gas_sheets;
drop policy if exists scs_gp_read on public.gas_props;
drop policy if exists scs_gf_all on public.gas_files;
drop policy if exists scs_gv_read on public.gas_versions;
drop policy if exists scs_ga_read on public.gas_aliases;
drop policy if exists scs_ga_write on public.gas_aliases;
-- পড়া: অ্যাপের ইউজার। লেখা: শুধু gas_commit() দিয়ে (যাচাই + Activity Log সহ)
create policy scs_gs_read on public.gas_sheets   for select to authenticated using (public.gas_can(app_key));
create policy scs_gp_read on public.gas_props    for select to authenticated using (public.has_app(app_key) and (scope = 'script' or scope = 'user:' || auth.uid()::text));
create policy scs_gf_all  on public.gas_files    for all    to authenticated using (public.has_app(app_key)) with check (public.has_app(app_key));
create policy scs_gv_read on public.gas_versions for select to authenticated using (public.gas_can(app_key));
create policy scs_ga_read on public.gas_aliases  for select to authenticated using (true);
create policy scs_ga_write on public.gas_aliases for all    to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

/**
 * একটা কাজ শেষে সব পরিবর্তন একসাথে সেভ (হয় সব, নয় কিছুই না)
 * p_sheets: [{name, base (আগের version, নতুন শিট হলে 0), data, meta, idx, deleted}]
 * p_props:  [{scope, key, value (null = মুছে ফেলা)}]
 * p_audit:  [{entity, ref, action, before, after, fields}]  (ব্রাউজার হিসাব করে পাঠায়)
 * অন্য কেউ মাঝখানে একই শিট বদলালে 'SCS_CONFLICT' — তখন ব্রাউজার আবার নতুন ডাটা নিয়ে কাজটা চালায়
 */
drop function if exists public.gas_commit(text, jsonb, jsonb, jsonb);
create or replace function public.gas_commit(p_app text, p_sheets jsonb, p_props jsonb, p_audit jsonb, p_via text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s jsonb; p jsonb; a jsonb; cur bigint; out jsonb := '{}'::jsonb; v bigint;
  v_uid uuid := auth.uid(); v_email text; v_name text;
begin
  if not public.has_app(p_app) then
    -- অন্য অ্যাপ থেকে লেখা (লিংক): শুধু শিট, সেটিং নয়
    if p_via is null or not public.gas_can(p_app, true, p_via) then raise exception 'No access to this app'; end if;
    p_props := '[]'::jsonb;
  end if;
  for s in select * from jsonb_array_elements(coalesce(p_sheets, '[]'::jsonb)) loop
    select version into cur from public.gas_sheets where app_key = p_app and name = s ->> 'name' for update;
    if coalesce(cur, 0) <> coalesce((s ->> 'base')::bigint, 0) then
      raise exception 'SCS_CONFLICT %', s ->> 'name';
    end if;
    if coalesce((s ->> 'deleted')::boolean, false) then
      delete from public.gas_sheets where app_key = p_app and name = s ->> 'name';
      v := coalesce(cur, 0) + 1;
    elsif cur is null then
      insert into public.gas_sheets (app_key, name, idx, data, meta, version, updated_by)
      values (p_app, s ->> 'name', coalesce((s ->> 'idx')::int, 0), coalesce(s -> 'data', '[]'::jsonb), coalesce(s -> 'meta', '{}'::jsonb), 1, v_uid);
      v := 1;
    else
      update public.gas_sheets set data = coalesce(s -> 'data', data), meta = coalesce(s -> 'meta', meta),
        idx = coalesce((s ->> 'idx')::int, idx), version = version + 1, updated_at = now(), updated_by = v_uid
      where app_key = p_app and name = s ->> 'name' returning version into v;
    end if;
    insert into public.gas_versions (app_key, name, version, updated_at, updated_by) values (p_app, s ->> 'name', v, now(), v_uid)
    on conflict (app_key, name) do update set version = excluded.version, updated_at = now(), updated_by = v_uid;
    out := out || jsonb_build_object(s ->> 'name', v);
  end loop;
  for p in select * from jsonb_array_elements(coalesce(p_props, '[]'::jsonb)) loop
    if (p ->> 'scope') <> 'script' and (p ->> 'scope') <> 'user:' || v_uid::text then continue; end if;
    if p -> 'value' is null or jsonb_typeof(p -> 'value') = 'null' then
      delete from public.gas_props where app_key = p_app and scope = p ->> 'scope' and key = p ->> 'key';
    else
      insert into public.gas_props (app_key, scope, key, value, updated_at, updated_by) values (p_app, p ->> 'scope', p ->> 'key', p ->> 'value', now(), v_uid)
      on conflict (app_key, scope, key) do update set value = excluded.value, updated_at = now(), updated_by = v_uid;
    end if;
  end loop;
  if jsonb_array_length(coalesce(p_props, '[]'::jsonb)) > 0 then
    insert into public.gas_versions (app_key, name, version, updated_at, updated_by) values (p_app, '#props', 1, now(), v_uid)
    on conflict (app_key, name) do update set version = public.gas_versions.version + 1, updated_at = now(), updated_by = v_uid;
  end if;
  -- Activity Log (পিন/পাসওয়ার্ড scs_mask_secrets দিয়ে লুকানো)
  if jsonb_array_length(coalesce(p_audit, '[]'::jsonb)) > 0 then
    select email, coalesce(nullif(full_name, ''), email) into v_email, v_name from public.profiles where id = v_uid;
    for a in select * from jsonb_array_elements(p_audit) limit 200 loop
      insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, changed_fields, actor_id, actor_email, actor_name)
      values (p_app, 'sheet:' || coalesce(a ->> 'sheet', ''), coalesce(a ->> 'entity', a ->> 'sheet'), left(coalesce(a ->> 'ref', ''), 200),
              coalesce(a ->> 'action', 'Edit'), public.scs_mask_secrets(a -> 'before'), public.scs_mask_secrets(a -> 'after'),
              case when jsonb_typeof(a -> 'fields') = 'array' then array(select jsonb_array_elements_text(a -> 'fields')) else null end,
              v_uid, v_email, coalesce(v_name, 'System'));
    end loop;
  end if;
  return out;
end $$;
revoke execute on function public.gas_commit(text, jsonb, jsonb, jsonb, text) from public, anon;

-- LockService: অপেক্ষা করে লক নেওয়া (সর্বোচ্চ p_wait_ms), লক নিজে থেকে p_ttl_ms পরে ছেড়ে যায়
create or replace function public.gas_lock(p_app text, p_holder text, p_wait_ms int default 10000, p_ttl_ms int default 30000)
returns boolean language plpgsql security definer set search_path = public as $$
declare t0 timestamptz := clock_timestamp(); ok boolean;
begin
  if not public.has_app(p_app) then raise exception 'No access to this app'; end if;
  insert into public.gas_locks (app_key, holder, until_at) values (p_app, null, now() - interval '1 second') on conflict (app_key) do nothing;
  loop
    update public.gas_locks set holder = p_holder, until_at = clock_timestamp() + make_interval(secs => least(p_ttl_ms, 120000) / 1000.0)
     where app_key = p_app and (until_at < clock_timestamp() or holder = p_holder)
    returning true into ok;
    if ok then return true; end if;
    if clock_timestamp() - t0 > make_interval(secs => least(p_wait_ms, 25000) / 1000.0) then return false; end if;
    perform pg_sleep(0.15);
  end loop;
end $$;
create or replace function public.gas_unlock(p_app text, p_holder text) returns void
language sql security definer set search_path = public as $$
  update public.gas_locks set until_at = now() - interval '1 second' where app_key = p_app and holder = p_holder;
$$;
revoke execute on function public.gas_lock(text, text, int, int) from public, anon;
revoke execute on function public.gas_unlock(text, text) from public, anon;

-- রিয়েল-টাইম: শুধু ছোট version টেবিল (বড় শিট ডাটা নয়)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'gas_versions') then
    alter publication supabase_realtime add table public.gas_versions;
  end if;
end $$;

-- ইঞ্জিনের ফাইল Storage এ: scs-files/gas/<app>/<id> — অ্যাপের ইউজার পড়তে/লিখতে পারে
drop policy if exists scs_gas_files_read on storage.objects;
drop policy if exists scs_gas_files_write on storage.objects;
drop policy if exists scs_gas_files_update on storage.objects;
drop policy if exists scs_gas_files_delete on storage.objects;
create policy scs_gas_files_read on storage.objects for select to authenticated
  using (bucket_id = 'scs-files' and (storage.foldername(name))[1] = 'gas' and public.has_app((storage.foldername(name))[2]));
create policy scs_gas_files_write on storage.objects for insert to authenticated
  with check (bucket_id = 'scs-files' and (storage.foldername(name))[1] = 'gas' and public.has_app((storage.foldername(name))[2]));
create policy scs_gas_files_update on storage.objects for update to authenticated
  using (bucket_id = 'scs-files' and (storage.foldername(name))[1] = 'gas' and public.has_app((storage.foldername(name))[2]));
create policy scs_gas_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'scs-files' and (storage.foldername(name))[1] = 'gas' and public.has_app((storage.foldername(name))[2]));

-- ব্যাকআপে লক টেবিল যায় না
create or replace function public.scs_backup_excluded() returns text[]
language sql immutable as $$
  select array['sys_secrets','chem_secrets','password_reset_codes','sms_codes','push_subscriptions','notifications','sys_backup_log','notif_sent','gas_locks'];
$$;

-- ইঞ্জিনের অ্যাপ থেকে নোটিফিকেশন (নিয়ম: notif_rules, যেমন 'chemical-order.new_order')
create or replace function public.scs_app_notify(p_app text, p_event text, p_title text, p_body text, p_url text, p_target uuid default null)
returns int language plpgsql security definer set search_path = public as $$
begin
  if not public.has_app(p_app) then raise exception 'No access to this app'; end if;
  if split_part(p_event, '.', 1) <> p_app then p_event := p_app || '.' || p_event; end if;
  return public.scs_notify_event(p_event, left(coalesce(p_title, ''), 200), left(coalesce(p_body, ''), 500), coalesce(nullif(p_url, ''), '/apps/' || p_app || '/'), p_target, auth.uid());
end $$;
revoke execute on function public.scs_app_notify(text, text, text, text, text, uuid) from public, anon;

-- এমপ্লয়ি অটো-সিঙ্ক: অনুমোদিত এমপ্লয়ি অ্যাকাউন্টগুলো (কোনো অ্যাপে আলাদা করে কর্মী যোগ করতে হয় না)
-- v44: আবার Run করলে ডাটাবেসে নিচের দিকের (বেশি কলামের) ভার্সনটা আগে থেকেই থাকে — তাই আগে drop, না হলে 42P13 এরর
drop function if exists public.scs_app_employees(text);
create or replace function public.scs_app_employees(p_app text)
returns table (user_id uuid, employee_id text, full_name text, phone text, email text, photo_url text, designation text, department text, app_role text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.employee_id, coalesce(nullif(trim(p.full_name), ''), p.email), p.phone, p.email, p.photo_url, p.designation, p.department,
         case when p.is_super_admin then 'admin' else (select a.role from public.app_access a where a.user_id = p.id and a.app_key = p_app) end,
         p.created_at
  from public.profiles p
  where public.has_app(p_app) and p.status = 'active' and p.is_employee and p.employee_id is not null
  order by p.created_at;
$$;
revoke execute on function public.scs_app_employees(text) from public, anon;

-- শিটের একটা ঘরের লেখা (তারিখ হলে ঢাকা সময়ে yyyy-MM-dd, সময়ের জন্য p_time = true দিলে HH24:MI)
create or replace function public.gas_cell_text(v jsonb, p_time boolean default false) returns text
language sql immutable as $$
  select case
    when v is null or jsonb_typeof(v) = 'null' then ''
    when jsonb_typeof(v) = 'object' and v ? '$d' then
      to_char(((v ->> '$d')::timestamptz) at time zone 'Asia/Dhaka', case when p_time then 'HH24:MI' else 'YYYY-MM-DD' end)
    else trim(v #>> '{}') end;
$$;

-- হাজিরার রিমাইন্ডার (v6): Attendance অ্যাপের শিট থেকে পড়ে (ইঞ্জিন)
create or replace function public.scs_attendance_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare d text; now_min int; wd int; v_in text; v_out text; in_min int; out_min int; hol text;
  rin public.notif_rules; rout public.notif_rules; n int := 0; c int; recs jsonb; settings jsonb;
begin
  d := to_char(now() at time zone 'Asia/Dhaka', 'YYYY-MM-DD');
  now_min := extract(hour from now() at time zone 'Asia/Dhaka')::int * 60 + extract(minute from now() at time zone 'Asia/Dhaka')::int;
  wd := extract(dow from now() at time zone 'Asia/Dhaka')::int;
  if wd = 5 then return 0; end if;
  select data into settings from public.gas_sheets where app_key = 'attendance' and name = 'Settings';
  select data into recs from public.gas_sheets where app_key = 'attendance' and name = 'Attendance';
  select string_agg(case when lower(public.gas_cell_text(r -> 0)) = 'holidays' then public.gas_cell_text(r -> 1) end, ',') ,
         max(case when public.gas_cell_text(r -> 0) = 'officeInTime' then public.gas_cell_text(r -> 1, true) end),
         max(case when public.gas_cell_text(r -> 0) = 'officeOutTime' then public.gas_cell_text(r -> 1, true) end)
    into hol, v_in, v_out
  from jsonb_array_elements(coalesce(settings, '[]'::jsonb)) r;
  if position(d in coalesce(hol, '')) > 0 then return 0; end if;
  v_in := coalesce(nullif(v_in, ''), '09:00'); v_out := coalesce(nullif(v_out, ''), '17:00');
  in_min := public.scs_time_min(v_in); out_min := public.scs_time_min(v_out);
  select * into rin from public.notif_rules where event_key = 'attendance.clock_in_reminder';
  select * into rout from public.notif_rules where event_key = 'attendance.clock_out_reminder';

  -- আজকের হাজিরা: EmpID (কলাম ২), Date (৩), Type (৪)
  create temp table if not exists scs_today_att (emp text, typ text) on commit drop;
  delete from scs_today_att;
  insert into scs_today_att
  select lower(public.gas_cell_text(r -> 1)), public.gas_cell_text(r -> 3)
  from jsonb_array_elements(coalesce(recs, '[]'::jsonb)) r
  where public.gas_cell_text(r -> 2) = d;

  if in_min is not null and coalesce(rin.enabled, true) then
    in_min := in_min + coalesce(nullif(rin.options ->> 'offset', '')::int, 0);
    if now_min >= in_min and now_min < in_min + 20 and not exists (select 1 from public.notif_sent where k = 'in:' || d) then
      insert into public.notif_sent (k) values ('in:' || d) on conflict do nothing;
      insert into public.notifications (user_id, app_key, title, body, url)
      select p.id, 'attendance', 'Time to Clock IN ⏰ / ক্লক ইন করুন',
             'Office starts at ' || v_in || '. Please give your attendance now. / অফিস শুরু ' || v_in || '। এখনই হাজিরা দিন।', '/apps/attendance/'
      from public.profiles p
      where p.status = 'active' and p.is_employee and p.employee_id is not null
        and (p.is_super_admin or exists (select 1 from public.app_access a where a.user_id = p.id and a.app_key = 'attendance'))
        and not exists (select 1 from scs_today_att t where t.emp = lower(p.employee_id) and t.typ ilike 'clock in%')
        and not public.scs_on_leave(p.employee_id, d);
      get diagnostics c = row_count; n := n + c;
    end if;
  end if;
  if out_min is not null and coalesce(rout.enabled, true) then
    out_min := out_min + coalesce(nullif(rout.options ->> 'offset', '')::int, 0);
    if now_min >= out_min and now_min < out_min + 20 and not exists (select 1 from public.notif_sent where k = 'out:' || d) then
      insert into public.notif_sent (k) values ('out:' || d) on conflict do nothing;
      insert into public.notifications (user_id, app_key, title, body, url)
      select p.id, 'attendance', 'Time to Clock OUT 🏁 / ক্লক আউট করুন',
             'Office ends at ' || v_out || '. Do not forget to Clock OUT. / অফিস শেষ ' || v_out || '। ক্লক আউট দিতে ভুলবেন না।', '/apps/attendance/'
      from public.profiles p
      where p.status = 'active' and p.is_employee and p.employee_id is not null
        and (p.is_super_admin or exists (select 1 from public.app_access a where a.user_id = p.id and a.app_key = 'attendance'))
        and exists (select 1 from scs_today_att t where t.emp = lower(p.employee_id) and t.typ ilike 'clock in%')
        and not exists (select 1 from scs_today_att t where t.emp = lower(p.employee_id) and t.typ ilike 'clock out%');
      get diagnostics c = row_count; n := n + c;
    end if;
  end if;
  delete from public.notif_sent where at < now() - interval '10 days';
  if n > 0 then perform public.scs_push_kick(); end if;
  return n;
end $$;
revoke execute on function public.scs_attendance_reminders() from public, anon;

-- নতুন নোটিফিকেশন নিয়ম (ইঞ্জিনের অ্যাপগুলোর জন্য) — Admin Console > Notifications & Log থেকে বদলানো যায়
insert into public.notif_rules (event_key, app_key, label, label_bn, enabled, audience, options, sort_order) values
  ('attendance.clock_in', 'attendance', 'Someone clocked in / out (to app admins)', 'কেউ হাজিরা দিয়েছে (অ্যাপের Admin কে)', false, 'app_admins', '{}', 32)
on conflict (event_key) do update set app_key = excluded.app_key, label = excluded.label, label_bn = excluded.label_bn, sort_order = excluded.sort_order;

-- বর্তমান অনুমোদিত এমপ্লয়িদের Leave অ্যাপে যোগ করা
update public.profiles set is_employee = is_employee where status = 'active';

-- =====================================================================
--  14. ডাটা একবারই থাকে (v8)
--  প্রতিটা অ্যাপের ডাটা gas_sheets এ একবারই থাকে; সম্পর্কিত অ্যাপ অনুমতি নিয়ে সরাসরি সেটাই পড়ে (gas_links):
--    Report      -> Chemical Order এর "SCS Order"   (শুধু পড়ে)
--    Report      -> Attendance                        (শুধু পড়ে)
--    Attendance  -> Report এর "Employee Attendance"   (মাসিক সামারি লেখে)
--  v7 এর কপি-ট্রিগার সরানো হলো (একই ডাটা দুবার রাখার দরকার নেই)। chem_orders, att_* ইত্যাদি পুরনো টেবিল আর ব্যবহার হয় না।
-- =====================================================================
drop trigger if exists scs_gas_mirror on public.gas_sheets;
drop function if exists public.scs_gas_mirror_trg();
drop function if exists public.scs_mirror_orders(jsonb);
drop function if exists public.scs_mirror_att_records(jsonb);
drop function if exists public.scs_mirror_att_employees(jsonb);
drop function if exists public.scs_mirror_att_summary(jsonb);
drop function if exists public.gas_header_map(jsonb, text);

-- Leave অ্যাপ (v8 থেকে ইঞ্জিনে): আজ কেউ অনুমোদিত ছুটিতে আছে কি না ("Leave Applications" শিট; পুরনো টেবিলও দেখে)
create or replace function public.scs_on_leave(p_emp text, p_day text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.gas_sheets s, jsonb_array_elements(s.data) r
    where s.app_key = 'leave' and s.name = 'Leave Applications' and jsonb_typeof(r) = 'array'
      and lower(public.gas_cell_text(r -> 2)) = lower(p_emp)
      and public.gas_cell_text(r -> 12) = 'Approved'
      and public.gas_cell_text(r -> 6) <= p_day and public.gas_cell_text(r -> 7) >= p_day
  ) or exists (
    select 1 from public.leave_applications l
    where l.emp_id = p_emp and l.status = 'Approved' and l.from_date <= p_day and l.to_date >= p_day
  );
$$;
revoke execute on function public.scs_on_leave(text, text) from public, anon;
-- =====================================================================
--  15. ধাপ ২ এর অ্যাপ (v9): SCS Daily Expense (ইঞ্জিনে)
-- =====================================================================
insert into public.apps (key, name, name_bn, description, path, icon, color, sort_order) values
  ('daily-expense', 'SCS Daily Expense', 'এসসিএস ডেইলি এক্সপেন্স', 'Daily expense vouchers, approval, print & backup', '/apps/daily-expense/', '💸', '#ea580c', 5)
on conflict (key) do nothing;
insert into public.app_pins (app_key) select key from public.apps on conflict (app_key) do nothing;
insert into public.notif_rules (event_key, app_key, label, label_bn, enabled, audience, options, sort_order) values
  ('daily-expense.submitted', 'daily-expense', 'Expense voucher submitted (to app admins)', 'খরচের ভাউচার সাবমিট (অ্যাপের Admin কে)', true, 'app_admins', '{}', 40),
  ('daily-expense.decision',  'daily-expense', 'Voucher approved / sent back (to employee)', 'ভাউচার অ্যাপ্রুভ / ফেরত (কর্মীকে)',       true, 'person',     '{}', 41)
on conflict (event_key) do update set app_key = excluded.app_key, label = excluded.label, label_bn = excluded.label_bn, sort_order = excluded.sort_order;

-- ধাপ ২ (v10): Requisition, Worker Attendance & Wage, Collection (ইঞ্জিনে)
insert into public.apps (key, name, name_bn, description, path, icon, color, sort_order) values
  ('requisition',       'SCS Requisition',               'এসসিএস রিকুইজিশন',            'Material requisition, challan PDF, delivery & backup', '/apps/requisition/',       '📋', '#0d9488', 6),
  ('worker-attendance', 'SCS Worker Attendance & Wage',  'এসসিএস লেবার হাজিরা ও মজুরি', 'Labour attendance, wage, payments & dues',             '/apps/worker-attendance/', '👷', '#ca8a04', 7),
  ('collection',        'SCS Collection',                'এসসিএস কালেকশন',              'Bills, collections, money movement & accounts',        '/apps/collection/',        '💰', '#16a34a', 8)
on conflict (key) do nothing;
insert into public.app_pins (app_key) select key from public.apps on conflict (app_key) do nothing;
insert into public.notif_rules (event_key, app_key, label, label_bn, enabled, audience, options, sort_order) values
  ('requisition.new_requisition', 'requisition', 'New requisition (to app admins)', 'নতুন রিকুইজিশন (অ্যাপের Admin কে)', true, 'app_admins', '{}', 45)
on conflict (event_key) do update set app_key = excluded.app_key, label = excluded.label, label_bn = excluded.label_bn, sort_order = excluded.sort_order;-- =====================================================================
--  16. ভিজিটর লিংক (v11): লগইন ছাড়া শুধু দেখা — এখন শুধু Worker Attendance & Wage
--  লিংকের টোকেন (আর পিন দেওয়া থাকলে পিন) ডাটাবেসেই যাচাই হয়; ঠিক হলে শুধু সেই অ্যাপের ডাটা দেয়।
--  ভিজিটর কিছুই লিখতে পারে না (অ্যাপ ব্রাউজারে শুধু দেখার জন্য চলে)।
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;
create or replace function public.gas_visitor_data(p_app text, p_token text, p_pin text default '')
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_tok text; v_en text; v_hash text; v_sheets jsonb; v_props jsonb;
begin
  if p_app is distinct from 'worker-attendance' then return jsonb_build_object('ok', false); end if;
  select max(case when key = 'VISITOR_TOKEN' then value end), max(case when key = 'VISITOR_ENABLED' then value end),
         max(case when key = 'VISITOR_PIN_HASH' then value end)
    into v_tok, v_en, v_hash
  from public.gas_props where app_key = p_app and scope = 'script';
  if coalesce(v_en, '') <> 'true' or coalesce(v_tok, '') = '' or coalesce(p_token, '') <> v_tok then
    perform pg_sleep(0.4);
    return jsonb_build_object('ok', false);
  end if;
  if coalesce(v_hash, '') <> '' and encode(extensions.digest('scs-visitor|' || coalesce(p_pin, ''), 'sha256'), 'hex') <> v_hash then
    if coalesce(p_pin, '') <> '' then perform pg_sleep(0.8); end if;     -- ভুল পিনে দেরি (অনুমান করে পিন বের করা কঠিন)
    return jsonb_build_object('ok', false, 'pin', true, 'props', jsonb_build_array(
      jsonb_build_object('scope', 'script', 'key', 'VISITOR_TOKEN', 'value', v_tok),
      jsonb_build_object('scope', 'script', 'key', 'VISITOR_ENABLED', 'value', 'true'),
      jsonb_build_object('scope', 'script', 'key', 'VISITOR_PIN_HASH', 'value', 'required')));
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'idx', idx, 'data', data)), '[]'::jsonb) into v_sheets
  from public.gas_sheets where app_key = p_app;
  select coalesce(jsonb_agg(jsonb_build_object('scope', scope, 'key', key, 'value', value)), '[]'::jsonb) into v_props
  from public.gas_props where app_key = p_app and scope = 'script'
    and key !~* '(ADMIN_PIN|USER_PIN|SECRET|PASSWORD|API_?KEY|AUTO_BACKUP)';
  return jsonb_build_object('ok', true, 'sheets', v_sheets, 'props', v_props);
end $$;
revoke execute on function public.gas_visitor_data(text, text, text) from public;
grant execute on function public.gas_visitor_data(text, text, text) to anon, authenticated;
-- =====================================================================
--  17. টোটাল ব্যাকআপ (v11): লাইফটাইম / বছর / মাস / তারিখ থেকে তারিখ + নিরাপদ রিসেট
-- =====================================================================
drop function if exists public.scs_backup_snapshot();
create or replace function public.scs_backup_snapshot(p_from date default null, p_to date default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; v jsonb; tbls jsonb := '{}'::jsonb; cnt jsonb := '{}'::jsonb; col text; life boolean := p_from is null and p_to is null;
begin
  if auth.uid() is not null and not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  for r in select tablename from pg_tables where schemaname = 'public' and tablename <> all (public.scs_backup_excluded()) order by tablename loop
    col := null;
    if not life then
      -- সময়ের কলাম থাকলে সেই সময়ের সারি; না থাকলে (সেটিং, অ্যাকাউন্ট, অ্যাপের শিট) পুরোটা
      select c.column_name into col from information_schema.columns c
       where c.table_schema = 'public' and c.table_name = r.tablename and c.column_name in ('created_at', 'at')
         and r.tablename not in ('profiles', 'apps', 'app_access', 'app_pins', 'sys_settings', 'notif_rules', 'gas_sheets', 'gas_props', 'gas_links', 'gas_aliases')
       order by case c.column_name when 'created_at' then 1 else 2 end limit 1;
    end if;
    if col is null then
      execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from public.%I t', r.tablename) into v;
    else
      execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from public.%I t where (t.%I at time zone ''Asia/Dhaka'')::date between $1 and $2',
        r.tablename, col) into v using coalesce(p_from, date '1900-01-01'), coalesce(p_to, date '2999-12-31');
    end if;
    tbls := tbls || jsonb_build_object(r.tablename, v);
    cnt := cnt || jsonb_build_object(r.tablename, jsonb_array_length(v));
  end loop;
  -- রিসেটের আগে লাইফটাইম ব্যাকআপ বাধ্যতামূলক: কখন নেওয়া হলো মনে রাখা
  if life and auth.uid() is not null then
    insert into public.sys_settings (key, value, updated_at, updated_by) values ('last_full_backup', to_jsonb(now()), now(), auth.uid())
    on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by;
  end if;
  return jsonb_build_object('format', 'scs-management-backup', 'version', 2, 'created_at', now(),
    'scope', case when life then 'lifetime' else 'period' end, 'from', p_from, 'to', p_to,
    'note', 'Restore: SCS Management > Admin Console > Backup > Restore from file. Period backups contain only the rows created in that period (app sheets & settings are always complete). Storage files (photos, PDFs) are not inside this file.',
    'counts', cnt, 'tables', tbls);
end $$;
revoke execute on function public.scs_backup_snapshot(date, date) from public, anon;

-- সব অ্যাপের সব ডাটা মুছে ফেলা (অ্যাকাউন্ট, অ্যাপ, পিন, সেটিং থাকে)
-- শর্ত: Super Admin + গত ৬০ মিনিটে লাইফটাইম ব্যাকআপ + ইমেইলে পাওয়া কোড + নিশ্চিতকরণ বাক্য
create or replace function public.scs_reset_all(p_code text, p_phrase text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s text; j jsonb; last_bk timestamptz; t text; n int; res jsonb := '{}'::jsonb;
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  if coalesce(p_phrase, '') <> 'ERASE ALL DATA' then raise exception 'Type the confirmation text exactly: ERASE ALL DATA'; end if;
  select (value #>> '{}')::timestamptz into last_bk from public.sys_settings where key = 'last_full_backup';
  if last_bk is null or last_bk < now() - interval '60 minutes' then
    raise exception 'Take a LIFETIME backup first (within the last 60 minutes). / আগে লাইফটাইম ব্যাকআপ নিন (গত ৬০ মিনিটের মধ্যে)।';
  end if;
  select value into s from public.sys_secrets where key = 'reset_code' for update;
  if s is null then raise exception 'Request the email code first. / আগে ইমেইলে কোড নিন।'; end if;
  j := s::jsonb;
  if (j ->> 'exp')::bigint < (extract(epoch from now()) * 1000)::bigint then
    delete from public.sys_secrets where key = 'reset_code';
    raise exception 'The code has expired. Request a new one. / কোডের মেয়াদ শেষ, নতুন কোড নিন।';
  end if;
  if coalesce((j ->> 'tries')::int, 0) >= 5 then
    delete from public.sys_secrets where key = 'reset_code';
    raise exception 'Too many wrong codes. Request a new one. / অনেকবার ভুল কোড, নতুন কোড নিন।';
  end if;
  if encode(extensions.digest('scs-reset|' || coalesce(trim(p_code), ''), 'sha256'), 'hex') <> j ->> 'hash' then
    update public.sys_secrets set value = jsonb_set(j, '{tries}', to_jsonb(coalesce((j ->> 'tries')::int, 0) + 1))::text where key = 'reset_code';
    return jsonb_build_object('ok', false, 'error', 'Wrong code. / ভুল কোড।');
  end if;
  delete from public.sys_secrets where key = 'reset_code';

  perform set_config('scs.restoring', '1', true);
  foreach t in array array['gas_sheets', 'gas_props', 'gas_files', 'gas_versions', 'gas_locks',
    'chem_orders', 'chem_products', 'chem_sellers', 'chem_settings', 'att_records', 'att_employees', 'att_settings', 'att_monthly_summary',
    'mr_month_data', 'mr_settings', 'leave_applications', 'leave_employees', 'leave_settings', 'leave_signatures',
    'notifications', 'notif_sent'] loop
    if to_regclass('public.' || t) is not null then
      execute format('delete from public.%I where true', t);
      get diagnostics n = row_count;
      res := res || jsonb_build_object(t, n);
    end if;
  end loop;
  perform set_config('scs.restoring', '0', true);
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, changed_fields, actor_id, actor_email, actor_name)
  select 'core', 'all', 'System', 'FULL RESET', 'Delete', res, null, null, auth.uid(), p.email, p.full_name from public.profiles p where p.id = auth.uid();
  delete from public.sys_settings where key = 'last_full_backup';
  return jsonb_build_object('ok', true, 'deleted', res);
end $$;
revoke execute on function public.scs_reset_all(text, text) from public, anon;
-- =====================================================================
--  18. অ্যাকাউন্টের নিরাপত্তা, নোটিফিকেশন পছন্দ, অ্যাপের ক্রম (v12)
-- =====================================================================
alter table public.profiles add column if not exists must_change_pw boolean not null default false;
alter table public.profiles add column if not exists left_at timestamptz;

-- প্রোফাইল পাহারা: ইউজার শুধু নাম, ছবি আর (প্রথমবার) মোবাইল দিতে পারে
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    if not public.is_super_admin() then
      new.status := old.status;
      new.is_super_admin := old.is_super_admin;
      new.approved_by := old.approved_by;
      new.approved_at := old.approved_at;
      new.email := old.email;
      new.designation := old.designation;
      new.department := old.department;
      new.is_employee := old.is_employee;
      new.employee_id := old.employee_id;                      -- Employee ID শুধু Super Admin
      new.left_at := old.left_at;
      if coalesce(current_setting('scs.sys', true), '') <> '1' then
        new.must_change_pw := old.must_change_pw;
        -- মোবাইল একবার দেওয়া হলে বদলাতে অনুরোধ লাগে (Super Admin অনুমোদন দেন)
        if coalesce(old.phone, '') <> '' and new.phone is distinct from old.phone then new.phone := old.phone; end if;
      end if;
    elsif new.status = 'active' and old.status <> 'active' then
      new.approved_by := auth.uid(); new.approved_at := now();
    end if;
    new.updated_by := auth.uid();
  end if;
  new.employee_id := nullif(trim(coalesce(new.employee_id, '')), '');
  if new.status = 'active' and new.is_employee and new.employee_id is null then
    new.employee_id := public.scs_next_emp_id();
  end if;
  new.updated_at := now();
  return new;
end $$;

-- ডকুমেন্ট: ইউজার আপলোড ও ডাউনলোড করতে পারে, মুছতে পারেন শুধু Super Admin
drop policy if exists scs_doc_delete on public.profile_documents;
create policy scs_doc_delete on public.profile_documents for delete to authenticated using (public.is_super_admin());
drop policy if exists scs_prof_files_delete on storage.objects;
create policy scs_prof_files_delete on storage.objects for delete to authenticated using (bucket_id = 'scs-files' and
  (storage.foldername(name))[1] = 'profiles' and public.is_super_admin());

-- মোবাইল / ইমেইল বদলের অনুরোধ
create table if not exists public.profile_change_requests (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  field       text not null check (field in ('phone', 'email')),
  old_value   text,
  new_value   text not null,
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  created_at  timestamptz not null default now(),
  decided_by  uuid,
  decided_at  timestamptz,
  note        text default ''
);
alter table public.profile_change_requests enable row level security;
drop policy if exists scs_pcr_read on public.profile_change_requests;
create policy scs_pcr_read on public.profile_change_requests for select to authenticated using (user_id = auth.uid() or public.is_super_admin());

create or replace function public.scs_request_change(p_field text, p_value text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v text := trim(coalesce(p_value, '')); old text; me public.profiles;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then raise exception 'Login required'; end if;
  if p_field = 'phone' then
    v := regexp_replace(v, '[\s-]', '', 'g');
    if v !~ '^(\+?88)?01[3-9]\d{8}$' then raise exception 'Enter a valid mobile number (01XXXXXXXXX). / সঠিক মোবাইল নম্বর দিন।'; end if;
    v := right(v, 11);
    if exists (select 1 from public.profiles where id <> me.id and right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 11) = v) then
      raise exception 'This mobile number is already used by another account. / এই নম্বর অন্য অ্যাকাউন্টে আছে।';
    end if;
    old := me.phone;
  elsif p_field = 'email' then
    v := lower(v);
    if v !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Enter a valid email. / সঠিক ইমেইল দিন।'; end if;
    if exists (select 1 from auth.users where lower(email) = v and id <> me.id) then raise exception 'This email is already used. / এই ইমেইল অন্য অ্যাকাউন্টে আছে।'; end if;
    old := me.email;
  else raise exception 'Unknown field';
  end if;
  update public.profile_change_requests set status = 'cancelled', decided_at = now() where user_id = me.id and field = p_field and status = 'pending';
  insert into public.profile_change_requests (user_id, field, old_value, new_value) values (me.id, p_field, old, v);
  perform public.scs_notify_event('core.change_request', 'Change request · ' || coalesce(nullif(me.full_name, ''), me.email),
    case p_field when 'phone' then 'Mobile: ' else 'Email: ' end || coalesce(old, '—') || ' → ' || v, '/admin.html', null, me.id);
  return jsonb_build_object('ok', true);
end $$;
revoke execute on function public.scs_request_change(text, text) from public, anon;

-- Super Admin: অনুরোধ অনুমোদন / বাতিল (মোবাইল এখানেই বদলায়; ইমেইল বদলায় সার্ভার ফাংশন, তারপর এটা ডাকে)
create or replace function public.scs_decide_change(p_id bigint, p_approve boolean, p_note text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.profile_change_requests;
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  select * into r from public.profile_change_requests where id = p_id and status = 'pending' for update;
  if r.id is null then raise exception 'Request not found or already decided.'; end if;
  if p_approve and r.field = 'phone' then update public.profiles set phone = r.new_value where id = r.user_id; end if;
  if p_approve and r.field = 'email' then update public.profiles set email = r.new_value where id = r.user_id; end if;
  update public.profile_change_requests set status = case when p_approve then 'approved' else 'rejected' end,
    decided_by = auth.uid(), decided_at = now(), note = coalesce(p_note, '') where id = r.id;
  perform public.scs_notify_event('core.change_decided',
    case when p_approve then 'Your change was approved ✅' else 'Your change was not approved' end,
    case r.field when 'phone' then 'Mobile: ' else 'Email: ' end || r.new_value || case when coalesce(p_note, '') <> '' then ' · ' || p_note else '' end,
    '/profile.html', r.user_id, null);
  return jsonb_build_object('ok', true, 'field', r.field, 'user_id', r.user_id, 'value', r.new_value);
end $$;
revoke execute on function public.scs_decide_change(bigint, boolean, text) from public, anon;

-- পাসওয়ার্ড বদলানোর পর: "পাসওয়ার্ড বদলাতে হবে" চিহ্ন সরানো + নিরাপত্তা নোটিফিকেশন
create or replace function public.scs_password_changed() returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('scs.sys', '1', true);
  update public.profiles set must_change_pw = false where id = auth.uid();
  perform set_config('scs.sys', '0', true);
  perform public.scs_notify_event('core.password_changed', 'Your password was changed 🔐',
    'If this was not you, contact the admin at once. / আপনি না করে থাকলে সাথে সাথে অ্যাডমিনকে জানান।', '/profile.html', auth.uid(), null);
end $$;
revoke execute on function public.scs_password_changed() from public, anon;

-- অ্যাকাউন্ট বন্ধ: "চাকরি ছেড়েছে — ইতিহাস থাকবে"
create or replace function public.scs_user_left(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  if p_user = auth.uid() then raise exception 'You cannot do this to your own account.'; end if;
  update public.profiles set status = 'disabled', is_super_admin = false, left_at = now() where id = p_user;
  delete from public.app_access where user_id = p_user;
  delete from public.push_subscriptions where user_id = p_user;
  delete from public.notifications where user_id = p_user;
  return jsonb_build_object('ok', true);
end $$;
revoke execute on function public.scs_user_left(uuid) from public, anon;

-- নোটিফিকেশন পছন্দ: ইউজার নিজে চালু/বন্ধ করে; অ্যাডমিন কারও জন্য বন্ধ করে দিতে পারেন (admin_off)
create table if not exists public.notif_prefs (
  user_id   uuid not null references public.profiles(id) on delete cascade,
  event_key text not null,
  enabled   boolean not null default true,
  admin_off boolean not null default false,
  updated_at timestamptz default now(),
  primary key (user_id, event_key)
);
alter table public.notif_prefs enable row level security;
drop policy if exists scs_np_read on public.notif_prefs;
drop policy if exists scs_np_write on public.notif_prefs;
create policy scs_np_read  on public.notif_prefs for select to authenticated using (user_id = auth.uid() or public.is_super_admin());
create policy scs_np_write on public.notif_prefs for all to authenticated using (user_id = auth.uid() or public.is_super_admin()) with check (user_id = auth.uid() or public.is_super_admin());
create or replace function public.notif_prefs_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super_admin() then
    new.admin_off := case when tg_op = 'UPDATE' then old.admin_off else false end;   -- ইউজার অ্যাডমিনের বন্ধ খুলতে পারে না
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists notif_prefs_guard on public.notif_prefs;
create trigger notif_prefs_guard before insert or update on public.notif_prefs for each row execute function public.notif_prefs_guard();

create or replace function public.scs_notify_event(p_event text, p_title text, p_body text, p_url text,
                                                   p_target uuid default null, p_exclude uuid default null)
returns int language plpgsql security definer set search_path = public as $$
declare r public.notif_rules; v_app text; v_aud text; n int := 0;
begin
  select * into r from public.notif_rules where event_key = p_event;
  if found and not r.enabled then return 0; end if;
  v_app := coalesce(r.app_key, split_part(p_event, '.', 1));
  v_aud := coalesce(r.audience, 'app_users');
  insert into public.notifications (user_id, app_key, title, body, url)
  select p.id, v_app, p_title, coalesce(p_body, ''), coalesce(p_url, '/')
  from public.profiles p
  where p.status = 'active' and p.id is distinct from p_exclude and (
    case v_aud
      when 'person'       then p.id = p_target
      when 'super_admins' then p.is_super_admin
      when 'app_admins'   then p.is_super_admin or exists (select 1 from public.app_access a where a.user_id = p.id and a.app_key = v_app and a.role = 'admin')
      when 'person_admins' then p.id = p_target or p.is_super_admin
                               or exists (select 1 from public.app_access a where a.user_id = p.id and a.app_key = v_app and a.role = 'admin')
      else p.is_super_admin or exists (select 1 from public.app_access a where a.user_id = p.id and a.app_key = v_app)
    end)
    -- নিজের বন্ধ করা বা অ্যাডমিনের বন্ধ করা নোটিফিকেশন যায় না (নিরাপত্তার নোটিফিকেশন সবসময় যায়)
    and (p_event in ('core.password_changed', 'core.account_approved') or not exists (
      select 1 from public.notif_prefs np where np.user_id = p.id and np.event_key = p_event and (not np.enabled or np.admin_off)));
  get diagnostics n = row_count;
  if n > 0 then perform public.scs_push_kick(); end if;
  return n;
end $$;
revoke execute on function public.scs_notify_event(text, text, text, text, uuid, uuid) from public, anon, authenticated;

insert into public.notif_rules (event_key, app_key, label, label_bn, enabled, audience, options, sort_order) values
  ('core.change_request',   'core', 'Mobile / email change request (to Super Admins)', 'মোবাইল / ইমেইল বদলের অনুরোধ (Super Admin কে)', true, 'super_admins', '{}', 3),
  ('core.change_decided',   'core', 'Change request approved / rejected (to the person)', 'বদলের অনুরোধের সিদ্ধান্ত (সংশ্লিষ্ট ব্যক্তিকে)', true, 'person', '{}', 4),
  ('core.password_changed', 'core', 'Password changed — security alert (to the person)', 'পাসওয়ার্ড বদলানো হয়েছে — নিরাপত্তা সতর্কতা (সংশ্লিষ্ট ব্যক্তিকে)', true, 'person', '{}', 5)
on conflict (event_key) do update set app_key = excluded.app_key, label = excluded.label, label_bn = excluded.label_bn, sort_order = excluded.sort_order;

-- অ্যাপের ক্রম (Super Admin)
create or replace function public.scs_apps_reorder(p_keys text[]) returns void
language plpgsql security definer set search_path = public as $$
declare i int;
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  for i in 1 .. coalesce(array_length(p_keys, 1), 0) loop
    update public.apps set sort_order = i where key = p_keys[i];
  end loop;
end $$;
revoke execute on function public.scs_apps_reorder(text[]) from public, anon;
-- =====================================================================
--  19. কোম্পানির লাইব্রেরি (v13): প্যাড, সিল, সিগনেচার, লোগো — একবার আপলোড, সব অ্যাপে ব্যবহার
--  ফাইল থাকে Storage এর scs-public/brand/ এ (সরাসরি লিংক, Google Drive লাগে না)
-- =====================================================================
create table if not exists public.brand_assets (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('pad', 'seal', 'signature', 'logo', 'other')),
  title      text not null default '',
  url        text not null,
  path       text not null default '',
  mime       text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid
);
alter table public.brand_assets enable row level security;
drop policy if exists scs_ba_read on public.brand_assets;
drop policy if exists scs_ba_write on public.brand_assets;
create policy scs_ba_read  on public.brand_assets for select to authenticated using (true);
create policy scs_ba_write on public.brand_assets for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
select public.scs_attach_triggers('brand_assets', 'core', 'Company library', 'title', false);
-- =====================================================================
--  20. ধাপ ৩ এর অ্যাপ (v14): Central Store, Projects, Quotation, Workspace (ইঞ্জিনে)
-- =====================================================================
insert into public.apps (key, name, name_bn, description, path, icon, color, sort_order) values
  ('central-store', 'SCS Central Store', 'এসসিএস সেন্ট্রাল স্টোর',  'Materials & equipment stock in/out, ledger, reports', '/apps/central-store/', '🏬', '#0284c7', 9),
  ('projects',      'SCS Projects',      'এসসিএস প্রজেক্টস',       'Projects, labour, dues, bills & measurements',        '/apps/projects/',      '🏗️', '#9333ea', 10),
  ('quotation',     'SCS Quotation',     'এসসিএস কোটেশন',         'Quotations on letterhead, PDF, Word & archive',       '/apps/quotation/',     '📝', '#be185d', 11),
  ('workspace',     'SCS Workspace',     'এসসিএস ওয়ার্কস্পেস',      'Letters & documents on letterhead, folders & archive', '/apps/workspace/',     '🗂️', '#475569', 12)
on conflict (key) do nothing;
insert into public.app_pins (app_key) select key from public.apps on conflict (app_key) do nothing;
-- =====================================================================
--  21. v15: বড় ডাটা (টুকরো করে রাখা), সব অ্যাপে একই ব্যাকআপ · রিস্টোর · রিসেট,
--      কাজের নোটিফিকেশনে "পরে মনে করিয়ে দিন", হাজিরার দ্বিতীয় রিমাইন্ডার
-- =====================================================================

-- 21.1 বড় শিট: ১.৫ MB এর বেশি হলে রো গুলো কয়েক MB এর টুকরো হয়ে gas_chunks এ থাকে
--      (একটা অনুরোধে ৭৮ MB পাঠাতে হয় না; একটা জিনিস বদলালে শুধু সেই টুকরোটা যায়)
alter table public.gas_sheets add column if not exists chunks text[];
create table if not exists public.gas_chunks (
  app_key    text not null,
  name       text not null,
  h          text not null,
  data       jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  primary key (app_key, name, h)
);
alter table public.gas_chunks enable row level security;
drop policy if exists scs_gc_read on public.gas_chunks;
create policy scs_gc_read on public.gas_chunks for select to authenticated using (public.gas_can(app_key));

create or replace function public.gas_put_chunk(p_app text, p_name text, p_h text, p_data jsonb, p_via text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_app(p_app) and (p_via is null or not public.gas_can(p_app, true, p_via)) then raise exception 'No access to this app'; end if;
  if jsonb_typeof(p_data) is distinct from 'array' then raise exception 'Bad sheet part'; end if;
  insert into public.gas_chunks (app_key, name, h, data) values (p_app, p_name, p_h, p_data)
  on conflict (app_key, name, h) do update set created_at = now();
end $$;
revoke execute on function public.gas_put_chunk(text, text, text, jsonb, text) from public, anon;

-- পুরো শিট (টুকরো থাকলে জোড়া লাগিয়ে) — শুধু ডাটাবেসের ভেতরের ফাংশনগুলোর জন্য
create or replace function public.gas_sheet_data(p_app text, p_name text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when s.chunks is null or cardinality(s.chunks) = 0 then s.data
    else (select coalesce(jsonb_agg(r.v order by c.o, r.o), '[]'::jsonb)
          from unnest(s.chunks) with ordinality as c(hh, o)
          join public.gas_chunks g on g.app_key = s.app_key and g.name = s.name and g.h = c.hh
          cross join lateral jsonb_array_elements(g.data) with ordinality as r(v, o)) end
  from public.gas_sheets s where s.app_key = p_app and s.name = p_name;
$$;
revoke execute on function public.gas_sheet_data(text, text) from public, anon, authenticated;

-- আর কাজে লাগে না এমন টুকরো মোছা (১৫ মিনিটের পুরনো — চলমান সেভের টুকরো মোছে না)
create or replace function public.gas_chunks_gc(p_app text, p_name text) returns void
language sql security definer set search_path = public as $$
  delete from public.gas_chunks g where g.app_key = p_app and g.name = p_name and g.created_at < now() - interval '15 minutes'
    and not exists (select 1 from public.gas_sheets s where s.app_key = p_app and s.name = p_name and g.h = any (coalesce(s.chunks, '{}'::text[])));
$$;
revoke execute on function public.gas_chunks_gc(text, text) from public, anon, authenticated;

-- gas_commit: শিটে data না পাঠিয়ে chunks (টুকরোর তালিকা) পাঠানো যায়
create or replace function public.gas_commit(p_app text, p_sheets jsonb, p_props jsonb, p_audit jsonb, p_via text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s jsonb; p jsonb; a jsonb; cur bigint; out jsonb := '{}'::jsonb; v bigint; ch text[];
  v_uid uuid := auth.uid(); v_email text; v_name text;
begin
  if not public.has_app(p_app) then
    if p_via is null or not public.gas_can(p_app, true, p_via) then raise exception 'No access to this app'; end if;
    p_props := '[]'::jsonb;
  end if;
  for s in select * from jsonb_array_elements(coalesce(p_sheets, '[]'::jsonb)) loop
    select version into cur from public.gas_sheets where app_key = p_app and name = s ->> 'name' for update;
    if coalesce(cur, 0) <> coalesce((s ->> 'base')::bigint, 0) then
      raise exception 'SCS_CONFLICT %', s ->> 'name';
    end if;
    ch := null;
    if jsonb_typeof(s -> 'chunks') = 'array' then
      ch := array(select jsonb_array_elements_text(s -> 'chunks'));
      if exists (select 1 from unnest(ch) as x(hh) where not exists (
          select 1 from public.gas_chunks g where g.app_key = p_app and g.name = s ->> 'name' and g.h = x.hh)) then
        raise exception 'SCS_CONFLICT % (missing part)', s ->> 'name';
      end if;
    end if;
    if coalesce((s ->> 'deleted')::boolean, false) then
      delete from public.gas_sheets where app_key = p_app and name = s ->> 'name';
      delete from public.gas_chunks where app_key = p_app and name = s ->> 'name';
      v := coalesce(cur, 0) + 1;
    elsif cur is null then
      insert into public.gas_sheets (app_key, name, idx, data, meta, version, updated_by, chunks)
      values (p_app, s ->> 'name', coalesce((s ->> 'idx')::int, 0), case when ch is null then coalesce(s -> 'data', '[]'::jsonb) else '[]'::jsonb end,
              coalesce(s -> 'meta', '{}'::jsonb), 1, v_uid, ch);
      v := 1;
    else
      update public.gas_sheets set
        data = case when ch is not null then '[]'::jsonb else coalesce(s -> 'data', data) end,
        chunks = case when ch is not null then ch when s ? 'data' then null else chunks end,
        meta = coalesce(s -> 'meta', meta), idx = coalesce((s ->> 'idx')::int, idx), version = version + 1, updated_at = now(), updated_by = v_uid
      where app_key = p_app and name = s ->> 'name' returning version into v;
    end if;
    perform public.gas_chunks_gc(p_app, s ->> 'name');
    insert into public.gas_versions (app_key, name, version, updated_at, updated_by) values (p_app, s ->> 'name', v, now(), v_uid)
    on conflict (app_key, name) do update set version = excluded.version, updated_at = now(), updated_by = v_uid;
    out := out || jsonb_build_object(s ->> 'name', v);
  end loop;
  for p in select * from jsonb_array_elements(coalesce(p_props, '[]'::jsonb)) loop
    if (p ->> 'scope') <> 'script' and (p ->> 'scope') <> 'user:' || v_uid::text then continue; end if;
    if p -> 'value' is null or jsonb_typeof(p -> 'value') = 'null' then
      delete from public.gas_props where app_key = p_app and scope = p ->> 'scope' and key = p ->> 'key';
    else
      insert into public.gas_props (app_key, scope, key, value, updated_at, updated_by) values (p_app, p ->> 'scope', p ->> 'key', p ->> 'value', now(), v_uid)
      on conflict (app_key, scope, key) do update set value = excluded.value, updated_at = now(), updated_by = v_uid;
    end if;
  end loop;
  if jsonb_array_length(coalesce(p_props, '[]'::jsonb)) > 0 then
    insert into public.gas_versions (app_key, name, version, updated_at, updated_by) values (p_app, '#props', 1, now(), v_uid)
    on conflict (app_key, name) do update set version = public.gas_versions.version + 1, updated_at = now(), updated_by = v_uid;
  end if;
  if jsonb_array_length(coalesce(p_audit, '[]'::jsonb)) > 0 then
    select email, coalesce(nullif(full_name, ''), email) into v_email, v_name from public.profiles where id = v_uid;
    for a in select * from jsonb_array_elements(p_audit) limit 200 loop
      insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, changed_fields, actor_id, actor_email, actor_name)
      values (p_app, 'sheet:' || coalesce(a ->> 'sheet', ''), coalesce(a ->> 'entity', a ->> 'sheet'), left(coalesce(a ->> 'ref', ''), 200),
              coalesce(a ->> 'action', 'Edit'), public.scs_mask_secrets(a -> 'before'), public.scs_mask_secrets(a -> 'after'),
              case when jsonb_typeof(a -> 'fields') = 'array' then array(select jsonb_array_elements_text(a -> 'fields')) else null end,
              v_uid, v_email, coalesce(v_name, 'System'));
    end loop;
  end if;
  return out;
end $$;
revoke execute on function public.gas_commit(text, jsonb, jsonb, jsonb, text) from public, anon;

-- শিট পড়ে এমন ডাটাবেস ফাংশনগুলো এখন টুকরো জোড়া লাগিয়ে পড়ে
create or replace function public.scs_on_leave(p_emp text, p_day text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from jsonb_array_elements(coalesce(public.gas_sheet_data('leave', 'Leave Applications'), '[]'::jsonb)) r
    where jsonb_typeof(r) = 'array'
      and lower(public.gas_cell_text(r -> 2)) = lower(p_emp)
      and public.gas_cell_text(r -> 12) = 'Approved'
      and public.gas_cell_text(r -> 6) <= p_day and public.gas_cell_text(r -> 7) >= p_day
  ) or exists (
    select 1 from public.leave_applications l
    where l.emp_id = p_emp and l.status = 'Approved' and l.from_date <= p_day and l.to_date >= p_day
  );
$$;
revoke execute on function public.scs_on_leave(text, text) from public, anon;
-- সেই দিনের জন্য ছুটির আবেদন করা আছে (Approved বা অপেক্ষায়) — সেদিন হাজিরার রিমাইন্ডার যায় না
create or replace function public.scs_leave_applied(p_emp text, p_day text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from jsonb_array_elements(coalesce(public.gas_sheet_data('leave', 'Leave Applications'), '[]'::jsonb)) r
    where jsonb_typeof(r) = 'array'
      and lower(public.gas_cell_text(r -> 2)) = lower(p_emp)
      and public.gas_cell_text(r -> 12) in ('Approved', 'Pending')
      and public.gas_cell_text(r -> 6) <= p_day and public.gas_cell_text(r -> 7) >= p_day
  ) or public.scs_on_leave(p_emp, p_day);
$$;
revoke execute on function public.scs_leave_applied(text, text) from public, anon;

create or replace function public.gas_visitor_data(p_app text, p_token text, p_pin text default '')
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_tok text; v_en text; v_hash text; v_sheets jsonb; v_props jsonb;
begin
  if p_app is distinct from 'worker-attendance' then return jsonb_build_object('ok', false); end if;
  select max(case when key = 'VISITOR_TOKEN' then value end), max(case when key = 'VISITOR_ENABLED' then value end),
         max(case when key = 'VISITOR_PIN_HASH' then value end)
    into v_tok, v_en, v_hash
  from public.gas_props where app_key = p_app and scope = 'script';
  if coalesce(v_en, '') <> 'true' or coalesce(v_tok, '') = '' or coalesce(p_token, '') <> v_tok then
    perform pg_sleep(0.4);
    return jsonb_build_object('ok', false);
  end if;
  if coalesce(v_hash, '') <> '' and encode(extensions.digest('scs-visitor|' || coalesce(p_pin, ''), 'sha256'), 'hex') <> v_hash then
    if coalesce(p_pin, '') <> '' then perform pg_sleep(0.8); end if;
    return jsonb_build_object('ok', false, 'pin', true, 'props', jsonb_build_array(
      jsonb_build_object('scope', 'script', 'key', 'VISITOR_TOKEN', 'value', v_tok),
      jsonb_build_object('scope', 'script', 'key', 'VISITOR_ENABLED', 'value', 'true'),
      jsonb_build_object('scope', 'script', 'key', 'VISITOR_PIN_HASH', 'value', 'required')));
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'idx', idx, 'data', public.gas_sheet_data(app_key, name))), '[]'::jsonb) into v_sheets
  from public.gas_sheets where app_key = p_app;
  select coalesce(jsonb_agg(jsonb_build_object('scope', scope, 'key', key, 'value', value)), '[]'::jsonb) into v_props
  from public.gas_props where app_key = p_app and scope = 'script'
    and key !~* '(ADMIN_PIN|USER_PIN|SECRET|PASSWORD|API_?KEY|AUTO_BACKUP)';
  return jsonb_build_object('ok', true, 'sheets', v_sheets, 'props', v_props);
end $$;
revoke execute on function public.gas_visitor_data(text, text, text) from public;
grant execute on function public.gas_visitor_data(text, text, text) to anon, authenticated;

-- 21.2 হাজিরার রিমাইন্ডার: অফিস শুরুর সময় একবার, ১০ মিনিট পরেও না দিলে আরেকবার।
--      সেদিনের জন্য ছুটির আবেদন (Approved বা অপেক্ষায়) থাকলে যায় না। শুক্রবার/ছুটির দিনে যায় না।
create or replace function public.scs_attendance_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare d text; now_min int; wd int; v_in text; v_out text; in_min int; out_min int; hol text;
  rin public.notif_rules; rout public.notif_rules; n int := 0; c int; recs jsonb; settings jsonb; v_k text; v_second boolean;
begin
  d := to_char(now() at time zone 'Asia/Dhaka', 'YYYY-MM-DD');
  now_min := extract(hour from now() at time zone 'Asia/Dhaka')::int * 60 + extract(minute from now() at time zone 'Asia/Dhaka')::int;
  wd := extract(dow from now() at time zone 'Asia/Dhaka')::int;
  if wd = 5 then return 0; end if;
  settings := public.gas_sheet_data('attendance', 'Settings');
  select string_agg(case when lower(public.gas_cell_text(r -> 0)) = 'holidays' then public.gas_cell_text(r -> 1) end, ','),
         max(case when public.gas_cell_text(r -> 0) = 'officeInTime' then public.gas_cell_text(r -> 1, true) end),
         max(case when public.gas_cell_text(r -> 0) = 'officeOutTime' then public.gas_cell_text(r -> 1, true) end)
    into hol, v_in, v_out
  from jsonb_array_elements(coalesce(settings, '[]'::jsonb)) r;
  if position(d in coalesce(hol, '')) > 0 then return 0; end if;
  v_in := coalesce(nullif(v_in, ''), '09:00'); v_out := coalesce(nullif(v_out, ''), '17:00');
  in_min := public.scs_time_min(v_in); out_min := public.scs_time_min(v_out);
  select * into rin from public.notif_rules where event_key = 'attendance.clock_in_reminder';
  select * into rout from public.notif_rules where event_key = 'attendance.clock_out_reminder';
  if in_min is not null and coalesce(rin.enabled, true) then
    in_min := in_min + coalesce(nullif(rin.options ->> 'offset', '')::int, 0);
    v_k := null;
    if now_min >= in_min and now_min < in_min + 10 and not exists (select 1 from public.notif_sent where k = 'in:' || d) then v_k := 'in:' || d; v_second := false;
    elsif now_min >= in_min + 10 and now_min < in_min + 30 and not exists (select 1 from public.notif_sent where k = 'in2:' || d) then v_k := 'in2:' || d; v_second := true;
    end if;
    if v_k is not null then
      insert into public.notif_sent (k) values (v_k) on conflict do nothing;
      recs := public.gas_sheet_data('attendance', 'Attendance');
      create temp table if not exists scs_today_att (emp text, typ text) on commit drop;
      delete from scs_today_att;
      insert into scs_today_att select lower(public.gas_cell_text(r -> 1)), public.gas_cell_text(r -> 3)
        from jsonb_array_elements(coalesce(recs, '[]'::jsonb)) r where public.gas_cell_text(r -> 2) = d;
      insert into public.notifications (user_id, app_key, title, body, url)
      select p.id, 'attendance',
             case when v_second then 'Reminder: you have not clocked in yet ⏰ / এখনো হাজিরা দেননি' else 'Time to Clock IN ⏰ / হাজিরা দিন' end,
             case when v_second then 'Office started at ' || v_in || '. Please give your attendance now. / অফিস শুরু হয়েছে ' || v_in || '-এ। এখনই হাজিরা দিন।'
                  else 'Office starts at ' || v_in || '. Please give your attendance. / অফিস শুরু ' || v_in || '। হাজিরা দিন।' end,
             '/apps/attendance/'
      from public.profiles p
      where p.status = 'active' and p.is_employee and p.employee_id is not null
        and (p.is_super_admin or exists (select 1 from public.app_access a where a.user_id = p.id and a.app_key = 'attendance'))
        and not exists (select 1 from scs_today_att t where t.emp = lower(p.employee_id) and t.typ ilike 'clock in%')
        and not public.scs_leave_applied(p.employee_id, d)
        and not exists (select 1 from public.notif_prefs np where np.user_id = p.id and np.event_key = 'attendance.clock_in_reminder' and (not np.enabled or np.admin_off));
      get diagnostics c = row_count; n := n + c;
    end if;
  end if;
  if out_min is not null and coalesce(rout.enabled, true) then
    out_min := out_min + coalesce(nullif(rout.options ->> 'offset', '')::int, 0);
    if now_min >= out_min and now_min < out_min + 20 and not exists (select 1 from public.notif_sent where k = 'out:' || d) then
      insert into public.notif_sent (k) values ('out:' || d) on conflict do nothing;
      recs := public.gas_sheet_data('attendance', 'Attendance');
      create temp table if not exists scs_today_att (emp text, typ text) on commit drop;
      delete from scs_today_att;
      insert into scs_today_att select lower(public.gas_cell_text(r -> 1)), public.gas_cell_text(r -> 3)
        from jsonb_array_elements(coalesce(recs, '[]'::jsonb)) r where public.gas_cell_text(r -> 2) = d;
      insert into public.notifications (user_id, app_key, title, body, url)
      select p.id, 'attendance', 'Time to Clock OUT 🏁 / ক্লক আউট করুন',
             'Office ends at ' || v_out || '. Do not forget to Clock OUT. / অফিস শেষ ' || v_out || '। ক্লক আউট দিতে ভুলবেন না।', '/apps/attendance/'
      from public.profiles p
      where p.status = 'active' and p.is_employee and p.employee_id is not null
        and (p.is_super_admin or exists (select 1 from public.app_access a where a.user_id = p.id and a.app_key = 'attendance'))
        and exists (select 1 from scs_today_att t where t.emp = lower(p.employee_id) and t.typ ilike 'clock in%')
        and not exists (select 1 from scs_today_att t where t.emp = lower(p.employee_id) and t.typ ilike 'clock out%')
        and not exists (select 1 from public.notif_prefs np where np.user_id = p.id and np.event_key = 'attendance.clock_out_reminder' and (not np.enabled or np.admin_off));
      get diagnostics c = row_count; n := n + c;
    end if;
  end if;
  delete from public.notif_sent where at < now() - interval '10 days';
  if n > 0 then perform public.scs_push_kick(); end if;
  return n;
end $$;
revoke execute on function public.scs_attendance_reminders() from public, anon;

-- 21.3 কাজের নোটিফিকেশন (ছুটি/খরচ অনুমোদন ইত্যাদি): "এখনই খুলুন" / "পরে মনে করিয়ে দিন"
alter table public.notifications add column if not exists task jsonb;
create table if not exists public.notif_snooze (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  notif_id   bigint,
  app_key    text not null default 'core',
  title      text not null,
  url        text not null default '/',
  task       jsonb,
  due_at     timestamptz not null,
  auto       boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notif_snooze_due on public.notif_snooze (due_at);
alter table public.notif_snooze enable row level security;
drop policy if exists scs_ns_read on public.notif_snooze;
create policy scs_ns_read on public.notif_snooze for select to authenticated using (user_id = auth.uid());

-- কাজটা এখনো বাকি কি না (শিটে খুঁজে দেখা যায় এমন হলে দেখে; না গেলে "বাকি" ধরে)
create or replace function public.scs_task_pending(p_app text, p_task jsonb) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare kc int; sc int; st text;
begin
  if p_task is null or coalesce(p_task ->> 'sheet', '') = '' or coalesce(p_task ->> 'key', '') = '' then return true; end if;
  kc := coalesce((p_task ->> 'key_col')::int, 0); sc := coalesce((p_task ->> 'status_col')::int, -1);
  select public.gas_cell_text(r -> sc) into st
  from jsonb_array_elements(coalesce(public.gas_sheet_data(p_app, p_task ->> 'sheet'), '[]'::jsonb)) r
  where jsonb_typeof(r) = 'array' and public.gas_cell_text(r -> kc) = p_task ->> 'key' limit 1;
  if not found then return false; end if;            -- মুছে ফেলা হয়েছে
  if sc < 0 then return true; end if;
  return coalesce(st, '') = coalesce(p_task ->> 'pending', 'Pending');
end $$;
revoke execute on function public.scs_task_pending(text, jsonb) from public, anon, authenticated;

drop function if exists public.scs_app_notify(text, text, text, text, text, uuid);
create or replace function public.scs_app_notify(p_app text, p_event text, p_title text, p_body text, p_url text,
                                                 p_target uuid default null, p_task jsonb default null)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.has_app(p_app) then raise exception 'No access to this app'; end if;
  if split_part(p_event, '.', 1) <> p_app then p_event := p_app || '.' || p_event; end if;
  n := public.scs_notify_event(p_event, left(coalesce(p_title, ''), 200), left(coalesce(p_body, ''), 500), coalesce(nullif(p_url, ''), '/apps/' || p_app || '/'), p_target, auth.uid());
  if n > 0 and p_task is not null then
    update public.notifications set task = p_task where created_at = now() and app_key = p_app and task is null and title = left(coalesce(p_title, ''), 200);
    -- কাজটা শিটে খুঁজে দেখা যায় এমন হলে: ৩ ঘণ্টা পরেও বাকি থাকলে নিজে থেকে একবার ভদ্র রিমাইন্ডার
    if coalesce(p_task ->> 'sheet', '') <> '' then
      insert into public.notif_snooze (user_id, notif_id, app_key, title, url, task, due_at, auto)
      select user_id, id, app_key, title, url, task, now() + interval '3 hours', true
      from public.notifications where created_at = now() and app_key = p_app and task is not null and title = left(coalesce(p_title, ''), 200);
    end if;
  end if;
  return n;
end $$;
revoke execute on function public.scs_app_notify(text, text, text, text, text, uuid, jsonb) from public, anon;

-- "পরে মনে করিয়ে দিন" (মিনিট: ১৫ / ৬০ / ১৮০ / কাল সকাল ইত্যাদি)
create or replace function public.scs_notif_snooze(p_id bigint, p_minutes int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n public.notifications; due timestamptz;
begin
  select * into n from public.notifications where id = p_id and user_id = auth.uid();
  if not found then raise exception 'Notification not found'; end if;
  due := now() + make_interval(mins => greatest(5, least(coalesce(p_minutes, 60), 10080)));
  delete from public.notif_snooze where user_id = auth.uid() and notif_id = p_id;
  insert into public.notif_snooze (user_id, notif_id, app_key, title, url, task, due_at)
  values (auth.uid(), p_id, n.app_key, regexp_replace(n.title, '^🙏 [^·]*· ', ''), n.url, coalesce(n.task, '{}'::jsonb), due);
  update public.notifications set read_at = coalesce(read_at, now()) where id = p_id;
  return jsonb_build_object('ok', true, 'due_at', due);
end $$;
revoke execute on function public.scs_notif_snooze(bigint, int) from public, anon;

-- সময় হলে: কাজ এখনো বাকি থাকলে ভদ্র রিমাইন্ডার (শেষ হয়ে গেলে কিছু যায় না)
create or replace function public.scs_notif_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare r public.notif_snooze; n int := 0; what text;
begin
  for r in select * from public.notif_snooze where due_at <= now() order by id limit 300 loop
    if public.scs_task_pending(r.app_key, r.task) then
      what := coalesce(nullif(r.task ->> 'what', ''), r.title);
      insert into public.notifications (user_id, app_key, title, body, url, task)
      values (r.user_id, r.app_key, '🙏 Friendly reminder · ' || r.title,
        'This is still waiting for you: ' || what || '. Please open it and approve when you have a moment — thank you! / এটা এখনো আপনার অপেক্ষায় আছে। সময় পেলে একটু খুলে অনুমোদন করে দিন — ধন্যবাদ!',
        r.url, r.task);
      n := n + 1;
    end if;
    delete from public.notif_snooze where id = r.id;
  end loop;
  if n > 0 then perform public.scs_push_kick(); end if;
  return n;
end $$;
revoke execute on function public.scs_notif_reminders() from public, anon, authenticated;

insert into public.notif_rules (event_key, app_key, label, label_bn, enabled, audience, options, sort_order) values
  ('chemical-order.order_changed', 'chemical-order', 'Order edited / deleted (to app admins)', 'অর্ডার এডিট / ডিলিট (অ্যাপের Admin কে)', true, 'app_admins', '{}', 11)
on conflict (event_key) do update set app_key = excluded.app_key, label = excluded.label, label_bn = excluded.label_bn, sort_order = excluded.sort_order;

-- 21.4 ব্যাকআপ · রিস্টোর · রিসেট — সব অ্যাপে একই ব্যবস্থা (scope = অ্যাপের key, অথবা '*' = সব অ্যাপ + সিস্টেম)
--  অটো ব্যাকআপ: sys_settings 'bk:<scope>' = { on, n, unit (m/h/d), skip (পরিবর্তন না থাকলে বাদ), keep, ... }
--  প্রতি মিনিটে scs_backup_tick() দেখে কোনটার সময় হয়েছে -> Edge Function (scs-api, fn=backup_drive)
--  টুকরো টুকরো করে Google Drive এ পাঠায় (ফাইল যত বড়ই হোক)
create table if not exists public.sys_backup_runs (
  id     bigint generated always as identity primary key,
  scope  text not null,
  at     timestamptz not null default now(),
  kind   text not null default 'auto',
  ok     boolean,
  file   text,
  size   bigint,
  error  text,
  actor  uuid
);
create index if not exists sys_backup_runs_scope on public.sys_backup_runs (scope, id desc);
alter table public.sys_backup_runs enable row level security;
drop policy if exists scs_bkr_read on public.sys_backup_runs;
create policy scs_bkr_read on public.sys_backup_runs for select to authenticated
  using (public.is_super_admin() or (scope <> '*' and public.has_app(scope, 'admin')));

create or replace function public.scs_bk_can(p_scope text) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is null or public.is_super_admin() or (coalesce(p_scope, '*') <> '*' and public.has_app(p_scope, 'admin'));
$$;

-- ডাটা শেষ কখন বদলেছে (এটা না বদলালে "পরিবর্তন না থাকলে ব্যাকআপ নয়")
create or replace function public.scs_backup_sig(p_scope text) returns text
language sql stable security definer set search_path = public as $$
  select case when coalesce(p_scope, '*') = '*' then
      coalesce((select max(id)::text from public.audit_log), '0') || '|' || coalesce((select max(updated_at)::text from public.gas_versions), '') || '|' ||
      coalesce((select count(*) || ':' || coalesce(max(updated_at)::text, '') from public.gas_files), '')
    else
      coalesce((select count(*) || ':' || coalesce(max(updated_at)::text, '') from public.gas_versions where app_key = p_scope), '') || '|' ||
      coalesce((select count(*) || ':' || coalesce(max(updated_at)::text, '') from public.gas_files where app_key = p_scope), '') || '|' ||
      coalesce((select count(*) || ':' || coalesce(max(updated_at)::text, '') from public.gas_props where app_key = p_scope and scope = 'script'), '')
  end;
$$;
revoke execute on function public.scs_backup_sig(text) from public, anon;

create or replace function public.scs_backup_info(p_scope text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cfg jsonb; drv jsonb; mk jsonb; runs jsonb; sheets jsonb;
begin
  if not public.scs_bk_can(p_scope) then raise exception 'Admin access required for this app'; end if;
  select value into cfg from public.sys_settings where key = 'bk:' || p_scope;
  select value into drv from public.sys_settings where key = 'backup';
  select value into mk from public.sys_settings where key = 'bkmark:' || p_scope;
  select coalesce(jsonb_agg(x order by x.id desc), '[]'::jsonb) into runs from (
    select id, at, kind, ok, file, size, error from public.sys_backup_runs where scope = p_scope order by id desc limit 12) x;
  if p_scope <> '*' then
    select coalesce(jsonb_agg(jsonb_build_object('name', name, 'rows', case when chunks is null then jsonb_array_length(data) else -1 end) order by idx, name), '[]'::jsonb)
      into sheets from public.gas_sheets where app_key = p_scope;
  end if;
  return jsonb_build_object('cfg', coalesce(cfg, '{}'::jsonb), 'sig', public.scs_backup_sig(p_scope), 'mark', mk, 'runs', runs, 'sheets', coalesce(sheets, '[]'::jsonb),
    'drive', coalesce(drv ->> 'scriptUrl', '') <> '' and coalesce(drv ->> 'folderId', '') <> '', 'driveFolder', coalesce(drv ->> 'folderUrl', ''),
    'now', now(), 'super', public.is_super_admin());
end $$;
revoke execute on function public.scs_backup_info(text) from public, anon;

create or replace function public.scs_backup_cfg_save(p_scope text, p_cfg jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cur jsonb; n int; u text;
begin
  if not public.scs_bk_can(p_scope) or auth.uid() is null then raise exception 'Admin access required for this app'; end if;
  select value into cur from public.sys_settings where key = 'bk:' || p_scope;
  u := coalesce(p_cfg ->> 'unit', 'd'); if u not in ('m', 'h', 'd') then u := 'd'; end if;
  n := greatest(1, least(coalesce(nullif(p_cfg ->> 'n', '')::int, 1), case u when 'm' then 1440 when 'h' then 720 else 365 end));
  if u = 'm' and n < 5 then n := 5; end if;      -- সর্বনিম্ন ৫ মিনিট
  cur := coalesce(cur, '{}'::jsonb) || jsonb_build_object('on', coalesce((p_cfg ->> 'on')::boolean, false), 'n', n, 'unit', u,
    'skip', coalesce((p_cfg ->> 'skip')::boolean, true), 'keep', greatest(0, least(coalesce(nullif(p_cfg ->> 'keep', '')::int, 30), 1000)));
  insert into public.sys_settings (key, value, updated_at, updated_by) values ('bk:' || p_scope, cur, now(), auth.uid())
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by;
  return cur;
end $$;
revoke execute on function public.scs_backup_cfg_save(text, jsonb) from public, anon;

-- ব্রাউজারে লাইফটাইম ব্যাকআপ পুরো ডাউনলোড হলে: রিসেটের অনুমতি ১০ মিনিট (তার মধ্যে ডাটা না বদলালে)
create or replace function public.scs_backup_mark(p_scope text, p_kind text, p_file text, p_size bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m jsonb;
begin
  if not public.scs_bk_can(p_scope) or auth.uid() is null then raise exception 'Admin access required for this app'; end if;
  insert into public.sys_backup_runs (scope, kind, ok, file, size, actor) values (p_scope, coalesce(p_kind, 'download'), true, p_file, p_size, auth.uid());
  m := jsonb_build_object('at', now(), 'sig', public.scs_backup_sig(p_scope), 'by', auth.uid(), 'file', p_file);
  insert into public.sys_settings (key, value, updated_at, updated_by) values ('bkmark:' || p_scope, m, now(), auth.uid())
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by;
  if p_scope = '*' then
    insert into public.sys_settings (key, value, updated_at, updated_by) values ('last_full_backup', to_jsonb(now()), now(), auth.uid())
    on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by;
  end if;
  return m;
end $$;
revoke execute on function public.scs_backup_mark(text, text, text, bigint) from public, anon;

-- সব অ্যাপের ব্যাকআপে টেবিলগুলো (অ্যাপের শিট বাদে — সেগুলো অ্যাপ ধরে আলাদা আসে)
create or replace function public.scs_backup_tables() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; out jsonb := '[]'::jsonb; c bigint;
begin
  if auth.uid() is not null and not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  for r in select tablename from pg_tables where schemaname = 'public'
      and tablename <> all (public.scs_backup_excluded() || array['gas_sheets', 'gas_chunks', 'gas_props', 'gas_files', 'gas_versions', 'gas_locks', 'notif_snooze', 'sys_backup_runs'])
      order by tablename loop
    execute format('select count(*) from public.%I', r.tablename) into c;
    out := out || jsonb_build_array(jsonb_build_object('t', r.tablename, 'n', c));
  end loop;
  return out;
end $$;
revoke execute on function public.scs_backup_tables() from public, anon;
create or replace function public.scs_backup_table_page(p_table text, p_offset int, p_limit int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if auth.uid() is not null and not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  if not exists (select 1 from jsonb_array_elements(public.scs_backup_tables()) x where x ->> 't' = p_table) then raise exception 'Not a backup table: %', p_table; end if;
  execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from (select * from public.%I order by 1 offset $1 limit $2) t', p_table)
    into v using greatest(0, p_offset), least(greatest(1, p_limit), 5000);
  return v;
end $$;
revoke execute on function public.scs_backup_table_page(text, int, int) from public, anon;

-- রিস্টোর: একটা শিট বসানো (টুকরো বা পুরো ডাটা) — ভার্সন বাড়ে, খোলা অ্যাপ নিজে থেকে নতুন ডাটা নেয়
create or replace function public.gas_restore_sheet(p_app text, p_sheet jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare ch text[]; v bigint; nm text := p_sheet ->> 'name';
begin
  if not public.scs_bk_can(p_app) or p_app = '*' then raise exception 'Admin access required for this app'; end if;
  if coalesce(nm, '') = '' then raise exception 'Sheet name missing'; end if;
  if jsonb_typeof(p_sheet -> 'chunks') = 'array' then
    ch := array(select jsonb_array_elements_text(p_sheet -> 'chunks'));
    if exists (select 1 from unnest(ch) as x(hh) where not exists (select 1 from public.gas_chunks g where g.app_key = p_app and g.name = nm and g.h = x.hh)) then
      raise exception 'A part of sheet % did not upload — try again', nm;
    end if;
  end if;
  insert into public.gas_sheets (app_key, name, idx, data, meta, version, updated_by, chunks)
  values (p_app, nm, coalesce((p_sheet ->> 'idx')::int, 0), case when ch is null then coalesce(p_sheet -> 'data', '[]'::jsonb) else '[]'::jsonb end,
          coalesce(p_sheet -> 'meta', '{}'::jsonb), 1, auth.uid(), ch)
  on conflict (app_key, name) do update set data = excluded.data, chunks = excluded.chunks, meta = excluded.meta, idx = excluded.idx,
    version = public.gas_sheets.version + 1, updated_at = now(), updated_by = excluded.updated_by
  returning version into v;
  perform public.gas_chunks_gc(p_app, nm);
  insert into public.gas_versions (app_key, name, version, updated_at, updated_by) values (p_app, nm, v, now(), auth.uid())
  on conflict (app_key, name) do update set version = excluded.version, updated_at = now(), updated_by = excluded.updated_by;
  return v;
end $$;
revoke execute on function public.gas_restore_sheet(text, jsonb) from public, anon;

-- রিস্টোর শেষ: (সব রিস্টোরে) ব্যাকআপে নেই এমন শিট মোছা, সেটিং বসানো (পিন/গোপন কী বদলায় না), লগ
create or replace function public.gas_restore_finish(p_app text, p_names text[], p_full boolean, p_props jsonb, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p jsonb; nd int := 0; np int := 0; sec text := '(pin|pass|secret|token|api_?key|apikey|hash|otp)';
begin
  if not public.scs_bk_can(p_app) or p_app = '*' then raise exception 'Admin access required for this app'; end if;
  if p_full then
    update public.gas_versions set version = version + 1, updated_at = now() where app_key = p_app and name <> all (coalesce(p_names, '{}'::text[])) and name <> '#props';
    delete from public.gas_chunks where app_key = p_app and name <> all (coalesce(p_names, '{}'::text[]));
    delete from public.gas_sheets where app_key = p_app and name <> all (coalesce(p_names, '{}'::text[]));
    get diagnostics nd = row_count;
  end if;
  if jsonb_typeof(p_props) = 'array' then
    if p_full then delete from public.gas_props where app_key = p_app and scope = 'script' and key !~* sec; end if;
    for p in select * from jsonb_array_elements(p_props) loop
      continue when coalesce(p ->> 'key', '') = '' or (p ->> 'key') ~* sec;
      insert into public.gas_props (app_key, scope, key, value, updated_at, updated_by) values (p_app, 'script', p ->> 'key', p ->> 'value', now(), auth.uid())
      on conflict (app_key, scope, key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by;
      np := np + 1;
    end loop;
    insert into public.gas_versions (app_key, name, version, updated_at, updated_by) values (p_app, '#props', 1, now(), auth.uid())
    on conflict (app_key, name) do update set version = public.gas_versions.version + 1, updated_at = now(), updated_by = auth.uid();
  end if;
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, actor_id, actor_email, actor_name)
  select p_app, 'backup', 'Backup', 'RESTORE', 'Edit', null, jsonb_build_object('note', left(coalesce(p_note, ''), 300), 'sheets', coalesce(array_length(p_names, 1), 0), 'settings', np, 'full', p_full),
         auth.uid(), pr.email, pr.full_name from public.profiles pr where pr.id = auth.uid();
  insert into public.sys_backup_runs (scope, kind, ok, file, actor) values (p_app, 'restore', true, left(coalesce(p_note, ''), 200), auth.uid());
  return jsonb_build_object('ok', true, 'dropped', nd, 'settings', np);
end $$;
revoke execute on function public.gas_restore_finish(text, text[], boolean, jsonb, text) from public, anon;

-- একটা অ্যাপের রিসেট: Admin + অ্যাপের Admin পিন + "RESET" লেখা + গত ১০ মিনিটে লাইফটাইম ব্যাকআপ (তারপর ডাটা বদলায়নি)
create or replace function public.scs_app_reset(p_app text, p_pin text, p_phrase text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare mk jsonb; pin text; paths jsonb; ns int; sec text := '(pin|pass|secret|token|api_?key|apikey|hash|otp)';
begin
  if p_app = '*' or not public.scs_bk_can(p_app) or auth.uid() is null then raise exception 'Admin access required for this app'; end if;
  if coalesce(p_phrase, '') <> 'RESET' then raise exception 'Type RESET to confirm. / নিশ্চিত করতে RESET লিখুন।'; end if;
  select value into mk from public.sys_settings where key = 'bkmark:' || p_app;
  if mk is null or (mk ->> 'at')::timestamptz < now() - interval '10 minutes' then
    raise exception 'Reset expired: take a LIFETIME backup again (reset is open for 10 minutes after it). / রিসেটের সময় শেষ: আবার লাইফটাইম ব্যাকআপ নিন (ব্যাকআপের পর ১০ মিনিট রিসেট করা যায়)।';
  end if;
  -- শিট আর ফাইল বদলেছে কি না (সেটিং/অনলাইন-অবস্থার ছোট লেখা ধরা হয় না)
  if split_part(coalesce(mk ->> 'sig', ''), '|', 1) || '|' || split_part(coalesce(mk ->> 'sig', ''), '|', 2)
     <> split_part(public.scs_backup_sig(p_app), '|', 1) || '|' || split_part(public.scs_backup_sig(p_app), '|', 2) then
    raise exception 'Data changed after the backup — take the backup again. / ব্যাকআপের পর ডাটা বদলেছে — আবার ব্যাকআপ নিন।';
  end if;
  select ap.pin into pin from public.app_pins ap where ap.app_key = p_app;
  if coalesce(pin, '') = '' then raise exception 'Set this app''s admin PIN first (Admin Console > Apps & admin PINs). / আগে Admin Console এ অ্যাপের অ্যাডমিন পিন দিন।'; end if;
  if coalesce(p_pin, '') <> pin then perform pg_sleep(0.8); raise exception 'Wrong PIN. / পিন ভুল।'; end if;

  select coalesce(jsonb_agg(path), '[]'::jsonb) into paths from public.gas_files where app_key = p_app and coalesce(path, '') <> '';
  update public.gas_versions set version = version + 1, updated_at = now(), updated_by = auth.uid() where app_key = p_app;
  delete from public.gas_chunks where app_key = p_app;
  delete from public.gas_sheets where app_key = p_app;
  get diagnostics ns = row_count;
  delete from public.gas_props where app_key = p_app and key !~* sec;
  delete from public.gas_files where app_key = p_app;
  delete from public.sys_settings where key = 'bkmark:' || p_app;
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, actor_id, actor_email, actor_name)
  select p_app, 'backup', 'Backup', 'FULL RESET', 'Delete', jsonb_build_object('sheets', ns, 'files', jsonb_array_length(paths)), null, auth.uid(), pr.email, pr.full_name
  from public.profiles pr where pr.id = auth.uid();
  insert into public.sys_backup_runs (scope, kind, ok, file, actor) values (p_app, 'reset', true, ns || ' sheets', auth.uid());
  return jsonb_build_object('ok', true, 'sheets', ns, 'paths', paths);
end $$;
revoke execute on function public.scs_app_reset(text, text, text) from public, anon;

-- সব অ্যাপের রিসেট: আগের মতো ইমেইল কোড + লেখা, কিন্তু ব্যাকআপের পর ১০ মিনিটের মধ্যে (আর টুকরোও মোছে)
create or replace function public.scs_reset_all(p_code text, p_phrase text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s text; j jsonb; last_bk timestamptz; t text; n int; res jsonb := '{}'::jsonb;
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  if coalesce(p_phrase, '') <> 'ERASE ALL DATA' then raise exception 'Type the confirmation text exactly: ERASE ALL DATA'; end if;
  select (value #>> '{}')::timestamptz into last_bk from public.sys_settings where key = 'last_full_backup';
  if last_bk is null or last_bk < now() - interval '10 minutes' then
    raise exception 'Reset expired: take a LIFETIME backup again (reset is open for 10 minutes after it). / রিসেটের সময় শেষ: আবার লাইফটাইম ব্যাকআপ নিন (ব্যাকআপের পর ১০ মিনিট)।';
  end if;
  select value into s from public.sys_secrets where key = 'reset_code' for update;
  if s is null then raise exception 'Request the email code first. / আগে ইমেইলে কোড নিন।'; end if;
  j := s::jsonb;
  if (j ->> 'exp')::bigint < (extract(epoch from now()) * 1000)::bigint then
    delete from public.sys_secrets where key = 'reset_code';
    raise exception 'The code has expired. Request a new one. / কোডের মেয়াদ শেষ, নতুন কোড নিন।';
  end if;
  if coalesce((j ->> 'tries')::int, 0) >= 5 then
    delete from public.sys_secrets where key = 'reset_code';
    raise exception 'Too many wrong codes. Request a new one. / অনেকবার ভুল কোড, নতুন কোড নিন।';
  end if;
  if encode(extensions.digest('scs-reset|' || coalesce(trim(p_code), ''), 'sha256'), 'hex') <> j ->> 'hash' then
    update public.sys_secrets set value = jsonb_set(j, '{tries}', to_jsonb(coalesce((j ->> 'tries')::int, 0) + 1))::text where key = 'reset_code';
    return jsonb_build_object('ok', false, 'error', 'Wrong code. / ভুল কোড।');
  end if;
  delete from public.sys_secrets where key = 'reset_code';
  perform set_config('scs.restoring', '1', true);
  update public.gas_versions set version = version + 1, updated_at = now();
  foreach t in array array['gas_chunks', 'gas_sheets', 'gas_props', 'gas_files', 'gas_locks',
    'chem_orders', 'chem_products', 'chem_sellers', 'chem_settings', 'att_records', 'att_employees', 'att_settings', 'att_monthly_summary',
    'mr_month_data', 'mr_settings', 'leave_applications', 'leave_employees', 'leave_settings', 'leave_signatures', 'visit_entries',
    'notifications', 'notif_sent', 'notif_snooze'] loop
    if to_regclass('public.' || t) is not null then
      if t = 'gas_props' then execute 'delete from public.gas_props where key !~* ''(pin|pass|secret|token|api_?key|apikey|hash|otp)''';
      else execute format('delete from public.%I where true', t); end if;
      get diagnostics n = row_count;
      res := res || jsonb_build_object(t, n);
    end if;
  end loop;
  perform set_config('scs.restoring', '0', true);
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, changed_fields, actor_id, actor_email, actor_name)
  select 'core', 'all', 'System', 'FULL RESET', 'Delete', res, null, null, auth.uid(), p.email, p.full_name from public.profiles p where p.id = auth.uid();
  delete from public.sys_settings where key in ('last_full_backup', 'bkmark:*');
  insert into public.sys_backup_runs (scope, kind, ok, file, actor) values ('*', 'reset', true, 'all apps', auth.uid());
  return jsonb_build_object('ok', true, 'deleted', res);
end $$;
revoke execute on function public.scs_reset_all(text, text) from public, anon;

-- Google Drive এ পাঠানো (Edge Function কে ডাকা) — একটা scope এর জন্য
create or replace function public.scs_backup_dispatch(p_scope text, p_kind text) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare api jsonb; k text; rid bigint;
begin
  select value into api from public.sys_settings where key = 'api';
  if coalesce(api ->> 'url', '') = '' then raise exception 'Open SCS Management once as Super Admin (it saves the server address), then try again.'; end if;
  select value into k from public.sys_secrets where key = 'cron_key';
  select net.http_post(url := (api ->> 'url') || '?fn=backup_drive',
    body := jsonb_build_object('cronKey', coalesce(k, ''), 'scope', p_scope, 'kind', coalesce(p_kind, 'auto')),
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', coalesce(api ->> 'anon', ''))
               || case when coalesce(api ->> 'anon', '') like 'eyJ%' then jsonb_build_object('Authorization', 'Bearer ' || (api ->> 'anon')) else '{}'::jsonb end,
    timeout_milliseconds := 5000) into rid;
  return rid;
end $$;
revoke execute on function public.scs_backup_dispatch(text, text) from public, anon, authenticated;

create or replace function public.scs_backup_drive_now(p_scope text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare drv jsonb;
begin
  if not public.scs_bk_can(p_scope) or auth.uid() is null then raise exception 'Admin access required for this app'; end if;
  select value into drv from public.sys_settings where key = 'backup';
  if coalesce(drv ->> 'scriptUrl', '') = '' or coalesce(drv ->> 'folderId', '') = '' then
    raise exception 'Google Drive is not connected yet (Super Admin: Admin Console > Backup > Google Drive connection). / Google Drive এখনো যুক্ত হয়নি।';
  end if;
  return jsonb_build_object('request', public.scs_backup_dispatch(p_scope, 'manual'));
end $$;
revoke execute on function public.scs_backup_drive_now(text) from public, anon;

-- প্রতি মিনিটে: কোন অ্যাপের অটো ব্যাকআপের সময় হয়েছে (পরিবর্তন না থাকলে, "skip" চালু থাকলে, বাদ)
create or replace function public.scs_backup_tick() returns int
language plpgsql security definer set search_path = public, extensions as $$
declare r record; c jsonb; every interval; sg text; n int := 0; drv jsonb;
begin
  select value into drv from public.sys_settings where key = 'backup';
  if coalesce(drv ->> 'scriptUrl', '') = '' or coalesce(drv ->> 'folderId', '') = '' then return 0; end if;
  for r in select key, value from public.sys_settings where key like 'bk:%' loop
    c := r.value;
    continue when not coalesce((c ->> 'on')::boolean, false);
    every := case c ->> 'unit' when 'm' then make_interval(mins => greatest(5, coalesce((c ->> 'n')::int, 60)))
                               when 'h' then make_interval(hours => greatest(1, coalesce((c ->> 'n')::int, 1)))
                               else make_interval(days => greatest(1, coalesce((c ->> 'n')::int, 1))) end;
    continue when (c ->> 'last_try') is not null and (c ->> 'last_try')::timestamptz + every - interval '20 seconds' > now();
    sg := public.scs_backup_sig(substr(r.key, 4));
    if coalesce((c ->> 'skip')::boolean, true) and sg = coalesce(c ->> 'last_sig', '') then
      update public.sys_settings set value = value || jsonb_build_object('last_try', now(), 'last_skip', now()) where key = r.key;
      continue;
    end if;
    begin
      perform public.scs_backup_dispatch(substr(r.key, 4), 'auto');
      update public.sys_settings set value = value || jsonb_build_object('last_try', now()) where key = r.key;
      n := n + 1;
    exception when others then
      update public.sys_settings set value = value || jsonb_build_object('last_try', now(), 'last_err', sqlerrm) where key = r.key;
    end;
  end loop;
  return n;
end $$;
revoke execute on function public.scs_backup_tick() from public, anon, authenticated;

-- পুরনো "সব অ্যাপ" অটো ব্যাকআপ (একটা বিশাল JSON) বন্ধ করে নতুন ব্যবস্থায় আনা; প্রতি মিনিটের কাজ চালু
do $$
declare c jsonb; iv text;
begin
  select value into c from public.sys_settings where key = 'backup';
  iv := coalesce(c ->> 'interval', 'off');
  if iv <> 'off' and not exists (select 1 from public.sys_settings where key = 'bk:*') then
    insert into public.sys_settings (key, value) values ('bk:*', jsonb_build_object('on', true, 'skip', true,
      'keep', coalesce(nullif(c ->> 'keep', '')::int, 30),
      'n', case iv when '1m' then 5 when '5m' then 5 when '15m' then 15 when '30m' then 30 when '6h' then 6 when '12h' then 12 when '1w' then 7 else 1 end,
      'unit', case when iv like '%m' then 'm' when iv like '%h' then 'h' else 'd' end));
  end if;
  begin perform cron.unschedule('scs-backup'); exception when others then null; end;
  begin perform cron.unschedule('scs-every-minute'); exception when others then null; end;
  begin
    perform cron.schedule('scs-every-minute', '* * * * *', 'select public.scs_backup_tick(); select public.scs_notif_reminders();');
  exception when others then raise notice 'Every-minute job not scheduled (enable pg_cron): %', sqlerrm;
  end;
end $$;

create or replace function public.scs_backup_excluded() returns text[]
language sql immutable as $$
  select array['sys_secrets','chem_secrets','password_reset_codes','sms_codes','push_subscriptions','notifications','sys_backup_log','notif_sent','gas_locks','notif_snooze','sys_backup_runs'];
$$;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 15; $$;

-- =====================================================================
--  22. v16: অটো কালেকশন — অ্যাপ থেকে অ্যাপে লেখার অনুমতি
--   Projects -> Collection (প্রজেক্টের কালেকশন "Project Bill / One-time Project Collection" এ যায়)
--   Collection -> Projects (Collection এ টাকা এডিট করলে প্রজেক্টেও বদলায়)
--   Monthly Report -> Collection (কেমিক্যাল সেলসের কালেকশন "Chemical Sales Collection" এ যায়)
-- =====================================================================
insert into public.gas_links (from_app, to_app, can_write, note) values
  ('projects',       'collection', true, 'Project collections go to SCS Collection automatically'),
  ('collection',     'projects',   true, 'Amount edits in SCS Collection update the project collection'),
  ('monthly-report', 'collection', true, 'Chemical sales collections go to SCS Collection automatically')
on conflict (from_app, to_app) do update set can_write = excluded.can_write, note = excluded.note;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 16; $$;

-- =====================================================================
--  23. v17: সব অ্যাপ একসাথে রিসেট (অ্যাকাউন্টের পাসওয়ার্ড দিয়ে) · অ্যাক্টিভিটি লগ থেকে ফেরানো ·
--      সংবেদনশীল লগ শুধু Admin দেখে · পুরনো লগ নিজে থেকে মোছা
-- =====================================================================

-- সব অ্যাপের ডাটা মোছার আসল কাজ (ভেতরের, সরাসরি ডাকা যায় না)
create or replace function public.scs_reset_all_do() returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare t text; n int; res jsonb := '{}'::jsonb;
begin
  perform set_config('scs.restoring', '1', true);
  update public.gas_versions set version = version + 1, updated_at = now();
  foreach t in array array['gas_chunks', 'gas_sheets', 'gas_props', 'gas_files', 'gas_locks',
    'chem_orders', 'chem_products', 'chem_sellers', 'chem_settings', 'att_records', 'att_employees', 'att_settings', 'att_monthly_summary',
    'mr_month_data', 'mr_settings', 'leave_applications', 'leave_employees', 'leave_settings', 'leave_signatures', 'visit_entries',
    'notifications', 'notif_sent', 'notif_snooze'] loop
    if to_regclass('public.' || t) is not null then
      if t = 'gas_props' then execute 'delete from public.gas_props where key !~* ''(pin|pass|secret|token|api_?key|apikey|hash|otp)''';
      else execute format('delete from public.%I where true', t); end if;
      get diagnostics n = row_count;
      res := res || jsonb_build_object(t, n);
    end if;
  end loop;
  perform set_config('scs.restoring', '0', true);
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, changed_fields, actor_id, actor_email, actor_name)
  select 'core', 'all', 'System', 'FULL RESET', 'Delete', res, null, null, auth.uid(), p.email, p.full_name from public.profiles p where p.id = auth.uid();
  delete from public.sys_settings where key = 'last_full_backup' or key like 'bkmark:%';
  insert into public.sys_backup_runs (scope, kind, ok, file, actor) values ('*', 'reset', true, 'all apps', auth.uid());
  return jsonb_build_object('ok', true, 'deleted', res);
end $$;
revoke execute on function public.scs_reset_all_do() from public, anon, authenticated;

-- সব অ্যাপ রিসেট: Super Admin + নিজের অ্যাকাউন্টের পাসওয়ার্ড + "ERASE ALL DATA" + ১০ মিনিটের মধ্যে নেওয়া লাইফটাইম ব্যাকআপ
-- (ইমেইল সেটআপ লাগে না)
create or replace function public.scs_reset_all_pw(p_password text, p_phrase text) returns jsonb
language plpgsql security definer set search_path = public, extensions, auth as $$
declare enc text; last_bk timestamptz; k text := 'resetpw:' || coalesce(auth.uid()::text, ''); tries int;
begin
  if not public.is_super_admin() then raise exception 'Only the Super Admin can reset all apps. / শুধু Super Admin সব অ্যাপ রিসেট করতে পারেন।'; end if;
  if coalesce(p_phrase, '') <> 'ERASE ALL DATA' then raise exception 'Type exactly: ERASE ALL DATA / ঠিক এভাবে লিখুন: ERASE ALL DATA'; end if;
  select (value #>> '{}')::timestamptz into last_bk from public.sys_settings where key = 'last_full_backup';
  if last_bk is null or last_bk < now() - interval '10 minutes' then
    raise exception 'Take the full backup first (reset stays open 10 minutes after it). / আগে পুরো ব্যাকআপ নিন (ব্যাকআপের পর ১০ মিনিট রিসেট করা যায়)।';
  end if;
  select coalesce((value #>> '{}')::int, 0) into tries from public.sys_settings where key = k;
  if coalesce(tries, 0) >= 5 then raise exception 'Too many wrong passwords. Take the backup again and retry. / অনেকবার ভুল পাসওয়ার্ড — আবার ব্যাকআপ নিয়ে চেষ্টা করুন।'; end if;
  select encrypted_password into enc from auth.users where id = auth.uid();
  if enc is null or enc = '' or extensions.crypt(coalesce(p_password, ''), enc) <> enc then
    insert into public.sys_settings (key, value) values (k, to_jsonb(coalesce(tries, 0) + 1))
    on conflict (key) do update set value = to_jsonb(coalesce(tries, 0) + 1);
    return jsonb_build_object('ok', false, 'error', 'Wrong password. / পাসওয়ার্ড ভুল।');
  end if;
  delete from public.sys_settings where key = k;
  return public.scs_reset_all_do();
end $$;
revoke execute on function public.scs_reset_all_pw(text, text) from public, anon;
grant execute on function public.scs_reset_all_pw(text, text) to authenticated;
-- ভুল পাসওয়ার্ডের গোনা নতুন ব্যাকআপ নিলে আবার শূন্য
create or replace function public.scs_resetpw_clear() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.key = 'last_full_backup' then delete from public.sys_settings where key like 'resetpw:%'; end if;
  return new;
end $$;
drop trigger if exists scs_resetpw_clear on public.sys_settings;
create trigger scs_resetpw_clear after insert or update on public.sys_settings for each row execute function public.scs_resetpw_clear();

-- অ্যাক্টিভিটি লগ: ফেরানো হয়েছে কি না
alter table public.audit_log add column if not exists undone_at timestamptz;
alter table public.audit_log add column if not exists undone_by uuid;

-- ইঞ্জিনের অ্যাপে (শিট) একটা পরিবর্তন ফেরানো:
--   Delete -> রো টা আবার আসে · Edit -> আগের মান ফেরে · Add -> নতুন রো টা সরে যায়
-- কে পারে: Super Admin, অ্যাপের Admin, অথবা যিনি পরিবর্তনটা করেছিলেন
create or replace function public.scs_audit_undo(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.audit_log; sh text; k int; ref text; raw jsonb; uid uuid := auth.uid();
  s public.gas_sheets; ch text[]; cd jsonb; ci int; j int; m int; off int := 0; fc int; fj int; lastc int;
  d jsonb; v bigint; h2 text; v_email text; v_name text; meta jsonb;
begin
  select * into a from public.audit_log where id = p_id;
  if a.id is null then raise exception 'Log entry not found. / লগ পাওয়া যায়নি।'; end if;
  if not (public.is_super_admin() or public.has_app(a.app_key, 'admin') or (a.actor_id = uid and public.has_app(a.app_key))) then
    raise exception 'Only the app Admin or the person who made this change can restore it. / শুধু অ্যাপের Admin বা যিনি পরিবর্তন করেছেন তিনি ফেরাতে পারবেন।';
  end if;
  if a.undone_at is not null then raise exception 'Already restored. / আগেই ফেরানো হয়েছে।'; end if;
  if a.table_name not like 'sheet:%' or a.action not in ('Add', 'Edit', 'Delete') then raise exception 'This entry cannot be restored. / এই লগ থেকে ফেরানো যায় না।'; end if;
  sh := substr(a.table_name, 7);
  meta := coalesce(a.old_data, a.new_data);
  if meta is null or not (meta ? '__key') then raise exception 'This is an older entry without the full row — it cannot be restored. / পুরনো লগ, পুরো রো রাখা নেই — ফেরানো যাবে না।'; end if;
  k := (meta ->> '__key')::int;
  ref := rtrim(coalesce(a.record_ref, ''), '′');
  if a.action in ('Edit', 'Delete') then
    raw := a.old_data -> '__row';
    if raw is null then raise exception 'The full row was not saved (too large). / পুরো রো রাখা নেই (খুব বড়)।'; end if;
  end if;
  select * into s from public.gas_sheets where app_key = a.app_key and name = sh for update;
  if s.app_key is null then raise exception 'Sheet not found: %', sh; end if;
  ch := s.chunks;

  if ch is null or cardinality(ch) = 0 then
    -- ছোট শিট: data তেই সব রো
    d := s.data; m := jsonb_array_length(d);
    for j in 1 .. m - 1 loop
      if ref !~ '^#' and ((d -> j -> k ->> '$d') = ref or trim(d -> j -> k #>> '{}') = ref) then fj := j; exit; end if;
    end loop;
    if a.action = 'Delete' then
      if fj is not null then raise exception 'This row is already there. / রো টা আগেই আছে।'; end if;
      d := d || jsonb_build_array(raw);
    elsif a.action = 'Edit' then
      if fj is null then raise exception 'The row was not found (maybe deleted later). / রো পাওয়া যায়নি (পরে হয়তো মুছে গেছে)।'; end if;
      d := jsonb_set(d, array[fj::text], raw);
    else
      if fj is null then raise exception 'The row is not there any more. / রো টা আর নেই।'; end if;
      raw := d -> fj; d := d - fj;
    end if;
    update public.gas_sheets set data = d, version = version + 1, updated_at = now(), updated_by = uid
      where app_key = a.app_key and name = sh returning version into v;
  else
    -- বড় শিট (টুকরো): শুধু যে টুকরোয় রো আছে সেটা নতুন নামে বদলায়
    lastc := cardinality(ch);
    for ci in 1 .. lastc loop
      select data into cd from public.gas_chunks where app_key = a.app_key and name = sh and h = ch[ci];
      m := coalesce(jsonb_array_length(cd), 0);
      for j in 0 .. m - 1 loop
        if off + j > 0 and ref !~ '^#' and ((cd -> j -> k ->> '$d') = ref or trim(cd -> j -> k #>> '{}') = ref) then fc := ci; fj := j; exit; end if;
      end loop;
      exit when fc is not null;
      off := off + m;
    end loop;
    if a.action = 'Delete' then
      if fc is not null then raise exception 'This row is already there. / রো টা আগেই আছে।'; end if;
      fc := lastc; select data into cd from public.gas_chunks where app_key = a.app_key and name = sh and h = ch[fc];
      cd := coalesce(cd, '[]'::jsonb) || jsonb_build_array(raw);
    else
      if fc is null then raise exception 'The row was not found. / রো পাওয়া যায়নি।'; end if;
      select data into cd from public.gas_chunks where app_key = a.app_key and name = sh and h = ch[fc];
      if a.action = 'Edit' then cd := jsonb_set(cd, array[fj::text], raw); else raw := cd -> fj; cd := cd - fj; end if;
    end if;
    h2 := 'u' || substr(md5(random()::text || clock_timestamp()::text), 1, 15) || jsonb_array_length(cd)::text;
    insert into public.gas_chunks (app_key, name, h, data) values (a.app_key, sh, h2, cd);
    ch[fc] := h2;
    update public.gas_sheets set chunks = ch, version = version + 1, updated_at = now(), updated_by = uid
      where app_key = a.app_key and name = sh returning version into v;
  end if;

  insert into public.gas_versions (app_key, name, version, updated_at, updated_by) values (a.app_key, sh, v, now(), uid)
  on conflict (app_key, name) do update set version = excluded.version, updated_at = now(), updated_by = uid;
  update public.audit_log set undone_at = now(), undone_by = uid where id = p_id;
  select email, coalesce(nullif(full_name, ''), email) into v_email, v_name from public.profiles where id = uid;
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, actor_id, actor_email, actor_name)
  values (a.app_key, a.table_name, a.entity, a.record_ref, 'Restore', null,
          jsonb_build_object('note', 'Undo of log #' || p_id || ' (' || a.action || ')'), uid, v_email, coalesce(v_name, 'System'));
  return jsonb_build_object('ok', true, 'sheet', sh);
end $$;
revoke execute on function public.scs_audit_undo(bigint) from public, anon;
grant execute on function public.scs_audit_undo(bigint) to authenticated;

-- সংবেদনশীল লগ (সেটিং, পিন, সিগনেচার, ব্যাকআপ/রিসেট) সাধারণ ইউজার দেখে না — শুধু অ্যাপের Admin ও Super Admin (Admin Console)
create or replace function public.scs_audit_visible(p_app text, p_table text) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when p_app = 'core' then public.is_super_admin()
    when public.has_app(p_app, 'admin') then true
    when not public.has_app(p_app) then false
    when p_table ~* '(_settings|_signatures)$|^sheet:(settings|setting|config|.*pin.*|.*signature.*|.*backup.*|.*secret.*|.*sms.*)$' then false
    else not coalesce((select (value -> 'hidden') ? (p_app || ':' || p_table) from public.sys_settings where key = 'activity_visibility'), false)
  end;
$$;

-- লগ মোছা শুধু Super Admin (Admin Console থেকে)
drop policy if exists scs_audit_delete on public.audit_log;
create policy scs_audit_delete on public.audit_log for delete to authenticated using (public.is_super_admin());

-- পুরনো লগ নিজে থেকে মোছা: Admin Console > Activity Log সেটিং ({ on, days })
insert into public.sys_settings (key, value) values ('audit_retention', jsonb_build_object('on', false, 'days', 180))
on conflict (key) do nothing;
create or replace function public.scs_audit_purge(p_days int, p_app text default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is not null and not public.is_super_admin() then raise exception 'Super Admin only'; end if;
  if coalesce(p_days, 0) < 1 then raise exception 'Days must be 1 or more'; end if;
  delete from public.audit_log where at < now() - make_interval(days => p_days) and (p_app is null or app_key = p_app);
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.scs_audit_purge(int, text) from public, anon;
grant execute on function public.scs_audit_purge(int, text) to authenticated;
create or replace function public.scs_audit_retention_run() returns int
language plpgsql security definer set search_path = public as $$
declare c jsonb;
begin
  select value into c from public.sys_settings where key = 'audit_retention';
  if c is null or not coalesce((c ->> 'on')::boolean, false) then return 0; end if;
  delete from public.audit_log where at < now() - make_interval(days => greatest(1, coalesce((c ->> 'days')::int, 180)));
  return 1;
end $$;
revoke execute on function public.scs_audit_retention_run() from public, anon, authenticated;
do $$
begin
  begin perform cron.unschedule('scs-audit-retention'); exception when others then null; end;
  begin perform cron.schedule('scs-audit-retention', '17 21 * * *', 'select public.scs_audit_retention_run()');   -- প্রতিদিন রাত ৩:১৭ (ঢাকা)
  exception when others then raise notice 'Log clean-up job not scheduled (enable pg_cron): %', sqlerrm;
  end;
end $$;

-- সব অ্যাপের আইকন = কোম্পানির লোগো (শুধু একবার; পরে Admin Console > Apps থেকে বদলালে আর ফেরে না)
do $$
begin
  if not exists (select 1 from public.sys_settings where key = 'icons_logo_v17') then
    update public.apps set icon = 'logo';
    insert into public.sys_settings (key, value) values ('icons_logo_v17', 'true'::jsonb);
  end if;
end $$;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 17; $$;

-- =====================================================================
--  24. v18: Google Drive ব্যাকআপ — নিশ্চিতভাবে কাজ করার জন্য
--   - "এখনই Drive এ পাঠান": Super Admin এর ব্রাউজার থেকে সরাসরি Apps Script এ (ডাউনলোডের মতোই নির্ভরযোগ্য)
--   - অটো ব্যাকআপ (সার্ভার): "সব অ্যাপ" এখন প্রতিটা অ্যাপ আলাদা ফাইলে (+ সিস্টেম ফাইল) — বড় হলেও সময়/মেমরির সীমা পেরোয় না
--   - প্রতিটা চেষ্টা History তে আগেই "…" হয়ে বসে; সার্ভার ব্যর্থ হলে বা আটকে গেলে কারণসহ লাল হয়ে যায়
-- =====================================================================
alter table public.sys_backup_runs add column if not exists req bigint;

-- ব্রাউজার থেকে Drive এ পাঠানোর ঠিকানা (শুধু Super Admin)
create or replace function public.scs_backup_drive_cfg() returns jsonb
language plpgsql security definer set search_path = public as $$
declare drv jsonb;
begin
  if not public.is_super_admin() then raise exception 'Super Admin only'; end if;
  select value into drv from public.sys_settings where key = 'backup';
  if coalesce(drv ->> 'scriptUrl', '') = '' or coalesce(drv ->> 'folderId', '') = '' then
    raise exception 'Google Drive is not connected yet (Admin Console > Backup). / Google Drive এখনো যুক্ত হয়নি।';
  end if;
  return jsonb_build_object('scriptUrl', drv ->> 'scriptUrl', 'folderId', drv ->> 'folderId', 'token', drv ->> 'token');
end $$;
revoke execute on function public.scs_backup_drive_cfg() from public, anon;
grant execute on function public.scs_backup_drive_cfg() to authenticated;

-- সার্ভারকে ডাকা: আগে History তে "…" সারি, তার id সার্ভারকে দেওয়া হয় (শেষে সেটাই সবুজ/লাল হয়)
create or replace function public.scs_backup_dispatch(p_scope text, p_kind text) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare api jsonb; k text; rid bigint; run bigint; rscope text;
begin
  select value into api from public.sys_settings where key = 'api';
  if coalesce(api ->> 'url', '') = '' then raise exception 'Open SCS Management once as Super Admin (it saves the server address), then try again.'; end if;
  select value into k from public.sys_secrets where key = 'cron_key';
  rscope := case when p_kind = 'auto-all' then '*' else p_scope end;
  insert into public.sys_backup_runs (scope, kind, ok, file, actor)
  values (rscope, coalesce(p_kind, 'auto'), null, case when p_kind = 'auto-all' then '(' || p_scope || ') …' else '…' end, auth.uid())
  returning id into run;
  select net.http_post(url := (api ->> 'url') || '?fn=backup_drive',
    body := jsonb_build_object('cronKey', coalesce(k, ''), 'scope', p_scope, 'kind', coalesce(p_kind, 'auto'), 'runId', run),
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', coalesce(api ->> 'anon', ''))
               || case when coalesce(api ->> 'anon', '') like 'eyJ%' then jsonb_build_object('Authorization', 'Bearer ' || (api ->> 'anon')) else '{}'::jsonb end,
    timeout_milliseconds := 20000) into rid;
  update public.sys_backup_runs set req = rid where id = run;
  return rid;
end $$;
revoke execute on function public.scs_backup_dispatch(text, text) from public, anon, authenticated;

-- আটকে থাকা / ব্যর্থ সার্ভার-চেষ্টা খুঁজে কারণসহ লাল করা
create or replace function public.scs_backup_check() returns int
language plpgsql security definer set search_path = public, extensions as $$
declare r record; n int := 0; st int; body text; err text; tout boolean;
begin
  for r in select id, req, at from public.sys_backup_runs where ok is null and at > now() - interval '2 days' loop
    st := null; body := null; err := null; tout := false;
    if r.req is not null then
      begin
        execute 'select status_code, left(coalesce(content, ''''), 300), error_msg, coalesce(timed_out, false) from net._http_response where id = $1'
          into st, body, err, tout using r.req;
      exception when others then null;
      end;
    end if;
    if st is not null and st not in (200, 202) then
      update public.sys_backup_runs set ok = false,
        error = 'Server ' || st || ': ' || coalesce(nullif(body, ''), err, '') ||
                case when st = 404 then ' — the Edge Function name in config.js (API_FUNCTION) does not match Supabase.' when st = 401 then ' — run supabase/schema.sql again and redeploy the Edge Function.' else '' end
      where id = r.id; n := n + 1;
    elsif err is not null and not tout then
      update public.sys_backup_runs set ok = false, error = 'Could not reach the server: ' || err where id = r.id; n := n + 1;
    elsif r.at < now() - interval '25 minutes' then
      update public.sys_backup_runs set ok = false,
        error = 'The server stopped before finishing (time or size limit). Use "Send to Google Drive now" from the browser. / সার্ভার শেষ করার আগেই থেমে গেছে — ব্রাউজার থেকে "এখনই Drive এ পাঠান" ব্যবহার করুন।'
      where id = r.id; n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke execute on function public.scs_backup_check() from public, anon, authenticated;

create or replace function public.scs_backup_drive_now(p_scope text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare drv jsonb;
begin
  if not public.scs_bk_can(p_scope) or auth.uid() is null then raise exception 'Admin access required for this app'; end if;
  select value into drv from public.sys_settings where key = 'backup';
  if coalesce(drv ->> 'scriptUrl', '') = '' or coalesce(drv ->> 'folderId', '') = '' then
    raise exception 'Google Drive is not connected yet (Super Admin: Admin Console > Backup > Google Drive connection). / Google Drive এখনো যুক্ত হয়নি।';
  end if;
  perform public.scs_backup_check();
  return jsonb_build_object('request', public.scs_backup_dispatch(p_scope, 'manual'));
end $$;
revoke execute on function public.scs_backup_drive_now(text) from public, anon;

-- প্রতি মিনিটে: সময় হলে অটো ব্যাকআপ; "সব অ্যাপ" = প্রতিটা অ্যাপ আলাদা ফাইলে + সিস্টেম ফাইল
create or replace function public.scs_backup_tick() returns int
language plpgsql security definer set search_path = public, extensions as $$
declare r record; c jsonb; every interval; sg text; n int := 0; drv jsonb; a record;
begin
  begin perform public.scs_backup_check(); exception when others then null; end;
  select value into drv from public.sys_settings where key = 'backup';
  if coalesce(drv ->> 'scriptUrl', '') = '' or coalesce(drv ->> 'folderId', '') = '' then return 0; end if;
  for r in select key, value from public.sys_settings where key like 'bk:%' loop
    c := r.value;
    continue when not coalesce((c ->> 'on')::boolean, false);
    every := case c ->> 'unit' when 'm' then make_interval(mins => greatest(5, coalesce((c ->> 'n')::int, 60)))
                               when 'h' then make_interval(hours => greatest(1, coalesce((c ->> 'n')::int, 1)))
                               else make_interval(days => greatest(1, coalesce((c ->> 'n')::int, 1))) end;
    continue when (c ->> 'last_try') is not null and (c ->> 'last_try')::timestamptz + every - interval '20 seconds' > now();
    sg := public.scs_backup_sig(substr(r.key, 4));
    if coalesce((c ->> 'skip')::boolean, true) and sg = coalesce(c ->> 'last_sig', '') then
      update public.sys_settings set value = value || jsonb_build_object('last_try', now(), 'last_skip', now()) where key = r.key;
      continue;
    end if;
    begin
      if r.key = 'bk:*' then
        for a in select key from public.apps order by sort_order loop
          perform public.scs_backup_dispatch(a.key, 'auto-all');
        end loop;
        perform public.scs_backup_dispatch('#system', 'auto-all');
        update public.sys_settings set value = value || jsonb_build_object('last_try', now(), 'last_sig', sg) where key = r.key;
      else
        perform public.scs_backup_dispatch(substr(r.key, 4), 'auto');
        update public.sys_settings set value = value || jsonb_build_object('last_try', now()) where key = r.key;
      end if;
      n := n + 1;
    exception when others then
      update public.sys_settings set value = value || jsonb_build_object('last_try', now(), 'last_err', sqlerrm) where key = r.key;
    end;
  end loop;
  return n;
end $$;
revoke execute on function public.scs_backup_tick() from public, anon, authenticated;

-- History: পুরনো "…" সারিগুলোও যাচাই করে দেখায়
create or replace function public.scs_backup_info(p_scope text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cfg jsonb; drv jsonb; mk jsonb; runs jsonb; sheets jsonb;
begin
  if not public.scs_bk_can(p_scope) then raise exception 'Admin access required for this app'; end if;
  begin perform public.scs_backup_check(); exception when others then null; end;
  select value into cfg from public.sys_settings where key = 'bk:' || p_scope;
  select value into drv from public.sys_settings where key = 'backup';
  select value into mk from public.sys_settings where key = 'bkmark:' || p_scope;
  select coalesce(jsonb_agg(x order by x.id desc), '[]'::jsonb) into runs from (
    select id, at, kind, ok, file, size, error from public.sys_backup_runs where scope = p_scope order by id desc limit 15) x;
  if p_scope <> '*' then
    select coalesce(jsonb_agg(jsonb_build_object('name', name, 'rows', case when chunks is null then jsonb_array_length(data) else -1 end) order by idx, name), '[]'::jsonb)
      into sheets from public.gas_sheets where app_key = p_scope;
  end if;
  return jsonb_build_object('cfg', coalesce(cfg, '{}'::jsonb), 'sig', public.scs_backup_sig(p_scope), 'mark', mk, 'runs', runs, 'sheets', coalesce(sheets, '[]'::jsonb),
    'drive', coalesce(drv ->> 'scriptUrl', '') <> '' and coalesce(drv ->> 'folderId', '') <> '', 'driveFolder', coalesce(drv ->> 'folderUrl', ''),
    'now', now(), 'super', public.is_super_admin());
end $$;
revoke execute on function public.scs_backup_info(text) from public, anon;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 18; $$;

-- =====================================================================
--  25. v19: Chemical Order এ অর্ডার ডিলিট হলে Monthly Report আর Collection থেকেও তার কালেকশন সরে
-- =====================================================================
insert into public.gas_links (from_app, to_app, can_write, note) values
  ('chemical-order', 'monthly-report', true, 'Deleting an order removes its collections from the monthly report'),
  ('chemical-order', 'collection',     true, 'Deleting an order removes its chemical sales collection')
on conflict (from_app, to_app) do update set can_write = excluded.can_write, note = excluded.note;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 19; $$;

-- =====================================================================
--  26. v20: ফুল রিসেট — সব ডাটা মোছে; "সেটিংসও রিসেট" টিক দিলে সেটিংসও মোছে
--      (সেটিং = যেসব শিটের নাম Settings / Config দিয়ে শেষ, আর অ্যাপের ছোট সেটিং-মান)
--      Collection এর Opening balance সেটিং-শিটে থাকলেও সেটা ডাটা — তাই সবসময় মোছে
-- =====================================================================
create or replace function public.scs_is_setting_sheet(p_name text) returns boolean
language sql immutable as $$ select coalesce(p_name, '') ~* '(settings?|config|app ?config)$'; $$;

-- একটা অ্যাপের ডাটা মোছা (ভেতরের কাজ) — p_settings = true হলে সেটিংসও
create or replace function public.scs_app_wipe(p_app text, p_settings boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ns int; paths jsonb; sec text := '(pin|pass|secret|token|api_?key|apikey|hash|otp)';
begin
  select coalesce(jsonb_agg(path), '[]'::jsonb) into paths from public.gas_files where app_key = p_app and coalesce(path, '') <> '' and (p_settings or not coalesce(name, '') ~* '(logo|sig|signature|stamp)');
  update public.gas_versions set version = version + 1, updated_at = now(), updated_by = auth.uid() where app_key = p_app;
  if p_settings then
    delete from public.gas_chunks where app_key = p_app;
    delete from public.gas_sheets where app_key = p_app;
    get diagnostics ns = row_count;
    delete from public.gas_props where app_key = p_app and key !~* sec;
    delete from public.gas_files where app_key = p_app;
  else
    delete from public.gas_chunks where app_key = p_app and not public.scs_is_setting_sheet(name);
    delete from public.gas_sheets where app_key = p_app and not public.scs_is_setting_sheet(name);
    get diagnostics ns = row_count;
    -- সেটিং শিটের ভেতরে রাখা ডাটা (Collection: Opening balance) — সেটিং শিট ছোট থাকলে (টুকরো নয়)
    update public.gas_sheets s set data = coalesce((select jsonb_agg(r order by o) from jsonb_array_elements(s.data) with ordinality as x(r, o)
                                                   where not (jsonb_typeof(r) = 'array' and r ->> 0 in ('openings'))), '[]'::jsonb),
           version = s.version + 1, updated_at = now()
     where s.app_key = p_app and p_app = 'collection' and public.scs_is_setting_sheet(s.name) and jsonb_typeof(s.data) = 'array';
    -- অটো-নম্বর, শেষ ব্যাকআপের সময় ইত্যাদি (ডাটার সাথে যুক্ত) মোছে; বাকি সেটিং থাকে
    delete from public.gas_props where app_key = p_app and key !~* sec and key ~* '(^DB_REV$|_REV$|^LAST_|_LAST$|SEQ|COUNTER|NEXT_?NO|SERIAL|CACHE|SNAP)';
    delete from public.gas_files where app_key = p_app and not coalesce(name, '') ~* '(logo|sig|signature|stamp)';
  end if;
  delete from public.sys_settings where key = 'bkmark:' || p_app;
  return jsonb_build_object('sheets', ns, 'paths', paths);
end $$;
revoke execute on function public.scs_app_wipe(text, boolean) from public, anon, authenticated;

-- একটা অ্যাপের রিসেট (নতুন): Admin + অ্যাপের Admin পিন + "RESET" + ১০ মিনিটের মধ্যে নেওয়া ব্যাকআপ
create or replace function public.scs_app_reset2(p_app text, p_pin text, p_phrase text, p_settings boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare mk jsonb; pin text; r jsonb;
begin
  -- v22: অ্যাপ রিসেট শুধু Super Admin (Admin Console থেকে)
  if p_app = '*' or not public.is_super_admin() or auth.uid() is null then raise exception 'Only the Super Admin can reset an app (Admin Console > Master Backup). / অ্যাপ রিসেট শুধু Super Admin পারেন।'; end if;
  if coalesce(p_phrase, '') <> 'RESET' then raise exception 'Type RESET to confirm. / নিশ্চিত করতে RESET লিখুন।'; end if;
  select value into mk from public.sys_settings where key = 'bkmark:' || p_app;
  if mk is null or (mk ->> 'at')::timestamptz < now() - interval '10 minutes' then
    raise exception 'Reset expired: take a LIFETIME backup again (reset is open for 10 minutes after it). / রিসেটের সময় শেষ: আবার লাইফটাইম ব্যাকআপ নিন (ব্যাকআপের পর ১০ মিনিট রিসেট করা যায়)।';
  end if;
  if split_part(coalesce(mk ->> 'sig', ''), '|', 1) || '|' || split_part(coalesce(mk ->> 'sig', ''), '|', 2)
     <> split_part(public.scs_backup_sig(p_app), '|', 1) || '|' || split_part(public.scs_backup_sig(p_app), '|', 2) then
    raise exception 'Data changed after the backup — take the backup again. / ব্যাকআপের পর ডাটা বদলেছে — আবার ব্যাকআপ নিন।';
  end if;
  select ap.pin into pin from public.app_pins ap where ap.app_key = p_app;
  if coalesce(pin, '') = '' then raise exception 'Set this app''s admin PIN first (Admin Console > Apps & admin PINs). / আগে Admin Console এ অ্যাপের অ্যাডমিন পিন দিন।'; end if;
  if coalesce(p_pin, '') <> pin then perform pg_sleep(0.8); raise exception 'Wrong PIN. / পিন ভুল।'; end if;
  r := public.scs_app_wipe(p_app, coalesce(p_settings, false));
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, actor_id, actor_email, actor_name)
  select p_app, 'backup', 'Backup', case when p_settings then 'FULL RESET (data + settings)' else 'FULL RESET (data)' end, 'Delete',
         jsonb_build_object('sheets', r -> 'sheets', 'files', jsonb_array_length(r -> 'paths'), 'settings', coalesce(p_settings, false)), null, auth.uid(), pr.email, pr.full_name
  from public.profiles pr where pr.id = auth.uid();
  insert into public.sys_backup_runs (scope, kind, ok, file, actor) values (p_app, 'reset', true, (r ->> 'sheets') || ' sheets' || case when p_settings then ' + settings' else '' end, auth.uid());
  return jsonb_build_object('ok', true, 'sheets', r -> 'sheets', 'paths', r -> 'paths');
end $$;
revoke execute on function public.scs_app_reset2(text, text, text, boolean) from public, anon;
grant execute on function public.scs_app_reset2(text, text, text, boolean) to authenticated;

-- সব অ্যাপ রিসেট (নতুন): Super Admin + পাসওয়ার্ড + "ERASE ALL DATA" + ১০ মিনিটের মধ্যে ব্যাকআপ; সেটিংস ঐচ্ছিক
create or replace function public.scs_reset_all_pw2(p_password text, p_phrase text, p_settings boolean) returns jsonb
language plpgsql security definer set search_path = public, extensions, auth as $$
declare enc text; last_bk timestamptz; k text := 'resetpw:' || coalesce(auth.uid()::text, ''); tries int; a text; t text; n int; res jsonb := '{}'::jsonb; paths jsonb := '[]'::jsonb; r jsonb;
begin
  if not public.is_super_admin() then raise exception 'Only the Super Admin can reset all apps. / শুধু Super Admin সব অ্যাপ রিসেট করতে পারেন।'; end if;
  if coalesce(p_phrase, '') <> 'ERASE ALL DATA' then raise exception 'Type exactly: ERASE ALL DATA / ঠিক এভাবে লিখুন: ERASE ALL DATA'; end if;
  select (value #>> '{}')::timestamptz into last_bk from public.sys_settings where key = 'last_full_backup';
  if last_bk is null or last_bk < now() - interval '10 minutes' then
    raise exception 'Take the full backup first (reset stays open 10 minutes after it). / আগে পুরো ব্যাকআপ নিন (ব্যাকআপের পর ১০ মিনিট রিসেট করা যায়)।';
  end if;
  select coalesce((value #>> '{}')::int, 0) into tries from public.sys_settings where key = k;
  if coalesce(tries, 0) >= 5 then raise exception 'Too many wrong passwords. Take the backup again and retry. / অনেকবার ভুল পাসওয়ার্ড — আবার ব্যাকআপ নিয়ে চেষ্টা করুন।'; end if;
  select encrypted_password into enc from auth.users where id = auth.uid();
  if enc is null or enc = '' or extensions.crypt(coalesce(p_password, ''), enc) <> enc then
    insert into public.sys_settings (key, value) values (k, to_jsonb(coalesce(tries, 0) + 1))
    on conflict (key) do update set value = to_jsonb(coalesce(tries, 0) + 1);
    return jsonb_build_object('ok', false, 'error', 'Wrong password. / পাসওয়ার্ড ভুল।');
  end if;
  delete from public.sys_settings where key = k;
  if coalesce(p_settings, false) then
    select coalesce(jsonb_agg(path), '[]'::jsonb) into paths from public.gas_files where coalesce(path, '') <> '';
    r := public.scs_reset_all_do();
    return r || jsonb_build_object('paths', paths);
  end if;
  -- শুধু ডাটা: প্রতিটা অ্যাপ আলাদা করে (সেটিং থাকে)
  perform set_config('scs.restoring', '1', true);
  for a in select distinct app_key from (select app_key from public.gas_sheets union select app_key from public.gas_props union select app_key from public.gas_files) z loop
    r := public.scs_app_wipe(a, false);
    paths := paths || coalesce(r -> 'paths', '[]'::jsonb);
    res := res || jsonb_build_object(a, r -> 'sheets');
  end loop;
  delete from public.gas_locks where true;
  foreach t in array array['chem_orders', 'chem_products', 'chem_sellers', 'att_records', 'att_employees', 'att_monthly_summary',
    'mr_month_data', 'leave_applications', 'leave_employees', 'visit_entries', 'notifications', 'notif_sent', 'notif_snooze'] loop
    if to_regclass('public.' || t) is not null then
      execute format('delete from public.%I where true', t);
      get diagnostics n = row_count;
      res := res || jsonb_build_object(t, n);
    end if;
  end loop;
  perform set_config('scs.restoring', '0', true);
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, changed_fields, actor_id, actor_email, actor_name)
  select 'core', 'all', 'System', 'FULL RESET (data)', 'Delete', res, null, null, auth.uid(), p.email, p.full_name from public.profiles p where p.id = auth.uid();
  delete from public.sys_settings where key = 'last_full_backup' or key like 'bkmark:%';
  insert into public.sys_backup_runs (scope, kind, ok, file, actor) values ('*', 'reset', true, 'all apps (data)', auth.uid());
  return jsonb_build_object('ok', true, 'deleted', res, 'paths', paths);
end $$;
revoke execute on function public.scs_reset_all_pw2(text, text, boolean) from public, anon;
grant execute on function public.scs_reset_all_pw2(text, text, boolean) to authenticated;

-- v20: ব্যাকআপের ইতিহাস — কয়বার অটো, কয়বার হাতে (মোট গোনা) + শেষ ২০০টার তালিকা
create or replace function public.scs_backup_info(p_scope text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cfg jsonb; drv jsonb; mk jsonb; runs jsonb; sheets jsonb; cnt jsonb;
begin
  if not public.scs_bk_can(p_scope) then raise exception 'Admin access required for this app'; end if;
  begin perform public.scs_backup_check(); exception when others then null; end;
  select value into cfg from public.sys_settings where key = 'bk:' || p_scope;
  select value into drv from public.sys_settings where key = 'backup';
  select value into mk from public.sys_settings where key = 'bkmark:' || p_scope;
  select coalesce(jsonb_agg(x order by x.id desc), '[]'::jsonb) into runs from (
    select id, at, kind, ok, file, size, error from public.sys_backup_runs where scope = p_scope order by id desc limit 200) x;
  select coalesce(jsonb_object_agg(k, jsonb_build_object('n', n, 'ok', okn, 'last', last)), '{}'::jsonb) into cnt from (
    select kind as k, count(*) as n, count(*) filter (where ok) as okn, max(at) as last from public.sys_backup_runs where scope = p_scope group by kind) c;
  if p_scope <> '*' then
    select coalesce(jsonb_agg(jsonb_build_object('name', name, 'rows', case when chunks is null then jsonb_array_length(data) else -1 end) order by idx, name), '[]'::jsonb)
      into sheets from public.gas_sheets where app_key = p_scope;
  end if;
  return jsonb_build_object('cfg', coalesce(cfg, '{}'::jsonb), 'sig', public.scs_backup_sig(p_scope), 'mark', mk, 'runs', runs, 'counts', cnt, 'sheets', coalesce(sheets, '[]'::jsonb),
    'drive', coalesce(drv ->> 'scriptUrl', '') <> '' and coalesce(drv ->> 'folderId', '') <> '', 'driveFolder', coalesce(drv ->> 'folderUrl', ''),
    'now', now(), 'super', public.is_super_admin());
end $$;
revoke execute on function public.scs_backup_info(text) from public, anon;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 20; $$;

-- =====================================================================
--  27. v21: এমপ্লয়ি ব্যবস্থাপনা
--   - Staff code (ST-0001 …): অ্যাকাউন্ট খুললেই ব্যাকগ্রাউন্ডে একটা স্থায়ী কোড — নাম/মোবাইল/Employee ID বদলালেও বদলায় না
--   - চাকরি ছাড়লে: ইতিহাস রেখে অ্যাকাউন্ট বন্ধ, "সাবেক এমপ্লয়ি" তালিকায় (কবে যোগ, কবে ছাড়, কতদিন, কোন ID)
--     Employee ID খালি হয় — নতুন কাউকে সেই ID দেওয়া যায়; পুরনো জনের হাজিরা/ছুটি/খরচ অ্যাপে আর্কাইভ ID তে সরে যায়
--   - মার্জ: অ্যাকাউন্ট খোলার আগের পুরনো নাম/ID এর ডাটা এখনকার অ্যাকাউন্টের সাথে এক করা
-- =====================================================================
create sequence if not exists public.scs_staff_seq start 1;
alter table public.profiles add column if not exists staff_code text;
alter table public.profiles add column if not exists joined_on date;
alter table public.profiles add column if not exists former_employee_id text;
create unique index if not exists profiles_staff_code on public.profiles (staff_code) where staff_code is not null;

create or replace function public.scs_staff_code_tg() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if old.staff_code is not null then new.staff_code := old.staff_code; end if;     -- কখনো বদলায় না
    if auth.uid() is not null and not public.is_super_admin() then
      new.joined_on := old.joined_on; new.former_employee_id := old.former_employee_id;
    end if;
  end if;
  if new.staff_code is null then new.staff_code := 'ST-' || lpad(nextval('public.scs_staff_seq')::text, 4, '0'); end if;
  if new.joined_on is null and new.status = 'active' then new.joined_on := (coalesce(new.approved_at, now()) at time zone 'Asia/Dhaka')::date; end if;
  return new;
end $$;
drop trigger if exists zz_staff_code on public.profiles;
create trigger zz_staff_code before insert or update on public.profiles for each row execute function public.scs_staff_code_tg();

-- আগের অ্যাকাউন্টগুলোর Staff code (খোলার ক্রমে) আর যোগদানের তারিখ
do $$ declare r record; begin
  for r in select id from public.profiles where staff_code is null order by created_at, id loop
    update public.profiles set staff_code = 'ST-' || lpad(nextval('public.scs_staff_seq')::text, 4, '0') where id = r.id;
  end loop;
  update public.profiles set joined_on = (coalesce(approved_at, created_at) at time zone 'Asia/Dhaka')::date where joined_on is null and status <> 'pending';
end $$;

-- সাবেক এমপ্লয়িদের তালিকা (অ্যাকাউন্ট পুরো মুছে গেলেও এই তালিকা থাকে)
create table if not exists public.employee_history (
  id          bigint generated always as identity primary key,
  user_id     uuid,
  staff_code  text,
  employee_id text,
  archive_key text,
  full_name   text,
  phone       text,
  email       text,
  designation text,
  department  text,
  photo_url   text,
  joined_on   date,
  left_on     date,
  reason      text not null default '',
  note        text not null default '',
  created_at  timestamptz not null default now(),
  created_by  uuid
);
alter table public.employee_history enable row level security;
drop policy if exists scs_eh_read on public.employee_history;
create policy scs_eh_read on public.employee_history for select to authenticated using (public.is_super_admin());
drop policy if exists scs_eh_write on public.employee_history;
create policy scs_eh_write on public.employee_history for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

-- অ্যাপের ডাটা সরানো / মেলানোর নির্দেশ (অ্যাপ খুললে একবার করে চলে)
create table if not exists public.emp_rekeys (
  id         bigint generated always as identity primary key,
  kind       text not null check (kind in ('left', 'merge', 'name')),
  from_key   text not null default '',
  to_key     text not null default '',
  from_name  text not null default '',
  to_name    text not null default '',
  user_id    uuid,
  apps       text[],                       -- null = সব অ্যাপ
  note       text not null default '',
  created_at timestamptz not null default now(),
  created_by uuid
);
alter table public.emp_rekeys enable row level security;
drop policy if exists scs_ek_read on public.emp_rekeys;
create policy scs_ek_read on public.emp_rekeys for select to authenticated using (public.is_super_admin());

create or replace function public.scs_emp_rekeys(p_app text)
returns table (id bigint, kind text, from_key text, to_key text, from_name text, to_name text, user_id uuid)
language sql stable security definer set search_path = public as $$
  select k.id, k.kind, k.from_key, k.to_key, k.from_name, k.to_name, k.user_id from public.emp_rekeys k
  where public.has_app(p_app) and (k.apps is null or p_app = any(k.apps)) order by k.id;
$$;
revoke execute on function public.scs_emp_rekeys(text) from public, anon;
grant execute on function public.scs_emp_rekeys(text) to authenticated;

-- চাকরি ছেড়েছে — ইতিহাস রেখে বন্ধ (p_release = Employee ID ছেড়ে দেওয়া, যাতে নতুন কাউকে দেওয়া যায়)
create or replace function public.scs_user_left2(p_user uuid, p_left date, p_reason text, p_release boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.profiles; arch text;
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  if p_user = auth.uid() then raise exception 'You cannot do this to your own account. / নিজের অ্যাকাউন্টে এটা করা যায় না।'; end if;
  select * into p from public.profiles where id = p_user for update;
  if p.id is null then raise exception 'Account not found'; end if;
  if p.employee_id is not null then arch := p.employee_id || ' (left ' || coalesce(p.staff_code, left(p.id::text, 8)) || ')'; end if;
  insert into public.employee_history (user_id, staff_code, employee_id, archive_key, full_name, phone, email, designation, department, photo_url, joined_on, left_on, reason, created_by)
  values (p.id, p.staff_code, coalesce(p.employee_id, p.former_employee_id), case when coalesce(p_release, true) then arch end,
          coalesce(nullif(trim(p.full_name), ''), p.email), p.phone, public.scs_real_email(p.email), p.designation, p.department, p.photo_url,
          coalesce(p.joined_on, (coalesce(p.approved_at, p.created_at) at time zone 'Asia/Dhaka')::date), coalesce(p_left, (now() at time zone 'Asia/Dhaka')::date),
          left(coalesce(p_reason, ''), 300), auth.uid());
  if coalesce(p_release, true) and p.employee_id is not null then
    insert into public.emp_rekeys (kind, from_key, to_key, from_name, to_name, user_id, apps, note, created_by)
    values ('left', p.employee_id, arch, coalesce(nullif(trim(p.full_name), ''), p.email), coalesce(nullif(trim(p.full_name), ''), p.email), p.id,
            array['attendance', 'leave', 'daily-expense'], 'left the company', auth.uid());
  end if;
  update public.profiles set status = 'disabled', is_super_admin = false,
    left_at = coalesce(p_left::timestamptz, now()),
    former_employee_id = coalesce(employee_id, former_employee_id),
    employee_id = case when coalesce(p_release, true) then null else employee_id end
  where id = p_user;
  delete from public.app_access where user_id = p_user;
  delete from public.push_subscriptions where user_id = p_user;
  delete from public.notifications where user_id = p_user;
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, actor_id, actor_email, actor_name)
  select 'core', 'profiles', 'User', coalesce(nullif(trim(p.full_name), ''), p.email), 'Edit',
         jsonb_build_object('status', p.status, 'employee_id', p.employee_id), jsonb_build_object('status', 'left the company', 'employee_id', case when coalesce(p_release, true) then null else p.employee_id end, 'archive_id', arch),
         auth.uid(), a.email, a.full_name from public.profiles a where a.id = auth.uid();
  return jsonb_build_object('ok', true, 'archive', arch);
end $$;
revoke execute on function public.scs_user_left2(uuid, date, text, boolean) from public, anon;
grant execute on function public.scs_user_left2(uuid, date, text, boolean) to authenticated;

-- ফোন-নম্বরের অ্যাকাউন্টের ভেতরের ঠিকানা আসল ইমেইল নয়
create or replace function public.scs_real_email(p text) returns text language sql immutable as $$
  select case when coalesce(p, '') ~* '@phone\.scs\.invalid$' then '' else coalesce(p, '') end; $$;

-- পুরনো নাম/ID মার্জ: p_old_id = অ্যাপের পুরনো Employee ID (ফাঁকা হলে শুধু নাম), p_old_name = পুরনো নাম, p_apps = কোন অ্যাপে
create or replace function public.scs_emp_merge(p_user uuid, p_old_id text, p_old_name text, p_apps text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.profiles; nm text; k text := 'merge';
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  select * into p from public.profiles where id = p_user;
  if p.id is null then raise exception 'Account not found'; end if;
  nm := coalesce(nullif(trim(p.full_name), ''), p.email);
  if coalesce(trim(p_old_id), '') = '' then
    if coalesce(trim(p_old_name), '') = '' then raise exception 'Choose the old ID or name. / পুরনো ID বা নাম দিন।'; end if;
    k := 'name';
  elsif p.employee_id is null then raise exception 'This account has no Employee ID yet. / এই অ্যাকাউন্টে Employee ID নেই।';
  elsif lower(trim(p_old_id)) = lower(p.employee_id) then raise exception 'It already has the same ID. / একই ID।';
  end if;
  insert into public.emp_rekeys (kind, from_key, to_key, from_name, to_name, user_id, apps, note, created_by)
  values (k, coalesce(trim(p_old_id), ''), coalesce(p.employee_id, ''), coalesce(trim(p_old_name), ''), nm, p.id,
          case when p_apps is null or array_length(p_apps, 1) is null then null else p_apps end, 'merged old records', auth.uid());
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, actor_id, actor_email, actor_name)
  select 'core', 'profiles', 'User', nm, 'Edit', jsonb_build_object('old_id', p_old_id, 'old_name', p_old_name), jsonb_build_object('merged_into', p.employee_id, 'name', nm, 'apps', p_apps),
         auth.uid(), a.email, a.full_name from public.profiles a where a.id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;
revoke execute on function public.scs_emp_merge(uuid, text, text, text[]) from public, anon;
grant execute on function public.scs_emp_merge(uuid, text, text, text[]) to authenticated;

-- মার্জ করার জন্য: অ্যাপগুলোতে থাকা পুরনো (অ্যাকাউন্টের সাথে যুক্ত নয়) কর্মী / বিক্রেতার নাম-ID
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
revoke execute on function public.scs_emp_candidates() from public, anon;
grant execute on function public.scs_emp_candidates() to authenticated;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 21; $$;

-- =====================================================================
--  28. v22: অ্যাপ রিসেট শুধু Super Admin (Admin Console → Master Backup → অ্যাপ বাছাই)
--      অ্যাপের ⚙ মেনুতে আর ব্যাকআপ/রিসেট নেই; পুরনো রিসেট ফাংশন বন্ধ
-- =====================================================================
revoke execute on function public.scs_app_reset(text, text, text) from authenticated;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 22; $$;

-- =====================================================================
--  29. v23: এমপ্লয়ি ম্যানেজমেন্ট → মার্জ: যেকোনো দুজনকে বেছে এক করা
--   থাকবে (keep) = এখনকার অ্যাকাউন্ট; মিশবে (drop) = পুরনো অ্যাকাউন্ট / সাবেক এমপ্লয়ি / অ্যাপের পুরনো রেকর্ড
--   drop এর সব অ্যাপের ডাটা (হাজিরা, ছুটি, খরচ, বিক্রির নাম) keep এর নামে যায়; drop অ্যাকাউন্ট আর আলাদা থাকে না
--   p_keep / p_drop = { "type": "acct"|"hist"|"legacy", "user_id", "hist_id", "app", "id", "name" }
-- =====================================================================
alter table public.profiles add column if not exists merged_into uuid;
alter table public.employee_history add column if not exists merged_into uuid;
alter table public.employee_history add column if not exists merged_at timestamptz;

create or replace function public.scs_emp_merge2(p_keep jsonb, p_drop jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  kt text := coalesce(p_keep ->> 'type', ''); dt text := coalesce(p_drop ->> 'type', '');
  kp public.profiles; dp public.profiles; kh public.employee_history; dh public.employee_history;
  kkey text; kname text; kapps text[]; dname text; dkeys text[] := '{}'; dapps text[]; k text; n int := 0; ban uuid;
  allapps text[] := array['attendance', 'leave', 'daily-expense'];
begin
  if not public.is_super_admin() then raise exception 'Super Admin access required'; end if;
  -- যে থাকবে
  if kt = 'acct' then
    select * into kp from public.profiles where id = (p_keep ->> 'user_id')::uuid;
    if kp.id is null then raise exception 'Account not found'; end if;
    kkey := coalesce(kp.employee_id, (select h.archive_key from public.employee_history h where h.user_id = kp.id and h.archive_key is not null order by h.id desc limit 1), kp.former_employee_id);
    kname := coalesce(nullif(trim(kp.full_name), ''), kp.email); kapps := null;
  elsif kt = 'hist' then
    select * into kh from public.employee_history where id = (p_keep ->> 'hist_id')::bigint;
    if kh.id is null then raise exception 'Record not found'; end if;
    kkey := coalesce(kh.archive_key, kh.employee_id); kname := kh.full_name; kapps := null;
  elsif kt = 'legacy' then
    kkey := nullif(trim(coalesce(p_keep ->> 'id', '')), ''); kname := trim(coalesce(p_keep ->> 'name', '')); kapps := array[p_keep ->> 'app'];
  else raise exception 'Unknown keep type'; end if;
  -- যে মিশে যাবে
  if dt = 'acct' then
    select * into dp from public.profiles where id = (p_drop ->> 'user_id')::uuid for update;
    if dp.id is null then raise exception 'Account not found'; end if;
    if kt = 'acct' and dp.id = kp.id then raise exception 'Choose two different people. / দুজন আলাদা মানুষ বাছুন।'; end if;
    if dp.id = auth.uid() then raise exception 'Your own account cannot be merged away. Keep your own account. / নিজের অ্যাকাউন্ট মিশিয়ে ফেলা যায় না — নিজেরটা রাখুন।'; end if;
    dname := coalesce(nullif(trim(dp.full_name), ''), dp.email);
    dkeys := array_remove(array[dp.employee_id, dp.former_employee_id], null)
          || coalesce((select array_agg(x) from (select distinct unnest(array[h.archive_key, h.employee_id]) x from public.employee_history h where h.user_id = dp.id) z where x is not null), '{}');
    dapps := allapps;
  elsif dt = 'hist' then
    select * into dh from public.employee_history where id = (p_drop ->> 'hist_id')::bigint for update;
    if dh.id is null then raise exception 'Record not found'; end if;
    if kt = 'hist' and dh.id = kh.id then raise exception 'Choose two different people. / দুজন আলাদা মানুষ বাছুন।'; end if;
    dname := dh.full_name; dkeys := array_remove(array[dh.archive_key, dh.employee_id], null); dapps := allapps;
  elsif dt = 'legacy' then
    dname := trim(coalesce(p_drop ->> 'name', '')); dkeys := array_remove(array[nullif(trim(coalesce(p_drop ->> 'id', '')), '')], null); dapps := array[p_drop ->> 'app'];
  else raise exception 'Unknown drop type'; end if;

  if coalesce(kkey, '') = '' and exists (select 1 from unnest(dapps) a where a <> 'chemical-order') and array_length(dkeys, 1) > 0 then
    raise exception 'The person who stays has no Employee ID yet. Give them an Employee ID first. / যে থাকবেন তার Employee ID নেই — আগে Employee ID দিন।';
  end if;
  -- অ্যাপের ডাটা: পুরনো ID গুলো -> থাকার জনের ID
  foreach k in array dkeys loop
    continue when k is null or lower(k) = lower(coalesce(kkey, ''));
    insert into public.emp_rekeys (kind, from_key, to_key, from_name, to_name, user_id, apps, note, created_by)
    values ('merge', k, kkey, coalesce(dname, ''), coalesce(kname, ''), case when kt = 'acct' then kp.id end,
            (select array_agg(a) from unnest(dapps) a where a <> 'chemical-order'), 'employee merge', auth.uid());
    n := n + 1;
  end loop;
  -- বিক্রির নাম (Chemical Order এর "Order By" আর বিক্রেতার তালিকা)
  if coalesce(dname, '') <> '' and coalesce(kname, '') <> '' and dname <> kname   -- v27: শুধু বড়-ছোট হাতের অক্ষরে আলাদা হলেও (Malay ↔ MALAY) মেলায়
     and (dt <> 'legacy' or dapps @> array['chemical-order']) then
    insert into public.emp_rekeys (kind, from_key, to_key, from_name, to_name, user_id, apps, note, created_by)
    values ('name', '', '', dname, kname, case when kt = 'acct' then kp.id end, array['chemical-order'], 'employee merge (name)', auth.uid());
    n := n + 1;
  end if;
  -- মিশে যাওয়া অ্যাকাউন্ট: আর আলাদা থাকে না (লগইন বন্ধ, অ্যাক্সেস বাদ), ডকুমেন্ট আর যোগদানের তারিখ থাকার জনের কাছে
  if dt = 'acct' then
    update public.profiles set status = 'disabled', is_super_admin = false, employee_id = null,
      former_employee_id = coalesce(dp.employee_id, dp.former_employee_id), merged_into = case when kt = 'acct' then kp.id end,
      left_at = coalesce(left_at, now())
    where id = dp.id;
    delete from public.app_access where user_id = dp.id;
    delete from public.push_subscriptions where user_id = dp.id;
    delete from public.notifications where user_id = dp.id;
    update public.employee_history set merged_into = case when kt = 'acct' then kp.id end, merged_at = now() where user_id = dp.id;
    if kt = 'acct' then
      update public.profile_documents set user_id = kp.id where user_id = dp.id;
      update public.profiles set joined_on = least(coalesce(joined_on, dp.joined_on), coalesce(dp.joined_on, joined_on)),
        phone = case when coalesce(phone, '') = '' then dp.phone else phone end,
        photo_url = case when coalesce(photo_url, '') = '' then dp.photo_url else photo_url end
      where id = kp.id;
    end if;
    ban := dp.id;
  elsif dt = 'hist' then
    update public.employee_history set merged_into = case when kt = 'acct' then kp.id end, merged_at = now() where id = dh.id;
    if kt = 'acct' and dh.joined_on is not null then update public.profiles set joined_on = least(coalesce(joined_on, dh.joined_on), dh.joined_on) where id = kp.id; end if;
  end if;
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, actor_id, actor_email, actor_name)
  select 'core', 'profiles', 'User', coalesce(kname, ''), 'Edit', jsonb_build_object('merged', p_drop), jsonb_build_object('into', p_keep, 'employee_id', kkey),
         auth.uid(), a.email, a.full_name from public.profiles a where a.id = auth.uid();
  return jsonb_build_object('ok', true, 'moves', n, 'ban', ban, 'key', kkey);
end $$;
revoke execute on function public.scs_emp_merge2(jsonb, jsonb) from public, anon;
grant execute on function public.scs_emp_merge2(jsonb, jsonb) to authenticated;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 23; $$;

-- =====================================================================
--  30. v25: মার্জ করার পর সাথে সাথে এক — "পুরনো রেকর্ড" তালিকায় আর আলাদা দেখায় না
--      (অ্যাপের ভেতরের ডাটা অ্যাপ খুললেই মিলে যায়)
-- =====================================================================
create or replace function public.scs_rekeyed(p_app text, p_key text, p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.emp_rekeys k where (k.apps is null or p_app = any(k.apps)) and (
    (coalesce(p_key, '') <> '' and k.kind in ('merge', 'left') and lower(k.from_key) = lower(p_key)) or
    (coalesce(p_key, '') = '' and k.kind = 'name' and lower(k.from_name) = lower(coalesce(p_name, '')))));
$$;
revoke execute on function public.scs_rekeyed(text, text, text) from public, anon;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 25; $$;

-- =====================================================================
--  31. v26: কালেকশন অ্যাপ নিজেই টাকা আনে (অন্য অ্যাপ সেখানে লেখে না)
--      Collection → Projects আর Monthly Report পড়তে পারে
-- =====================================================================
insert into public.gas_links (from_app, to_app, can_write, note) values
  ('collection', 'monthly-report', false, 'Collection reads chemical sales collections from the monthly report'),
  ('collection', 'projects',       false, 'Collection reads project collections (new ones + the queue from "Send all now")')
on conflict (from_app, to_app) do update set note = excluded.note;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 26; $$;

-- =====================================================================
--  32. v27: বড় ব্যাকআপ কখনো যেন আটকে না যায়
--      সার্ভার ব্যাকআপটা ছোট ছোট ধাপে করে, কোথায় থামল সেটা sys_settings 'bkjob:<id>' এ রাখে।
--      কোনো ধাপ মাঝপথে থেমে গেলে (৪ মিনিট সাড়া নেই) এখান থেকে শেষ জায়গা থেকে আবার চালু হয় (৮ বার পর্যন্ত)।
--      (মার্জ: শুধু বড়-ছোট হাতের পার্থক্যের নামও এক করা — scs_emp_merge2 উপরে আপডেট হয়েছে)
-- =====================================================================
create or replace function public.scs_backup_check() returns int
language plpgsql security definer set search_path = public, extensions as $$
declare r record; n int := 0; st int; body text; err text; tout boolean; js jsonb; api jsonb; k text;
begin
  for r in select id, req, at from public.sys_backup_runs where ok is null and at > now() - interval '2 days' loop
    -- ধাপে ধাপে চলা ব্যাকআপ: সাড়া না থাকলে আবার চালু
    select value into js from public.sys_settings where key = 'bkjob:' || r.id;
    if js is not null then
      if coalesce((js ->> 'beat')::timestamptz, r.at) < now() - interval '4 minutes' then
        if coalesce((js ->> 'kicks')::int, 0) < 8 then
          select value into api from public.sys_settings where key = 'api';
          select value into k from public.sys_secrets where key = 'cron_key';
          update public.sys_settings set value = value || jsonb_build_object('kicks', coalesce((js ->> 'kicks')::int, 0) + 1, 'beat', now())
           where key = 'bkjob:' || r.id;
          if coalesce(api ->> 'url', '') <> '' then
            perform net.http_post(url := (api ->> 'url') || '?fn=backup_drive',
              body := jsonb_build_object('cronKey', coalesce(k, ''), 'job', r.id),
              headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', coalesce(api ->> 'anon', ''))
                         || case when coalesce(api ->> 'anon', '') like 'eyJ%' then jsonb_build_object('Authorization', 'Bearer ' || (api ->> 'anon')) else '{}'::jsonb end,
              timeout_milliseconds := 20000);
          end if;
        else
          update public.sys_backup_runs set ok = false,
            error = 'The server stopped many times before finishing: ' || coalesce(js ->> 'last_err', 'no answer') ||
                    ' / সার্ভার বারবার থেমে গেছে — Edge Function নতুন করে Deploy করে আবার চেষ্টা করুন।'
          where id = r.id;
          delete from public.sys_settings where key = 'bkjob:' || r.id;
          n := n + 1;
        end if;
      end if;
      continue;
    end if;
    st := null; body := null; err := null; tout := false;
    if r.req is not null then
      begin
        execute 'select status_code, left(coalesce(content, ''''), 300), error_msg, coalesce(timed_out, false) from net._http_response where id = $1'
          into st, body, err, tout using r.req;
      exception when others then null;
      end;
    end if;
    if st is not null and st not in (200, 202) then
      update public.sys_backup_runs set ok = false,
        error = 'Server ' || st || ': ' || coalesce(nullif(body, ''), err, '') ||
                case when st = 404 then ' — the Edge Function name in config.js (API_FUNCTION) does not match Supabase.' when st = 401 then ' — run supabase/schema.sql again and redeploy the Edge Function.' else '' end
      where id = r.id; n := n + 1;
    elsif err is not null and not tout then
      update public.sys_backup_runs set ok = false, error = 'Could not reach the server: ' || err where id = r.id; n := n + 1;
    elsif r.at < now() - interval '25 minutes' then
      update public.sys_backup_runs set ok = false,
        error = 'The server stopped before finishing. Redeploy the Edge Function (supabase/functions/scs-api) with the latest code. / সার্ভার শেষ করার আগেই থেমে গেছে — Edge Function নতুন কোড দিয়ে Deploy করুন।'
      where id = r.id; n := n + 1;
    end if;
  end loop;
  -- পুরনো/অনাথ কাজের অবস্থা মুছে ফেলা
  delete from public.sys_settings s where s.key like 'bkjob:%'
    and not exists (select 1 from public.sys_backup_runs b where 'bkjob:' || b.id = s.key and b.ok is null);
  return n;
end $$;
revoke execute on function public.scs_backup_check() from public, anon, authenticated;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 27; $$;

-- v31: Activity Log ছোট রাখা (audit_trigger উপরে আপডেট হয়েছে; শুধু এটুকু চাইলে supabase/fix-log-size.sql)
create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 28; $$;

-- v32: অল্প লগ (শেষ ৩০ দিন, সর্বোচ্চ ৩,০০০) — সেটিং একবারই বসে; পরে Admin Console থেকে বদলালে আর ফেরে না
do $$
begin
  if not exists (select 1 from public.sys_settings where key = 'small_log_v32') then
    insert into public.sys_settings (key, value) values ('audit_retention', jsonb_build_object('on', true, 'days', 30, 'max', 3000))
    on conflict (key) do update set value = excluded.value;
    insert into public.sys_settings (key, value) values ('small_log_v32', 'true'::jsonb) on conflict (key) do nothing;
  end if;
end $$;

-- ২) ছাঁটার কাজ: পুরনো দিন + সর্বোচ্চ সংখ্যা + ডাটাবেসের নিজের চলার লগ
create or replace function public.scs_audit_retention_run() returns int
language plpgsql security definer set search_path = public as $$
declare c jsonb; n int := 0; m int; keep_max int; cut bigint;
begin
  select value into c from public.sys_settings where key = 'audit_retention';
  -- প্রতি মিনিটের কাজগুলোর নিজস্ব লগ (জমতে থাকে) — শুধু ৩ দিন
  begin execute 'delete from cron.job_run_details where end_time < now() - interval ''3 days'''; exception when others then null; end;
  if c is null or not coalesce((c ->> 'on')::boolean, false) then return 0; end if;
  delete from public.audit_log where at < now() - make_interval(days => greatest(1, coalesce((c ->> 'days')::int, 30)));
  get diagnostics n = row_count;
  keep_max := greatest(500, coalesce((c ->> 'max')::int, 3000));
  select id into cut from public.audit_log order by id desc offset keep_max limit 1;
  if cut is not null then
    delete from public.audit_log where id <= cut;
    get diagnostics m = row_count; n := n + m;
  end if;
  return n;
end $$;
revoke execute on function public.scs_audit_retention_run() from public, anon, authenticated;

-- ৩) প্রতিদিন রাত ৩:১৭ (ঢাকা)
do $$
begin
  begin perform cron.unschedule('scs-audit-retention'); exception when others then null; end;
  begin perform cron.schedule('scs-audit-retention', '17 21 * * *', 'select public.scs_audit_retention_run()');
  exception when others then raise notice 'Log clean-up job not scheduled (enable pg_cron): %', sqlerrm;
  end;
end $$;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 29; $$;
-- =====================================================================
--  10. প্রথম সুপার অ্যাডমিন বানানো (একবারই)
--  প্রথমে ওয়েবসাইটে নিজের ইমেইল দিয়ে Sign up করুন, তারপর নিচের লাইনে
--  ইমেইল বদলে শুধু এই লাইনটি Run করুন:
--
--  (লাইনের শুরুতে -- থাকলে সেটা চলে না — New query তে -- ছাড়া পেস্ট করুন)
--
--  insert into public.profiles (id, email, status, is_super_admin)
--  select id, email, 'active', true from auth.users where lower(email) = lower('your-email@example.com')
--  on conflict (id) do update set status = 'active', is_super_admin = true;
-- =====================================================================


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


-- =====================================================================
--  v31b: সেলারের নাম মেলানো ঠিক করা — Run করুন (বারবার Run করলেও সমস্যা নেই)
--   ১) মার্জ তালিকায় বড়-ছোট হাতের অক্ষরে আলাদা নামও আসবে (Sabuj ↔ SABUJ), শুধু হুবহু একই নাম বাদ
--   ২) মান্থলি রিপোর্টও সেলারের নাম মেলানোর নিয়মগুলো (kind = 'name') পায়
-- =====================================================================
create or replace function public.scs_emp_rekeys(p_app text)
returns table (id bigint, kind text, from_key text, to_key text, from_name text, to_name text, user_id uuid)
language sql stable security definer set search_path = public as $$
  select k.id, k.kind, k.from_key, k.to_key, k.from_name, k.to_name, k.user_id from public.emp_rekeys k
  where public.has_app(p_app)
    and (k.apps is null or p_app = any(k.apps) or (p_app = 'monthly-report' and k.kind = 'name' and 'chemical-order' = any(k.apps)))
  order by k.id;
$$;
revoke execute on function public.scs_emp_rekeys(text) from public, anon;
grant execute on function public.scs_emp_rekeys(text) to authenticated;

-- v31c: হাজিরা/স্যালারি/অর্ডার — "Employee Attendance এ দেখাবে" বন্ধ থাকলেও (মালিক/অ্যাডমিন) Attendance, Monthly Report, Chemical Order এ তাদের পাওয়া যায়
--       (Attendance ও স্যালারিতে att_enabled / salary_enabled = false হয়ে বাদ যায়; Chemical Order এ নাম বাছাইয়ে থাকে)
drop function if exists public.scs_app_employees(text);
create or replace function public.scs_app_employees(p_app text)
returns table (user_id uuid, employee_id text, full_name text, phone text, email text, photo_url text, designation text, department text, app_role text, created_at timestamptz, att_enabled boolean, salary_enabled boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.employee_id, coalesce(nullif(trim(p.full_name), ''), p.email), p.phone, p.email, p.photo_url, p.designation, p.department,
         case when p.is_super_admin then 'admin' else (select a.role from public.app_access a where a.user_id = p.id and a.app_key = p_app) end,
         p.created_at, (p.att_enabled and p.is_employee), (p.salary_enabled and p.is_employee)
  from public.profiles p
  where public.has_app(p_app) and p.status = 'active' and p.employee_id is not null
    and (p.is_employee or p_app in ('attendance', 'monthly-report', 'chemical-order'))
  order by p.created_at;
$$;
revoke execute on function public.scs_app_employees(text) from public, anon;
grant execute on function public.scs_app_employees(text) to authenticated;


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

-- =====================================================================
--  v44: SCS Daily Report — মার্কেটার / সেলারদের প্রতিদিনের প্রজেক্ট ভিজিট রিপোর্ট
--   * সাবমিট করার আগে (Draft) শুধু যিনি লিখেছেন তিনিই দেখেন — অ্যাডমিন / সুপার অ্যাডমিনও না
--   * সাবমিট করার পরে অ্যাপের সবাই সবারটা দেখে; আর বদলানো যায় না
--   * সাবমিট করা ভিজিট মোছা বা লেখককে ফেরত দেওয়া: শুধু অ্যাপের Admin / Super Admin
-- =====================================================================
insert into public.apps (key, name, name_bn, description, path, icon, color, sort_order) values
  ('daily-report', 'SCS Daily Visit', 'এসসিএস ডেইলি ভিজিট', 'Daily project visit reports of marketers & sellers, with dashboard', '/apps/daily-report/', 'logo', '#db2777', 13)
on conflict (key) do nothing;
insert into public.app_pins (app_key) select key from public.apps on conflict (app_key) do nothing;

create table if not exists public.visit_entries (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid(),
  visitor_name        text not null default '',
  visitor_designation text not null default '',
  visitor_emp_id      text not null default '',
  visit_date          date not null default ((now() at time zone 'Asia/Dhaka')::date),
  serial              int  not null default 1,
  project_name        text not null default '',
  address             text not null default '',
  contact_name        text not null default '',
  contact_designation text not null default '',
  contact_mobile      text not null default '',
  visit_time          text not null default '',          -- HH:MM
  visit_area          text not null default '',
  details             text not null default '',          -- সেখানে গিয়ে কী হলো
  status              text not null default 'Draft' check (status in ('Draft','Submitted')),
  submitted_at        timestamptz,
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);
create index if not exists visit_entries_day  on public.visit_entries (visit_date desc, serial);
create index if not exists visit_entries_user on public.visit_entries (user_id, status, visit_date desc);

-- কে লিখল (নাম, পদবি, ID) ডাটাবেস নিজেই বসায়; নতুন রো সবসময় Draft
create or replace function public.visit_entries_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare p public.profiles;
begin
  if current_setting('scs.restoring', true) = '1' or auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.user_id := auth.uid(); new.status := 'Draft'; new.submitted_at := null;
    select * into p from public.profiles where id = new.user_id;
    new.visitor_name := coalesce(nullif(trim(p.full_name), ''), p.email, '');
    new.visitor_designation := coalesce(p.designation, '');
    new.visitor_emp_id := coalesce(p.employee_id, '');
  else
    new.user_id := old.user_id; new.visitor_name := old.visitor_name;
    new.visitor_designation := old.visitor_designation; new.visitor_emp_id := old.visitor_emp_id;
    if new.status = 'Submitted' and old.status = 'Draft' then new.submitted_at := now();
    elsif new.status = 'Draft' then new.submitted_at := null;
    else new.submitted_at := old.submitted_at; end if;
  end if;
  if new.status = 'Submitted' and trim(new.project_name) = '' then
    raise exception 'Project name is required. / প্রজেক্টের নাম দিন।';
  end if;
  return new;
end $$;
drop trigger if exists bb_visit_guard on public.visit_entries;
create trigger bb_visit_guard before insert or update on public.visit_entries
  for each row execute function public.visit_entries_guard();
drop trigger if exists aa_stamp on public.visit_entries;
create trigger aa_stamp before insert or update on public.visit_entries
  for each row execute function public.stamp_row();

-- Activity Log: শুধু সাবমিট করা ভিজিটের (খসড়া লগে যায় না — অন্য কেউ দেখে ফেলতে না পারে)
drop trigger if exists zz_audit_upd on public.visit_entries;
create trigger zz_audit_upd after update on public.visit_entries for each row
  when (old.status = 'Submitted' or new.status = 'Submitted')
  execute function public.audit_trigger('daily-report', 'Visit Report', 'project_name');
drop trigger if exists zz_audit_del on public.visit_entries;
create trigger zz_audit_del after delete on public.visit_entries for each row
  when (old.status = 'Submitted')
  execute function public.audit_trigger('daily-report', 'Visit Report', 'project_name');

alter table public.visit_entries enable row level security;
drop policy if exists scs_visit_read   on public.visit_entries;
drop policy if exists scs_visit_insert on public.visit_entries;
drop policy if exists scs_visit_update on public.visit_entries;
drop policy if exists scs_visit_delete on public.visit_entries;
create policy scs_visit_read   on public.visit_entries for select to authenticated
  using (public.has_app('daily-report') and (status = 'Submitted' or user_id = auth.uid()));
create policy scs_visit_insert on public.visit_entries for insert to authenticated
  with check (public.has_app('daily-report') and user_id = auth.uid());
create policy scs_visit_update on public.visit_entries for update to authenticated
  using (public.has_app('daily-report') and user_id = auth.uid() and status = 'Draft')
  with check (public.has_app('daily-report') and user_id = auth.uid());
create policy scs_visit_delete on public.visit_entries for delete to authenticated
  using (public.has_app('daily-report') and ((user_id = auth.uid() and status = 'Draft')
         or (status = 'Submitted' and public.has_app('daily-report', 'admin'))));

-- দিনের সব খসড়া একসাথে সাবমিট
create or replace function public.visit_submit(p_date date) returns int
language plpgsql security invoker set search_path = public as $$
declare n int;
begin
  update public.visit_entries set status = 'Submitted'
   where user_id = auth.uid() and status = 'Draft' and visit_date = p_date;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.visit_submit(date) from public, anon;
grant execute on function public.visit_submit(date) to authenticated;

-- অ্যাপের Admin: সাবমিট করা ভিজিট সংশোধনের জন্য লেখককে ফেরত (আবার Draft)
create or replace function public.visit_reopen(p_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not public.has_app('daily-report', 'admin') then raise exception 'Admin access required'; end if;
  update public.visit_entries set status = 'Draft' where id = p_id and status = 'Submitted' returning user_id into u;
  if u is null then raise exception 'Visit not found. / ভিজিট পাওয়া যায়নি।'; end if;
  return u;
end $$;
revoke execute on function public.visit_reopen(uuid) from public, anon;
grant execute on function public.visit_reopen(uuid) to authenticated;

-- ভিজিটরদের এখনকার নাম, ছবি, পদবি (সবার প্রোফাইল ছবি দেখানোর জন্য)
create or replace function public.visit_people()
returns table (user_id uuid, full_name text, photo_url text, designation text, employee_id text)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(nullif(trim(p.full_name), ''), p.email), p.photo_url, p.designation, p.employee_id
  from public.profiles p
  where public.has_app('daily-report')
    and (p.id = auth.uid() or exists (select 1 from public.visit_entries v where v.user_id = p.id and v.status = 'Submitted'));
$$;
revoke execute on function public.visit_people() from public, anon;
grant execute on function public.visit_people() to authenticated;

insert into public.notif_rules (event_key, app_key, label, label_bn, enabled, audience, options, sort_order) values
  ('daily-report.submitted', 'daily-report', 'Daily visit report submitted (to app admins)', 'ডেইলি ভিজিট রিপোর্ট সাবমিট (অ্যাপের Admin কে)', true, 'app_admins', '{}', 60),
  ('daily-report.returned',  'daily-report', 'Visit sent back for correction (to the visitor)', 'ভিজিট সংশোধনের জন্য ফেরত (ভিজিটরকে)', true, 'person', '{}', 61)
on conflict (event_key) do update set app_key = excluded.app_key, label = excluded.label, label_bn = excluded.label_bn, sort_order = excluded.sort_order;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'visit_entries') then
    alter publication supabase_realtime add table public.visit_entries;
  end if;
end $$;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 30; $$;

-- =====================================================================
--  v45: অ্যাপের নাম SCS Daily Visit (ভেতরের কী daily-report আর টেবিল visit_entries আগেরটাই)
--   আগে v44 চালানো থাকলে শুধু ডিফল্ট নাম / আইকন / রঙ বদলায়; অ্যাডমিন নিজে বদলে থাকলে সেটা থাকে
-- =====================================================================
update public.apps set name = 'SCS Daily Visit' where key = 'daily-report' and name = 'SCS Daily Report';
update public.apps set name_bn = 'এসসিএস ডেইলি ভিজিট' where key = 'daily-report' and name_bn = 'এসসিএস ডেইলি রিপোর্ট';
update public.apps set description = 'Daily project visit reports of marketers & sellers, with dashboard' where key = 'daily-report' and description = 'Daily project visit reports of marketers & sellers, with summary';
update public.apps set icon = 'logo', color = '#db2777' where key = 'daily-report' and icon = '🧭';

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 31; $$;

-- =====================================================================
--  v47: Leave অ্যাপ্রুভার = সব Super Admin — Employee ID না থাকলেও তালিকায় আসে
--   (আগে scs_app_employees শুধু Employee ID থাকা মানুষ দিত; Super Admin এর ID না থাকলে অ্যাপ্রুভার তালিকা ফাঁকা হয়ে
--    যেত আর যে কেউ একজন অ্যাপ্রুভ করলেই "Approved" হয়ে যেত)
-- =====================================================================
create or replace function public.scs_leave_supers()
returns table (user_id uuid, employee_id text, full_name text, is_super boolean, is_employee boolean)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(p.employee_id, ''), coalesce(nullif(trim(p.full_name), ''), p.email), true, p.is_employee
  from public.profiles p
  where public.has_app('leave') and p.status = 'active' and p.is_super_admin
  order by p.created_at;
$$;
revoke execute on function public.scs_leave_supers() from public, anon;
grant execute on function public.scs_leave_supers() to authenticated;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 32; $$;

-- =====================================================================
--  v49: Activity Log — Undo + Redo (আন্ডু করা জিনিস রিডু করা যায়) + স্বয়ংক্রিয় ছাঁটাই (লগ বেশি জমে অ্যাপ ধীর / ডাটাবেস ভরে যাবে না)
-- =====================================================================
alter table public.audit_log add column if not exists redo_data jsonb;

create or replace function public.scs_audit_apply(p_id bigint, p_redo boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.audit_log; sh text; k int; ref text; raw jsonb; cur jsonb; uid uuid := auth.uid(); eff text;
  s public.gas_sheets; ch text[]; cd jsonb; ci int; j int; m int; off int := 0; fc int; fj int; lastc int;
  d jsonb; v bigint; h2 text; v_email text; v_name text; meta jsonb;
begin
  select * into a from public.audit_log where id = p_id;
  if a.id is null then raise exception 'Log entry not found. / লগ পাওয়া যায়নি।'; end if;
  if not (public.is_super_admin() or public.has_app(a.app_key, 'admin') or (a.actor_id = uid and public.has_app(a.app_key))) then
    raise exception 'Only the app Admin or the person who made this change can do this. / শুধু অ্যাপের Admin বা যিনি পরিবর্তন করেছেন তিনি পারবেন।';
  end if;
  if p_redo and a.undone_at is null then raise exception 'Nothing to redo. / রিডু করার কিছু নেই।'; end if;
  if not p_redo and a.undone_at is not null then raise exception 'Already restored. / আগেই ফেরানো হয়েছে।'; end if;
  if a.table_name not like 'sheet:%' or a.action not in ('Add', 'Edit', 'Delete') then raise exception 'This entry cannot be restored. / এই লগ থেকে ফেরানো যায় না।'; end if;
  sh := substr(a.table_name, 7);
  meta := coalesce(a.old_data, a.new_data);
  if meta is null or not (meta ? '__key') then raise exception 'This is an older entry without the full row — it cannot be restored. / পুরনো লগ, পুরো রো রাখা নেই — ফেরানো যাবে না।'; end if;
  k := (meta ->> '__key')::int;
  ref := rtrim(coalesce(a.record_ref, ''), '′');
  -- আন্ডু = উল্টো কাজ; রিডু = আসল কাজটাই আবার
  eff := case when not p_redo then a.action when a.action = 'Delete' then 'Add' when a.action = 'Add' then 'Delete' else 'Edit' end;
  if eff in ('Edit', 'Delete') then
    raw := case when p_redo then a.redo_data else a.old_data -> '__row' end;
    if raw is null then raise exception 'The full row was not saved. / পুরো রো রাখা নেই।'; end if;
  end if;
  select * into s from public.gas_sheets where app_key = a.app_key and name = sh for update;
  if s.app_key is null then raise exception 'Sheet not found: %', sh; end if;
  ch := s.chunks;

  if ch is null or cardinality(ch) = 0 then
    d := s.data; m := jsonb_array_length(d);
    for j in 1 .. m - 1 loop
      if ref !~ '^#' and ((d -> j -> k ->> '$d') = ref or trim(d -> j -> k #>> '{}') = ref) then fj := j; exit; end if;
    end loop;
    if eff = 'Delete' then
      if fj is not null then raise exception 'This row is already there. / রো টা আগেই আছে।'; end if;
      d := d || jsonb_build_array(raw);
    elsif eff = 'Edit' then
      if fj is null then raise exception 'The row was not found (maybe deleted later). / রো পাওয়া যায়নি (পরে হয়তো মুছে গেছে)।'; end if;
      cur := d -> fj; d := jsonb_set(d, array[fj::text], raw);
    else
      if fj is null then raise exception 'The row is not there any more. / রো টা আর নেই।'; end if;
      cur := d -> fj; d := d - fj;
    end if;
    update public.gas_sheets set data = d, version = version + 1, updated_at = now(), updated_by = uid
      where app_key = a.app_key and name = sh returning version into v;
  else
    lastc := cardinality(ch);
    for ci in 1 .. lastc loop
      select data into cd from public.gas_chunks where app_key = a.app_key and name = sh and h = ch[ci];
      m := coalesce(jsonb_array_length(cd), 0);
      for j in 0 .. m - 1 loop
        if off + j > 0 and ref !~ '^#' and ((cd -> j -> k ->> '$d') = ref or trim(cd -> j -> k #>> '{}') = ref) then fc := ci; fj := j; exit; end if;
      end loop;
      exit when fc is not null;
      off := off + m;
    end loop;
    if eff = 'Delete' then
      if fc is not null then raise exception 'This row is already there. / রো টা আগেই আছে।'; end if;
      fc := lastc; select data into cd from public.gas_chunks where app_key = a.app_key and name = sh and h = ch[fc];
      cd := coalesce(cd, '[]'::jsonb) || jsonb_build_array(raw);
    else
      if fc is null then raise exception 'The row was not found. / রো পাওয়া যায়নি।'; end if;
      select data into cd from public.gas_chunks where app_key = a.app_key and name = sh and h = ch[fc];
      cur := cd -> fj;
      if eff = 'Edit' then cd := jsonb_set(cd, array[fj::text], raw); else cd := cd - fj; end if;
    end if;
    h2 := 'u' || substr(md5(random()::text || clock_timestamp()::text), 1, 15) || jsonb_array_length(cd)::text;
    insert into public.gas_chunks (app_key, name, h, data) values (a.app_key, sh, h2, cd);
    ch[fc] := h2;
    update public.gas_sheets set chunks = ch, version = version + 1, updated_at = now(), updated_by = uid
      where app_key = a.app_key and name = sh returning version into v;
  end if;

  insert into public.gas_versions (app_key, name, version, updated_at, updated_by) values (a.app_key, sh, v, now(), uid)
  on conflict (app_key, name) do update set version = excluded.version, updated_at = now(), updated_by = uid;
  if p_redo then
    update public.audit_log set undone_at = null, undone_by = null, redo_data = null where id = p_id;
  else
    -- রিডুর জন্য যা সরে গেল/বদলে গেল সেটা রাখা (শুধু Add / Edit এর ক্ষেত্রে)
    update public.audit_log set undone_at = now(), undone_by = uid, redo_data = case when a.action = 'Delete' then null else cur end where id = p_id;
  end if;
  select email, coalesce(nullif(full_name, ''), email) into v_email, v_name from public.profiles where id = uid;
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, actor_id, actor_email, actor_name)
  values (a.app_key, a.table_name, a.entity, a.record_ref, 'Restore', null,
          jsonb_build_object('note', case when p_redo then 'Redo of log #' else 'Undo of log #' end || p_id || ' (' || a.action || ')'), uid, v_email, coalesce(v_name, 'System'));
  return jsonb_build_object('ok', true, 'sheet', sh);
end $$;
revoke execute on function public.scs_audit_apply(bigint, boolean) from public, anon;
grant execute on function public.scs_audit_apply(bigint, boolean) to authenticated;

create or replace function public.scs_audit_undo(p_id bigint) returns jsonb
language sql security definer set search_path = public as $$ select public.scs_audit_apply(p_id, false); $$;
create or replace function public.scs_audit_redo(p_id bigint) returns jsonb
language sql security definer set search_path = public as $$ select public.scs_audit_apply(p_id, true); $$;
revoke execute on function public.scs_audit_undo(bigint) from public, anon;
revoke execute on function public.scs_audit_redo(bigint) from public, anon;
grant execute on function public.scs_audit_undo(bigint) to authenticated;
grant execute on function public.scs_audit_redo(bigint) to authenticated;

-- স্বয়ংক্রিয় ছাঁটাই সবসময় চালু (বন্ধ করা যায় না): দিন + মোট সংখ্যা + প্রতি অ্যাপের সংখ্যা।
-- ডিফল্ট: ৩০ দিন · মোট ৩,০০০ · প্রতি অ্যাপ ৫০০ (Admin Console > Activity Log এ বদলানো যায়)
update public.sys_settings set value = value || jsonb_build_object('on', true) where key = 'audit_retention' and not coalesce((value ->> 'on')::boolean, false);
create or replace function public.scs_audit_retention_run() returns int
language plpgsql security definer set search_path = public as $$
declare c jsonb; n int := 0; m int; keep_max int; keep_app int; cut bigint; r record;
begin
  select value into c from public.sys_settings where key = 'audit_retention';
  begin execute 'delete from cron.job_run_details where end_time < now() - interval ''3 days'''; exception when others then null; end;
  c := coalesce(c, '{}'::jsonb);
  delete from public.audit_log where at < now() - make_interval(days => greatest(1, coalesce((c ->> 'days')::int, 30)));
  get diagnostics n = row_count;
  keep_app := greatest(100, coalesce((c ->> 'per_app')::int, 500));
  for r in select distinct app_key from public.audit_log loop
    select id into cut from public.audit_log where app_key = r.app_key order by id desc offset keep_app limit 1;
    if cut is not null then
      delete from public.audit_log where app_key = r.app_key and id <= cut;
      get diagnostics m = row_count; n := n + m;
    end if;
  end loop;
  keep_max := greatest(500, coalesce((c ->> 'max')::int, 3000));
  select id into cut from public.audit_log order by id desc offset keep_max limit 1;
  if cut is not null then
    delete from public.audit_log where id <= cut;
    get diagnostics m = row_count; n := n + m;
  end if;
  return n;
end $$;
revoke execute on function public.scs_audit_retention_run() from public, anon, authenticated;
do $$
begin
  begin perform cron.unschedule('scs-audit-retention'); exception when others then null; end;
  begin perform cron.schedule('scs-audit-retention', '17 */6 * * *', 'select public.scs_audit_retention_run()');   -- প্রতি ৬ ঘণ্টায়
  exception when others then raise notice 'Log clean-up job not scheduled (enable pg_cron): %', sqlerrm;
  end;
end $$;
select public.scs_audit_retention_run();

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 33; $$;

-- =====================================================================
--  v61: SCS Product Purchase — কোম্পানি থেকে প্রোডাক্ট ক্রয়ের হিসাব
--   * অ্যাপের সবাই দেখে, যোগ ও সংশোধন করে; ডিলিট শুধু অ্যাপের Admin / Super Admin
-- =====================================================================
insert into public.apps (key, name, name_bn, description, path, icon, color, sort_order) values
  ('product-purchase', 'SCS Product Purchase', 'এসসিএস প্রোডাক্ট পারচেস', 'Product purchase, payment, return, due and advance of every supplier company', '/apps/product-purchase/', 'logo', '#db2777', 14)
on conflict (key) do nothing;
insert into public.app_pins (app_key) select key from public.apps on conflict (app_key) do nothing;

create table if not exists public.purchase_companies (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (trim(name) <> ''),
  address        text not null default '',
  contact_person text not null default '',
  mobile         text not null default '',
  note           text not null default '',
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);
create unique index if not exists purchase_companies_name on public.purchase_companies (lower(trim(name)));

create table if not exists public.purchase_entries (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references public.purchase_companies (id) deferrable initially deferred,
  purchase_date   date not null default ((now() at time zone 'Asia/Dhaka')::date),
  product_name    text not null default '',          -- ফাঁকা = শুধু পেমেন্ট
  qty             numeric not null default 0,
  rate            numeric not null default 0,
  amount          numeric not null default 0,
  payment         numeric not null default 0,
  return_qty      numeric not null default 0,
  return_amount   numeric not null default 0,
  payment_date    date,
  payment_details text not null default '',
  remark          text not null default '',
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);
create index if not exists purchase_entries_company on public.purchase_entries (company_id, purchase_date, created_at);

do $$
declare t text; e text; ref text;
begin
  foreach t in array array['purchase_companies', 'purchase_entries'] loop
    e := case t when 'purchase_companies' then 'Company' else 'Purchase Entry' end;
    ref := case t when 'purchase_companies' then 'name' else 'product_name' end;
    execute format('drop trigger if exists aa_stamp on public.%I', t);
    execute format('create trigger aa_stamp before insert or update on public.%I for each row execute function public.stamp_row()', t);
    execute format('drop trigger if exists zz_audit on public.%I', t);
    execute format('create trigger zz_audit after insert or update or delete on public.%I for each row execute function public.audit_trigger(''product-purchase'', %L, %L)', t, e, ref);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists scs_pp_read on public.%I', t);
    execute format('drop policy if exists scs_pp_insert on public.%I', t);
    execute format('drop policy if exists scs_pp_update on public.%I', t);
    execute format('drop policy if exists scs_pp_delete on public.%I', t);
    execute format('create policy scs_pp_read on public.%I for select to authenticated using (public.has_app(''product-purchase''))', t);
    execute format('create policy scs_pp_insert on public.%I for insert to authenticated with check (public.has_app(''product-purchase''))', t);
    execute format('create policy scs_pp_update on public.%I for update to authenticated using (public.has_app(''product-purchase'')) with check (public.has_app(''product-purchase''))', t);
    execute format('create policy scs_pp_delete on public.%I for delete to authenticated using (public.has_app(''product-purchase'', ''admin''))', t);
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
       and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 34; $$;

-- =====================================================================
--  v65: Activity Log থেকে সব অ্যাপের Undo / Restore / Redo + লগ ৩/৫/৭… দিনে নিজে থেকে মোছা
--   * আগে শুধু "শিট" ভিত্তিক অ্যাপের লগ ফেরানো যেত; Product Purchase, Daily Visit, Leave, Attendance,
--     Chemical Order, Monthly Report ইত্যাদির ডিলিট করা জিনিস ফেরানোর কোনো উপায় ছিল না
--   * টেবিলের অ্যাপে ফেরাতে পারেন অ্যাপের Admin / Super Admin
-- =====================================================================
create or replace function public.gas_commit(p_app text, p_sheets jsonb, p_props jsonb, p_audit jsonb, p_via text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s jsonb; p jsonb; a jsonb; cur bigint; out jsonb := '{}'::jsonb; v bigint; ch text[];
  v_uid uuid := auth.uid(); v_email text; v_name text;
begin
  if not public.has_app(p_app) then
    if p_via is null or not public.gas_can(p_app, true, p_via) then raise exception 'No access to this app'; end if;
    p_props := '[]'::jsonb;
  end if;
  for s in select * from jsonb_array_elements(coalesce(p_sheets, '[]'::jsonb)) loop
    select version into cur from public.gas_sheets where app_key = p_app and name = s ->> 'name' for update;
    if coalesce(cur, 0) <> coalesce((s ->> 'base')::bigint, 0) then
      raise exception 'SCS_CONFLICT %', s ->> 'name';
    end if;
    ch := null;
    if jsonb_typeof(s -> 'chunks') = 'array' then
      ch := array(select jsonb_array_elements_text(s -> 'chunks'));
      if exists (select 1 from unnest(ch) as x(hh) where not exists (
          select 1 from public.gas_chunks g where g.app_key = p_app and g.name = s ->> 'name' and g.h = x.hh)) then
        raise exception 'SCS_CONFLICT % (missing part)', s ->> 'name';
      end if;
    end if;
    if coalesce((s ->> 'deleted')::boolean, false) then
      delete from public.gas_sheets where app_key = p_app and name = s ->> 'name';
      delete from public.gas_chunks where app_key = p_app and name = s ->> 'name';
      v := coalesce(cur, 0) + 1;
    elsif cur is null then
      insert into public.gas_sheets (app_key, name, idx, data, meta, version, updated_by, chunks)
      values (p_app, s ->> 'name', coalesce((s ->> 'idx')::int, 0), case when ch is null then coalesce(s -> 'data', '[]'::jsonb) else '[]'::jsonb end,
              coalesce(s -> 'meta', '{}'::jsonb), 1, v_uid, ch);
      v := 1;
    else
      update public.gas_sheets set
        data = case when ch is not null then '[]'::jsonb else coalesce(s -> 'data', data) end,
        chunks = case when ch is not null then ch when s ? 'data' then null else chunks end,
        meta = coalesce(s -> 'meta', meta), idx = coalesce((s ->> 'idx')::int, idx), version = version + 1, updated_at = now(), updated_by = v_uid
      where app_key = p_app and name = s ->> 'name' returning version into v;
    end if;
    perform public.gas_chunks_gc(p_app, s ->> 'name');
    insert into public.gas_versions (app_key, name, version, updated_at, updated_by) values (p_app, s ->> 'name', v, now(), v_uid)
    on conflict (app_key, name) do update set version = excluded.version, updated_at = now(), updated_by = v_uid;
    out := out || jsonb_build_object(s ->> 'name', v);
  end loop;
  for p in select * from jsonb_array_elements(coalesce(p_props, '[]'::jsonb)) loop
    if (p ->> 'scope') <> 'script' and (p ->> 'scope') <> 'user:' || v_uid::text then continue; end if;
    if p -> 'value' is null or jsonb_typeof(p -> 'value') = 'null' then
      delete from public.gas_props where app_key = p_app and scope = p ->> 'scope' and key = p ->> 'key';
    else
      insert into public.gas_props (app_key, scope, key, value, updated_at, updated_by) values (p_app, p ->> 'scope', p ->> 'key', p ->> 'value', now(), v_uid)
      on conflict (app_key, scope, key) do update set value = excluded.value, updated_at = now(), updated_by = v_uid;
    end if;
  end loop;
  if jsonb_array_length(coalesce(p_props, '[]'::jsonb)) > 0 then
    insert into public.gas_versions (app_key, name, version, updated_at, updated_by) values (p_app, '#props', 1, now(), v_uid)
    on conflict (app_key, name) do update set version = public.gas_versions.version + 1, updated_at = now(), updated_by = v_uid;
  end if;
  if jsonb_array_length(coalesce(p_audit, '[]'::jsonb)) > 0 then
    select email, coalesce(nullif(full_name, ''), email) into v_email, v_name from public.profiles where id = v_uid;
    for a in select * from jsonb_array_elements(p_audit) limit 5000 loop
      insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, changed_fields, actor_id, actor_email, actor_name)
      values (p_app, 'sheet:' || coalesce(a ->> 'sheet', ''), coalesce(a ->> 'entity', a ->> 'sheet'), left(coalesce(a ->> 'ref', ''), 200),
              coalesce(a ->> 'action', 'Edit'), public.scs_mask_secrets(a -> 'before'), public.scs_mask_secrets(a -> 'after'),
              case when jsonb_typeof(a -> 'fields') = 'array' then array(select jsonb_array_elements_text(a -> 'fields')) else null end,
              v_uid, v_email, coalesce(v_name, 'System'));
    end loop;
  end if;
  return out;
end $$;
revoke execute on function public.gas_commit(text, jsonb, jsonb, jsonb, text) from public, anon;

-- লগে লুকানো (পিন/পাসওয়ার্ড/ছবি) মান ফেরানোর সময় আসল মান নষ্ট করবে না
create or replace function public.scs_unmask(j jsonb, cur jsonb) returns jsonb
language plpgsql immutable as $$
declare o jsonb; k text; v jsonb; r jsonb; i int;
begin
  if j is null then return null; end if;
  if jsonb_typeof(j) = 'string' and (j #>> '{}') in ('•••• (hidden)', '[image]') then return cur; end if;
  if jsonb_typeof(j) = 'object' then
    o := '{}'::jsonb;
    for k, v in select * from jsonb_each(j) loop
      r := public.scs_unmask(v, cur -> k);
      if r is not null then o := o || jsonb_build_object(k, r); end if;
    end loop;
    return o;
  end if;
  if jsonb_typeof(j) = 'array' then
    o := '[]'::jsonb; i := 0;
    for v in select * from jsonb_array_elements(j) loop
      o := o || jsonb_build_array(coalesce(public.scs_unmask(v, cur -> i), '""'::jsonb));
      i := i + 1;
    end loop;
    return o;
  end if;
  return j;
end $$;

-- শিটের টুকরোর ভেতরে সবচেয়ে মিলে যাওয়া রো (চাবি এক হলেও ভুল রো যেন না বদলায়)
create or replace function public.scs_row_match(p_rows jsonb, p_from int, p_key int, p_ref text, p_exp jsonb, out idx int, out score int)
language plpgsql immutable as $$
declare j int; r jsonb; s int; n int;
begin
  score := -1;
  for j in p_from .. coalesce(jsonb_array_length(p_rows), 0) - 1 loop
    r := p_rows -> j;
    if p_ref !~ '^#' and not coalesce((r -> p_key ->> '$d') = p_ref or trim(r -> p_key #>> '{}') = p_ref, false) then continue; end if;
    if p_exp is null then s := 0;
    elsif r = p_exp then s := 1000000;
    else
      n := greatest(jsonb_array_length(r), jsonb_array_length(p_exp));
      select count(*) into s from generate_series(0, n - 1) i where (r -> i) is not distinct from (p_exp -> i);
      if p_ref ~ '^#' and s * 2 <= n then continue; end if;
    end if;
    if s > score then idx := j; score := s; end if;
  end loop;
end $$;

-- টেবিলের অ্যাপ: ডিলিট ফেরানো = আবার ঢোকানো, এডিট ফেরানো = আগের মান, যোগ ফেরানো = সরানো
create or replace function public.scs_audit_apply_table(p_id bigint, p_redo boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.audit_log; tbl text; cond text; src jsonb; cur jsonb; row_ jsonb; cols text; sets text; op text; uid uuid := auth.uid(); parent bigint;
begin
  select * into a from public.audit_log where id = p_id;
  tbl := a.table_name;
  if tbl not in ('chem_products', 'chem_sellers', 'chem_orders', 'chem_settings', 'att_employees', 'att_records', 'att_settings',
      'mr_month_data', 'mr_settings', 'leave_employees', 'leave_applications', 'leave_settings', 'leave_signatures',
      'visit_entries', 'purchase_companies', 'purchase_entries', 'sys_settings', 'apps', 'app_access', 'notif_rules', 'brand_assets')
     or to_regclass('public.' || tbl) is null then
    raise exception 'This kind of entry cannot be restored. / এই ধরনের লগ থেকে ফেরানো যায় না।';
  end if;
  -- v76: সাধারণ ইউজার টেবিলের অ্যাপে শুধু নিজের মোছা জিনিস ফেরায় (অ্যাপের জমা / অনুমোদনের নিয়ম যেন না ভাঙে)
  if not (public.is_super_admin() or (a.app_key <> 'core' and public.has_app(a.app_key, 'admin'))
      or (a.action = 'Delete' and a.actor_id = uid and public.has_app(a.app_key) and tbl !~ '_(settings|signatures)$'
          and not (p_redo and tbl = 'visit_entries'))) then
    raise exception 'Only the app Admin or Super Admin can do this. / শুধু অ্যাপের Admin বা Super Admin পারবেন।';
  end if;
  op := case when a.action = 'Edit' then 'update' when (a.action = 'Delete') <> p_redo then 'insert' else 'delete' end;

  src := coalesce(a.old_data, a.new_data);
  select string_agg(format('t.%I::text = %L', att.attname, src ->> att.attname::text), ' and ') into cond
    from pg_index i join pg_attribute att on att.attrelid = i.indrelid and att.attnum = any (i.indkey)
   where i.indrelid = to_regclass('public.' || tbl) and i.indisprimary;
  if cond is null then raise exception 'This table has no key. / ফেরানো যাচ্ছে না।'; end if;
  execute format('select to_jsonb(t) from public.%I t where %s for update', tbl, cond) into cur;

  perform set_config('scs.restoring', '1', true);   -- ফেরানোর কাজে নতুন করে Add/Edit লগ বা নোটিফিকেশন হবে না
  if op = 'insert' then
    if cur is not null then raise exception 'It is already there. / এটা আগেই আছে।'; end if;
    row_ := public.scs_unmask(case when p_redo then coalesce(a.redo_data, a.new_data) else a.old_data end, '{}'::jsonb);
    -- কোম্পানিসহ মোছা হলে আগে কোম্পানিটা ফেরে
    if tbl = 'purchase_entries' and not exists (select 1 from public.purchase_companies where id::text = row_ ->> 'company_id') then
      select id into parent from public.audit_log
        where table_name = 'purchase_companies' and action = 'Delete' and undone_at is null and old_data ->> 'id' = row_ ->> 'company_id'
        order by id desc limit 1;
      if parent is null then raise exception 'Its company is deleted — restore the company first. / আগে কোম্পানিটা ফেরত আনুন।'; end if;
      perform public.scs_audit_apply_table(parent, false);
      perform set_config('scs.restoring', '1', true);
    end if;
    select string_agg(quote_ident(attname), ', ' order by attnum) into cols from pg_attribute
     where attrelid = to_regclass('public.' || tbl) and attnum > 0 and not attisdropped and attgenerated = '' and row_ ? attname::text;
    begin
      execute format('insert into public.%I (%s)%s select %s from jsonb_populate_record(null::public.%I, $1)', tbl, cols,
        case when exists (select 1 from pg_attribute where attrelid = to_regclass('public.' || tbl) and attidentity = 'a') then ' overriding system value' else '' end,
        cols, tbl) using row_;
    exception
      when unique_violation then raise exception 'Another entry with the same name / number is already there. / একই নাম বা নম্বরের আরেকটা এন্ট্রি আছে।';
      when foreign_key_violation then raise exception 'Something it belongs to was deleted — restore that first. / যার অংশ ছিল সেটা আগে ফেরত আনুন।';
    end;
  elsif op = 'update' then
    if cur is null then raise exception 'The entry was deleted later — restore the delete first. / পরে মুছে ফেলা হয়েছে, আগে ডিলিটটা ফেরান।'; end if;
    row_ := public.scs_unmask(case when p_redo then a.redo_data else a.old_data end, cur);
    if row_ is null then raise exception 'Nothing saved to restore. / ফেরানোর মতো কিছু রাখা নেই।'; end if;
    select string_agg(format('%I = s.%I', attname, attname), ', ') into sets from pg_attribute
     where attrelid = to_regclass('public.' || tbl) and attnum > 0 and not attisdropped and attgenerated = '' and attidentity <> 'a'
       and attname::text = any (coalesce(a.changed_fields, '{}'::text[])) and row_ ? attname::text;
    if sets is null then raise exception 'Nothing to change. / বদলানোর কিছু নেই।'; end if;
    if exists (select 1 from pg_attribute where attrelid = to_regclass('public.' || tbl) and attname = 'updated_at' and not attisdropped) then
      sets := sets || ', updated_at = now()';
    end if;
    execute format('update public.%I t set %s from jsonb_populate_record(null::public.%I, $1) s where %s', tbl, sets, tbl, cond) using row_;
  else
    if cur is null then raise exception 'It is not there any more. / এটা আর নেই।'; end if;
    begin
      set constraints all immediate;
      execute format('delete from public.%I t where %s', tbl, cond);
    exception when foreign_key_violation then raise exception 'Other entries use it — remove those first. / এর ভেতরে অন্য এন্ট্রি আছে, আগে সেগুলো সরান।';
    end;
  end if;
  perform set_config('scs.restoring', '0', true);

  if p_redo then
    update public.audit_log set undone_at = null, undone_by = null, redo_data = null where id = p_id;
  else
    update public.audit_log set undone_at = now(), undone_by = uid,
      redo_data = case when a.action = 'Delete' then null else public.scs_mask_secrets(cur) end where id = p_id;
  end if;
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, new_data, actor_id, actor_email, actor_name)
  select a.app_key, tbl, a.entity, a.record_ref, 'Restore',
         jsonb_build_object('note', case when p_redo then 'Redo of log #' else 'Undo of log #' end || p_id || ' (' || a.action || ')'),
         uid, p.email, coalesce(nullif(p.full_name, ''), p.email) from public.profiles p where p.id = uid;
  return jsonb_build_object('ok', true, 'table', tbl);
end $$;
revoke execute on function public.scs_audit_apply_table(bigint, boolean) from public, anon, authenticated;

create or replace function public.scs_audit_apply_sheet(p_id bigint, p_redo boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.audit_log; sh text; k int; ref text; raw jsonb; expd jsonb; cur jsonb; uid uuid := auth.uid(); op text;
  s public.gas_sheets; ch text[]; cd jsonb; best jsonb; ci int; fc int; fj int; bs int := -1; m record;
  d jsonb; v bigint; h2 text; v_email text; v_name text; meta jsonb; same boolean := false; keyed boolean := false;
begin
  select * into a from public.audit_log where id = p_id;
  if not (public.is_super_admin() or public.has_app(a.app_key, 'admin') or (a.actor_id = uid and public.has_app(a.app_key))) then
    raise exception 'Only the app Admin or the person who made this change can do this. / শুধু অ্যাপের Admin বা যিনি পরিবর্তন করেছেন তিনি পারবেন।';
  end if;
  sh := substr(a.table_name, 7);
  meta := case when a.action = 'Add' then a.new_data else a.old_data end;
  if meta is null or not (meta ? '__key') then raise exception 'This is an older entry without the full row — it cannot be restored. / পুরনো লগ, পুরো রো রাখা নেই — ফেরানো যাবে না।'; end if;
  k := (meta ->> '__key')::int;
  ref := rtrim(coalesce(a.record_ref, ''), '′');
  op := case when a.action = 'Edit' then 'update' when (a.action = 'Delete') <> p_redo then 'insert' else 'delete' end;
  -- raw = যা বসবে, expd = এখন যে রো থাকার কথা
  if op = 'insert' then
    raw := case when p_redo then coalesce(a.redo_data, a.new_data -> '__row') else a.old_data -> '__row' end;
  elsif op = 'update' then
    raw := case when p_redo then a.redo_data else a.old_data -> '__row' end;
    expd := case when p_redo then a.old_data -> '__row' else coalesce(a.new_data -> '__row', a.old_data -> '__row') end;
  else
    expd := meta -> '__row';
  end if;
  if op <> 'delete' and raw is null then raise exception 'The full row was not saved. / পুরো রো রাখা নেই।'; end if;
  select * into s from public.gas_sheets where app_key = a.app_key and name = sh for update;
  if s.app_key is null then raise exception 'Sheet not found: %', sh; end if;
  ch := s.chunks;

  if ch is null or cardinality(ch) = 0 then
    d := s.data;
    if op = 'insert' then
      raw := public.scs_unmask(raw, '[]'::jsonb);
      select * into m from public.scs_row_match(d, 1, k, ref, raw);
      same := coalesce(m.score, -1) = 1000000; keyed := m.idx is not null;
    else
      select * into m from public.scs_row_match(d, 1, k, ref, expd);
      fj := m.idx;
    end if;
  else
    for ci in 1 .. cardinality(ch) loop
      select data into cd from public.gas_chunks where app_key = a.app_key and name = sh and h = ch[ci];
      if op = 'insert' then
        select * into m from public.scs_row_match(cd, case when ci = 1 then 1 else 0 end, k, ref, public.scs_unmask(raw, '[]'::jsonb));
        same := same or coalesce(m.score, -1) = 1000000; keyed := keyed or m.idx is not null;
      else
        select * into m from public.scs_row_match(cd, case when ci = 1 then 1 else 0 end, k, ref, expd);
        if m.idx is not null and m.score > bs then fc := ci; fj := m.idx; bs := m.score; best := cd; end if;
      end if;
    end loop;
    if op = 'insert' then raw := public.scs_unmask(raw, '[]'::jsonb); end if;
  end if;

  if op = 'insert' then
    if same then raise exception 'This row is already there. / রো টা আগেই আছে।'; end if;
    if keyed and ref !~ '^#' and not (meta ? '__dup') and coalesce(a.record_ref, '') not like '%′'
       and not exists (select 1 from public.audit_log x where x.app_key = a.app_key and x.table_name = a.table_name and x.record_ref = ref || '′') then
      raise exception 'A row with the same ID is already there. / একই আইডির রো আগেই আছে।';
    end if;
  elsif fj is null then
    raise exception 'The row was not found (maybe deleted later). / রো পাওয়া যায়নি (পরে হয়তো মুছে গেছে)।';
  end if;

  if ch is null or cardinality(ch) = 0 then
    if op = 'insert' then d := d || jsonb_build_array(raw);
    elsif op = 'update' then cur := d -> fj; d := jsonb_set(d, array[fj::text], public.scs_unmask(raw, cur));
    else cur := d -> fj; d := d - fj; end if;
    update public.gas_sheets set data = d, version = version + 1, updated_at = now(), updated_by = uid
      where app_key = a.app_key and name = sh returning version into v;
  else
    if op = 'insert' then
      fc := cardinality(ch);
      select data into cd from public.gas_chunks where app_key = a.app_key and name = sh and h = ch[fc];
      cd := coalesce(cd, '[]'::jsonb) || jsonb_build_array(raw);
    else
      cd := best; cur := cd -> fj;
      if op = 'update' then cd := jsonb_set(cd, array[fj::text], public.scs_unmask(raw, cur)); else cd := cd - fj; end if;
    end if;
    h2 := 'u' || substr(md5(random()::text || clock_timestamp()::text), 1, 15) || jsonb_array_length(cd)::text;
    insert into public.gas_chunks (app_key, name, h, data) values (a.app_key, sh, h2, cd);
    ch[fc] := h2;
    update public.gas_sheets set chunks = ch, version = version + 1, updated_at = now(), updated_by = uid
      where app_key = a.app_key and name = sh returning version into v;
  end if;

  insert into public.gas_versions (app_key, name, version, updated_at, updated_by) values (a.app_key, sh, v, now(), uid)
  on conflict (app_key, name) do update set version = excluded.version, updated_at = now(), updated_by = uid;
  if p_redo then
    update public.audit_log set undone_at = null, undone_by = null, redo_data = null where id = p_id;
  else
    update public.audit_log set undone_at = now(), undone_by = uid, redo_data = case when a.action = 'Delete' then null else cur end where id = p_id;
  end if;
  select email, coalesce(nullif(full_name, ''), email) into v_email, v_name from public.profiles where id = uid;
  insert into public.audit_log (app_key, table_name, entity, record_ref, action, new_data, actor_id, actor_email, actor_name)
  values (a.app_key, a.table_name, a.entity, a.record_ref, 'Restore',
          jsonb_build_object('note', case when p_redo then 'Redo of log #' else 'Undo of log #' end || p_id || ' (' || a.action || ')'), uid, v_email, coalesce(v_name, 'System'));
  return jsonb_build_object('ok', true, 'sheet', sh);
end $$;
revoke execute on function public.scs_audit_apply_sheet(bigint, boolean) from public, anon, authenticated;

create or replace function public.scs_audit_apply(p_id bigint, p_redo boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.audit_log; r jsonb; x record;
begin
  select * into a from public.audit_log where id = p_id for update;
  if a.id is null then raise exception 'Log entry not found. / লগ পাওয়া যায়নি।'; end if;
  if p_redo and a.undone_at is null then raise exception 'Nothing to redo. / রিডু করার কিছু নেই।'; end if;
  if not p_redo and a.undone_at is not null then raise exception 'Already restored. / আগেই ফেরানো হয়েছে।'; end if;
  if a.action not in ('Add', 'Edit', 'Delete') then raise exception 'This entry cannot be restored. / এই লগ থেকে ফেরানো যায় না।'; end if;
  if a.table_name not like 'sheet:%' then return public.scs_audit_apply_table(p_id, p_redo); end if;
  r := public.scs_audit_apply_sheet(p_id, p_redo);
  -- একই কাজে একই আইডির যা যা মুছেছিল (যেমন কোটেশনের তালিকা + ভেতরের লেখা) সব একসাথে ফেরে / আবার মোছে
  if a.action = 'Delete' and rtrim(coalesce(a.record_ref, ''), '′') !~ '^(#|$)' then
    for x in select id from public.audit_log
        where id <> a.id and app_key = a.app_key and action = 'Delete' and table_name like 'sheet:%' and actor_id is not distinct from a.actor_id
          and rtrim(coalesce(record_ref, ''), '′') = rtrim(a.record_ref, '′') and at between a.at - interval '5 seconds' and a.at + interval '5 seconds'
          and (undone_at is not null) = p_redo
        order by id loop
      begin perform public.scs_audit_apply_sheet(x.id, p_redo); exception when others then null; end;
    end loop;
  end if;
  return r;
end $$;
revoke execute on function public.scs_audit_apply(bigint, boolean) from public, anon;
grant execute on function public.scs_audit_apply(bigint, boolean) to authenticated;

-- পুরনো লগ নিজে থেকে মোছা: cron (প্রতি ৬ ঘণ্টা) ছাড়াও অ্যাপ খুললে (cron বন্ধ থাকলেও কাজ হয়)
create or replace function public.scs_audit_tick(p_force boolean default false) returns int
language plpgsql security definer set search_path = public as $$
declare last_ timestamptz;
begin
  if auth.uid() is null then return 0; end if;
  select (value #>> '{}')::timestamptz into last_ from public.sys_settings where key = 'audit_last_clean';
  if not (p_force and public.is_super_admin()) and last_ is not null and last_ > now() - interval '6 hours' then return 0; end if;
  perform set_config('scs.restoring', '1', true);
  insert into public.sys_settings (key, value) values ('audit_last_clean', to_jsonb(now()))
  on conflict (key) do update set value = excluded.value;
  perform set_config('scs.restoring', '0', true);
  return public.scs_audit_retention_run();
end $$;
revoke execute on function public.scs_audit_tick(boolean) from public, anon;
grant execute on function public.scs_audit_tick(boolean) to authenticated;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 35; $$;

-- =====================================================================
--  v67: SCS Submit Workorder — Workspace / Quotation এর মতো ডকুমেন্ট অ্যাপ (নিজের আলাদা ডাটা)
--   * নম্বর: SCSWO No:YYYY-MM-01
-- =====================================================================
insert into public.apps (key, name, name_bn, description, path, icon, color, sort_order) values
  ('submit-workorder', 'SCS Submit Workorder', 'এসসিএস সাবমিট ওয়ার্কঅর্ডার', 'Work orders on letterhead, folders, PDF, Word & archive', '/apps/submit-workorder/', 'logo', '#be185d', 15)
on conflict (key) do nothing;
insert into public.app_pins (app_key) select key from public.apps on conflict (app_key) do nothing;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 36; $$;

-- =====================================================================
--  v70: SCS Daily Visit — ভিজিটে উপস্থিত ব্যক্তি ও আপ্যায়ন খরচ
--   * মাসের মোট খরচ SCS Monthly Report → Monthly Salary → Engineer & Contractor Tea-bill কলামে যায়
-- =====================================================================
alter table public.visit_entries add column if not exists guests   jsonb         not null default '[]'::jsonb;   -- [{role, name}]
alter table public.visit_entries add column if not exists ent_cost numeric(12,2) not null default 0;

create or replace function public.visit_cost_month(p_month text)
returns table (employee_id text, full_name text, total numeric)
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(trim(p.employee_id), ''), max(v.visitor_emp_id), ''),
         coalesce(nullif(trim(p.full_name), ''), max(v.visitor_name), ''),
         sum(v.ent_cost)
  from public.visit_entries v
  left join public.profiles p on p.id = v.user_id
  where (public.has_app('monthly-report') or public.has_app('daily-report'))
    and v.status = 'Submitted' and v.ent_cost > 0
    and to_char(v.visit_date, 'YYYY-MM') = p_month
  group by v.user_id, p.employee_id, p.full_name;
$$;
revoke execute on function public.visit_cost_month(text) from public, anon;
grant execute on function public.visit_cost_month(text) to authenticated;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 37; $$;

-- =====================================================================
--  v71: SCS Daily Visit — প্রত্যেকের নিজের অটো সিরিয়াল, "পড়েছি / গ্রহণ করলাম" চিহ্ন
-- =====================================================================
alter table public.visit_entries add column if not exists read_at       timestamptz;
alter table public.visit_entries add column if not exists read_by       uuid;
alter table public.visit_entries add column if not exists read_by_name  text not null default '';
alter table public.visit_entries add column if not exists serial_before_v71 int;   -- আগের হাতে লেখা সিরিয়াল (হারায় না)

create or replace function public.visit_entries_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare p public.profiles;
begin
  if current_setting('scs.restoring', true) = '1' or auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.user_id := auth.uid(); new.status := 'Draft'; new.submitted_at := null;
    new.read_at := null; new.read_by := null; new.read_by_name := '';
    select * into p from public.profiles where id = new.user_id;
    new.visitor_name := coalesce(nullif(trim(p.full_name), ''), p.email, '');
    new.visitor_designation := coalesce(p.designation, '');
    new.visitor_emp_id := coalesce(p.employee_id, '');
    perform pg_advisory_xact_lock(hashtext('visit-serial:' || new.user_id::text));
    select coalesce(max(serial), 0) + 1 into new.serial from public.visit_entries where user_id = new.user_id;
  else
    new.user_id := old.user_id; new.visitor_name := old.visitor_name;
    new.visitor_designation := old.visitor_designation; new.visitor_emp_id := old.visitor_emp_id;
    new.serial := old.serial;
    if new.status = 'Submitted' and old.status = 'Draft' then new.submitted_at := now();
    elsif new.status = 'Draft' then new.submitted_at := null;
    else new.submitted_at := old.submitted_at; end if;
    if new.status = 'Draft' then
      new.read_at := null; new.read_by := null; new.read_by_name := '';
    elsif coalesce(current_setting('scs.visit_read', true), '') <> '1' then
      new.read_at := old.read_at; new.read_by := old.read_by; new.read_by_name := old.read_by_name;
    end if;
  end if;
  if new.status = 'Submitted' and trim(new.project_name) = '' then
    raise exception 'Project name is required. / প্রজেক্টের নাম দিন।';
  end if;
  return new;
end $$;

create or replace function public.visit_mark_read(p_ids uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int; who text;
begin
  if not public.has_app('daily-report', 'admin') then raise exception 'Admin access required'; end if;
  select coalesce(nullif(trim(full_name), ''), email, '') into who from public.profiles where id = auth.uid();
  perform set_config('scs.visit_read', '1', true);
  update public.visit_entries set read_at = now(), read_by = auth.uid(), read_by_name = coalesce(who, '')
   where id = any(p_ids) and status = 'Submitted' and read_at is null;
  get diagnostics n = row_count;
  perform set_config('scs.visit_read', '', true);
  return n;
end $$;
revoke execute on function public.visit_mark_read(uuid[]) from public, anon;
grant execute on function public.visit_mark_read(uuid[]) to authenticated;

-- আগের ভিজিটগুলোর সিরিয়াল একবারই নতুন করে সাজানো (প্রত্যেকের ১, ২, ৩ …); আবার চালালে কিছু হয় না
do $$
begin
  if not exists (select 1 from public.sys_settings where key = 'visit_serial_v71') then
    perform set_config('scs.restoring', '1', true);   -- এই কাজ Activity Log ভরাবে না
    with n as (
      select id, row_number() over (partition by user_id order by visit_date, serial, created_at, id) as rn
        from public.visit_entries
    )
    update public.visit_entries v set serial_before_v71 = v.serial, serial = n.rn from n where n.id = v.id;
    insert into public.sys_settings (key, value) values ('visit_serial_v71', 'true'::jsonb) on conflict (key) do nothing;
    perform set_config('scs.restoring', '', true);
  end if;
end $$;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 38; $$;

-- =====================================================================
--  v73: SCS Daily Visit — একবার সাবমিট করা রিপোর্ট সাধারণ ইউজার ডিলিট করতে পারে না
--   * ফেরত (Send back) দিলে ইউজার শুধু সংশোধন করে আবার সাবমিট করতে পারে
-- =====================================================================
alter table public.visit_entries add column if not exists returned_at timestamptz;

create or replace function public.visit_entries_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare p public.profiles;
begin
  if current_setting('scs.restoring', true) = '1' or auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.user_id := auth.uid(); new.status := 'Draft'; new.submitted_at := null;
    new.read_at := null; new.read_by := null; new.read_by_name := ''; new.returned_at := null;
    select * into p from public.profiles where id = new.user_id;
    new.visitor_name := coalesce(nullif(trim(p.full_name), ''), p.email, '');
    new.visitor_designation := coalesce(p.designation, '');
    new.visitor_emp_id := coalesce(p.employee_id, '');
    perform pg_advisory_xact_lock(hashtext('visit-serial:' || new.user_id::text));
    select coalesce(max(serial), 0) + 1 into new.serial from public.visit_entries where user_id = new.user_id;
  else
    new.user_id := old.user_id; new.visitor_name := old.visitor_name;
    new.visitor_designation := old.visitor_designation; new.visitor_emp_id := old.visitor_emp_id;
    new.serial := old.serial;
    -- সাবমিট করা রিপোর্ট খসড়া হয় শুধু "ফেরত দিন" এ; তখন চিহ্ন বসে আর থেকে যায়
    if old.status = 'Submitted' and new.status = 'Draft' then new.returned_at := now();
    else new.returned_at := old.returned_at; end if;
    if new.status = 'Submitted' and old.status = 'Draft' then new.submitted_at := now();
    elsif new.status = 'Draft' then new.submitted_at := null;
    else new.submitted_at := old.submitted_at; end if;
    if new.status = 'Draft' then
      new.read_at := null; new.read_by := null; new.read_by_name := '';
    elsif coalesce(current_setting('scs.visit_read', true), '') <> '1' then
      new.read_at := old.read_at; new.read_by := old.read_by; new.read_by_name := old.read_by_name;
    end if;
  end if;
  if new.status = 'Submitted' and trim(new.project_name) = '' then
    raise exception 'Project name is required. / প্রজেক্টের নাম দিন।';
  end if;
  return new;
end $$;

drop policy if exists scs_visit_delete on public.visit_entries;
create policy scs_visit_delete on public.visit_entries for delete to authenticated
  using (public.has_app('daily-report') and (
    (user_id = auth.uid() and status = 'Draft' and (returned_at is null or public.has_app('daily-report', 'admin')))
    or (status = 'Submitted' and public.has_app('daily-report', 'admin'))));

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 39; $$;

-- =====================================================================
--  v74: বড় ডকুমেন্ট সেভে "canceling statement due to statement timeout"
--   * লগইন করা ইউজারের এক একটা কাজের সময়সীমা ৮ সেকেন্ড থেকে ৩০ সেকেন্ড (বারবার চালালে ক্ষতি নেই)
-- =====================================================================
do $$ begin
  execute 'alter role authenticated set statement_timeout = ''30s''';
exception when others then raise notice 'statement_timeout not changed: %', sqlerrm;
end $$;
notify pgrst, 'reload config';

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 40; $$;

-- =====================================================================
--  v75: Trash — ডিলিট হওয়া সব কিছু এখানে জমে (নিজে থেকে মোছে না)
--   * ফেরত আনা / চিরতরে মোছা: শুধু Super Admin (Admin Console > Trash) + অ্যাডমিন পিন
--   * Activity Log থেকে আন্ডু / রিডু: ইউজার ও অ্যাপ Admin শুধু ১ দিন পর্যন্ত; Super Admin সবসময়
-- =====================================================================
create table if not exists public.scs_trash (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  app_key     text not null,
  kind        text not null,               -- table | row | sheet
  table_name  text not null,
  entity      text,
  record_ref  text,
  data        jsonb not null,
  info        jsonb,
  actor_id    uuid,
  actor_name  text,
  batch       bigint not null default txid_current(),
  restored_at timestamptz,
  restored_by uuid
);
create index if not exists scs_trash_list on public.scs_trash (at desc) where restored_at is null;
create index if not exists scs_trash_app on public.scs_trash (app_key, table_name, record_ref);
alter table public.scs_trash enable row level security;
-- অ্যাপের ভেতরের হিসাবের শিট (DB History, লগ, ব্যাকআপ, সেটিং …) Trash এ আসে না / দেখায় না
create or replace function public.scs_trash_noise(p_table text) returns boolean
language sql immutable as $$
  select p_table ~* '^sheet:.*(history|হিস্ট্রি|লগ|ব্যাকআপ|backup|audit|activity|presence|session|cache|recycle|trash|settings?|config|counter|sequence)'
      or p_table ~* '^sheet:(.*[ _])?(logs?|hist|locks?|titles|deleted)([ _].*)?$';
$$;
-- কে কত দিনের মধ্যে ফেরাতে পারবে: Super Admin ৭ দিন (সবার) · অ্যাপের Admin ৩ দিন (ওই অ্যাপের) · ইউজার ১ দিন (শুধু নিজের)
create or replace function public.scs_restore_window(p_app text, p_actor uuid) returns interval
language sql stable security definer set search_path = public as $$
  select case
    when public.is_super_admin() then interval '7 days'
    when p_app <> 'core' and public.has_app(p_app, 'admin') then interval '3 days'
    when p_actor = auth.uid() and (p_app = 'core' or public.has_app(p_app)) then interval '1 day'
  end;
$$;
revoke execute on function public.scs_restore_window(text, uuid) from public, anon;
grant execute on function public.scs_restore_window(text, uuid) to authenticated;
drop policy if exists scs_trash_read on public.scs_trash;
create policy scs_trash_read on public.scs_trash for select to authenticated
  using (not public.scs_trash_noise(table_name) and public.scs_restore_window(app_key, actor_id) is not null);

-- টেবিলের অ্যাপ: মোছা রো টা হুবহু (ছবিসহ) Trash এ
create or replace function public.scs_trash_tg() returns trigger
language plpgsql security definer set search_path = public as $$
declare j jsonb := to_jsonb(old);
begin
  if current_setting('scs.restoring', true) = '1' then return old; end if;
  insert into public.scs_trash (app_key, kind, table_name, entity, record_ref, data, info, actor_id, actor_name)
  values (tg_argv[0], 'table', tg_table_name, tg_argv[1], left(coalesce(j ->> tg_argv[2], ''), 200), j, public.scs_mask_secrets(j), auth.uid(),
          (select coalesce(nullif(full_name, ''), email) from public.profiles where id = auth.uid()));
  return old;
end $$;

do $$
declare x text[];
begin
  foreach x slice 1 in array array[
    ['chem_products', 'chemical-order', 'Product', 'name'], ['chem_sellers', 'chemical-order', 'Seller', 'name'],
    ['chem_orders', 'chemical-order', 'Order', 'order_no'], ['att_employees', 'attendance', 'Employee', 'name'],
    ['att_records', 'attendance', 'Attendance', 'date'], ['mr_month_data', 'monthly-report', 'Monthly Report', 'month'],
    ['leave_employees', 'leave', 'Employee', 'name'], ['leave_applications', 'leave', 'Leave', 'id'],
    ['leave_signatures', 'leave', 'Signature', 'name'], ['visit_entries', 'daily-report', 'Visit Report', 'project_name'],
    ['purchase_companies', 'product-purchase', 'Company', 'name'], ['purchase_entries', 'product-purchase', 'Purchase', 'product_name'],
    ['brand_assets', 'core', 'Asset', 'name'], ['profile_documents', 'core', 'Document', 'title']]
  loop
    if to_regclass('public.' || x[1]) is null then continue; end if;
    execute format('drop trigger if exists zy_trash on public.%I', x[1]);
    execute format('create trigger zy_trash after delete on public.%I for each row execute function public.scs_trash_tg(%L, %L, %L)', x[1], x[2], x[3], x[4]);
  end loop;
end $$;

-- শিটের অ্যাপ: gas_commit — আগের কাজই, সাথে মোছা রো / শিট Trash এ
create or replace function public.gas_commit(p_app text, p_sheets jsonb, p_props jsonb, p_audit jsonb, p_via text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s jsonb; p jsonb; a jsonb; cur bigint; out jsonb := '{}'::jsonb; v bigint; ch text[]; r jsonb;
  v_uid uuid := auth.uid(); v_email text; v_name text;
begin
  if not public.has_app(p_app) then
    if p_via is null or not public.gas_can(p_app, true, p_via) then raise exception 'No access to this app'; end if;
    p_props := '[]'::jsonb;
  end if;
  select email, coalesce(nullif(full_name, ''), email) into v_email, v_name from public.profiles where id = v_uid;
  for s in select * from jsonb_array_elements(coalesce(p_sheets, '[]'::jsonb)) loop
    select version into cur from public.gas_sheets where app_key = p_app and name = s ->> 'name' for update;
    if coalesce(cur, 0) <> coalesce((s ->> 'base')::bigint, 0) then
      raise exception 'SCS_CONFLICT %', s ->> 'name';
    end if;
    ch := null;
    if jsonb_typeof(s -> 'chunks') = 'array' then
      ch := array(select jsonb_array_elements_text(s -> 'chunks'));
      if exists (select 1 from unnest(ch) as x(hh) where not exists (
          select 1 from public.gas_chunks g where g.app_key = p_app and g.name = s ->> 'name' and g.h = x.hh)) then
        raise exception 'SCS_CONFLICT % (missing part)', s ->> 'name';
      end if;
    end if;
    if coalesce((s ->> 'deleted')::boolean, false) then
      if not public.scs_trash_noise('sheet:' || (s ->> 'name')) then
      insert into public.scs_trash (app_key, kind, table_name, entity, record_ref, data, info, actor_id, actor_name)
      select p_app, 'sheet', 'sheet:' || g.name, g.name, g.name, coalesce(public.gas_sheet_data(p_app, g.name), '[]'::jsonb),
             jsonb_build_object('__idx', g.idx, '__meta', g.meta), v_uid, coalesce(v_name, 'System')
        from public.gas_sheets g where g.app_key = p_app and g.name = s ->> 'name';
      end if;
      delete from public.gas_sheets where app_key = p_app and name = s ->> 'name';
      delete from public.gas_chunks where app_key = p_app and name = s ->> 'name';
      v := coalesce(cur, 0) + 1;
    elsif cur is null then
      insert into public.gas_sheets (app_key, name, idx, data, meta, version, updated_by, chunks)
      values (p_app, s ->> 'name', coalesce((s ->> 'idx')::int, 0), case when ch is null then coalesce(s -> 'data', '[]'::jsonb) else '[]'::jsonb end,
              coalesce(s -> 'meta', '{}'::jsonb), 1, v_uid, ch);
      v := 1;
    else
      update public.gas_sheets set
        data = case when ch is not null then '[]'::jsonb else coalesce(s -> 'data', data) end,
        chunks = case when ch is not null then ch when s ? 'data' then null else chunks end,
        meta = coalesce(s -> 'meta', meta), idx = coalesce((s ->> 'idx')::int, idx), version = version + 1, updated_at = now(), updated_by = v_uid
      where app_key = p_app and name = s ->> 'name' returning version into v;
    end if;
    perform public.gas_chunks_gc(p_app, s ->> 'name');
    insert into public.gas_versions (app_key, name, version, updated_at, updated_by) values (p_app, s ->> 'name', v, now(), v_uid)
    on conflict (app_key, name) do update set version = excluded.version, updated_at = now(), updated_by = v_uid;
    out := out || jsonb_build_object(s ->> 'name', v);
  end loop;
  for p in select * from jsonb_array_elements(coalesce(p_props, '[]'::jsonb)) loop
    if (p ->> 'scope') <> 'script' and (p ->> 'scope') <> 'user:' || v_uid::text then continue; end if;
    if p -> 'value' is null or jsonb_typeof(p -> 'value') = 'null' then
      delete from public.gas_props where app_key = p_app and scope = p ->> 'scope' and key = p ->> 'key';
    else
      insert into public.gas_props (app_key, scope, key, value, updated_at, updated_by) values (p_app, p ->> 'scope', p ->> 'key', p ->> 'value', now(), v_uid)
      on conflict (app_key, scope, key) do update set value = excluded.value, updated_at = now(), updated_by = v_uid;
    end if;
  end loop;
  if jsonb_array_length(coalesce(p_props, '[]'::jsonb)) > 0 then
    insert into public.gas_versions (app_key, name, version, updated_at, updated_by) values (p_app, '#props', 1, now(), v_uid)
    on conflict (app_key, name) do update set version = public.gas_versions.version + 1, updated_at = now(), updated_by = v_uid;
  end if;
  for a in select * from jsonb_array_elements(coalesce(p_audit, '[]'::jsonb)) limit 5000 loop
    insert into public.audit_log (app_key, table_name, entity, record_ref, action, old_data, new_data, changed_fields, actor_id, actor_email, actor_name)
    values (p_app, 'sheet:' || coalesce(a ->> 'sheet', ''), coalesce(a ->> 'entity', a ->> 'sheet'), left(coalesce(a ->> 'ref', ''), 200),
            coalesce(a ->> 'action', 'Edit'), public.scs_mask_secrets(a -> 'before'), public.scs_mask_secrets(a -> 'after'),
            case when jsonb_typeof(a -> 'fields') = 'array' then array(select jsonb_array_elements_text(a -> 'fields')) else null end,
            v_uid, v_email, coalesce(v_name, 'System'));
    if a ->> 'action' = 'Delete' and not coalesce((a ->> 'moved')::boolean, false) then
      r := coalesce(a -> 'full', a -> 'before' -> '__row');
      if jsonb_typeof(r) = 'array' and not public.scs_trash_noise('sheet:' || coalesce(a ->> 'sheet', '')) then
        insert into public.scs_trash (app_key, kind, table_name, entity, record_ref, data, info, actor_id, actor_name)
        values (p_app, 'row', 'sheet:' || coalesce(a ->> 'sheet', ''), coalesce(a ->> 'entity', a ->> 'sheet'), left(coalesce(a ->> 'ref', ''), 200),
                r, public.scs_mask_secrets((a -> 'before') - '__row'), v_uid, coalesce(v_name, 'System'));
      end if;
    end if;
  end loop;
  return out;
end $$;
revoke execute on function public.gas_commit(text, jsonb, jsonb, jsonb, text) from public, anon;

create or replace function public.scs_trash_pin_ok(p_app text, p_pin text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_pins where pin = p_pin
    and (app_key = p_app or not exists (select 1 from public.app_pins where app_key = p_app)));
$$;
revoke execute on function public.scs_trash_pin_ok(text, text) from public, anon, authenticated;

-- একটা জিনিস ফেরানো (ভেতরের কাজ)
create or replace function public.scs_trash_put_back(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare t public.scs_trash; s public.gas_sheets; sh text; tbl text; cols text; cond text; ex boolean; parent bigint;
  row_ jsonb; cd jsonb; ch text[]; h2 text; v bigint; uid uuid := auth.uid();
begin
  select * into t from public.scs_trash where id = p_id for update;
  if t.id is null or t.restored_at is not null then return; end if;
  if t.kind = 'table' then
    tbl := t.table_name;
    if to_regclass('public.' || tbl) is null then raise exception 'Table not found'; end if;
    row_ := public.scs_unmask(t.data, '{}'::jsonb);
    if tbl = 'purchase_entries' and not exists (select 1 from public.purchase_companies where id::text = row_ ->> 'company_id') then
      select id into parent from public.scs_trash where table_name = 'purchase_companies' and restored_at is null and data ->> 'id' = row_ ->> 'company_id' order by id desc limit 1;
      if parent is not null then perform public.scs_trash_put_back(parent); end if;
    end if;
    select string_agg(format('x.%I::text = %L', att.attname, row_ ->> att.attname::text), ' and ') into cond
      from pg_index i join pg_attribute att on att.attrelid = i.indrelid and att.attnum = any (i.indkey)
     where i.indrelid = to_regclass('public.' || tbl) and i.indisprimary;
    ex := false;
    if cond is not null then execute format('select exists (select 1 from public.%I x where %s)', tbl, cond) into ex; end if;
    if not ex then
      select string_agg(quote_ident(attname), ', ' order by attnum) into cols from pg_attribute
       where attrelid = to_regclass('public.' || tbl) and attnum > 0 and not attisdropped and attgenerated = '' and row_ ? attname::text;
      perform set_config('scs.restoring', '1', true);
      begin
        execute format('insert into public.%I (%s)%s select %s from jsonb_populate_record(null::public.%I, $1)', tbl, cols,
          case when exists (select 1 from pg_attribute where attrelid = to_regclass('public.' || tbl) and attidentity = 'a') then ' overriding system value' else '' end,
          cols, tbl) using row_;
      exception
        when unique_violation then raise exception 'Another entry with the same name / number is already there. / একই নাম বা নম্বরের আরেকটা এন্ট্রি আছে।';
        when foreign_key_violation then raise exception 'Restore what it belongs to first. / যার অংশ ছিল সেটা আগে ফেরত আনুন।';
      end;
      perform set_config('scs.restoring', '0', true);
    end if;
  else
    sh := substr(t.table_name, 7);
    select * into s from public.gas_sheets where app_key = t.app_key and name = sh for update;
    if t.kind = 'sheet' then
      if s.app_key is not null then raise exception 'A sheet with this name is already there. / এই নামের শিট আগেই আছে।'; end if;
      insert into public.gas_sheets (app_key, name, idx, data, meta, version, updated_by)
      values (t.app_key, sh, coalesce((t.info ->> '__idx')::int, 0), t.data, coalesce(t.info -> '__meta', '{}'::jsonb), 1, uid);
      v := 1;
    else
      if s.app_key is null then raise exception 'Restore its sheet first: % / আগে শিটটা ফেরত আনুন', sh; end if;
      ch := s.chunks;
      if ch is null or cardinality(ch) = 0 then
        if not exists (select 1 from jsonb_array_elements(s.data) e where e = t.data) then
          update public.gas_sheets set data = data || jsonb_build_array(t.data) where app_key = t.app_key and name = sh;
        end if;
      elsif not exists (select 1 from public.gas_chunks g cross join lateral jsonb_array_elements(g.data) e
                        where g.app_key = t.app_key and g.name = sh and g.h = any (ch) and e = t.data) then
        select data into cd from public.gas_chunks where app_key = t.app_key and name = sh and h = ch[cardinality(ch)];
        cd := coalesce(cd, '[]'::jsonb) || jsonb_build_array(t.data);
        h2 := 'u' || substr(md5(random()::text || clock_timestamp()::text), 1, 15) || jsonb_array_length(cd)::text;
        insert into public.gas_chunks (app_key, name, h, data) values (t.app_key, sh, h2, cd);
        ch[cardinality(ch)] := h2;
        update public.gas_sheets set chunks = ch where app_key = t.app_key and name = sh;
      end if;
      update public.gas_sheets set version = version + 1, updated_at = now(), updated_by = uid
       where app_key = t.app_key and name = sh returning version into v;
    end if;
    insert into public.gas_versions (app_key, name, version, updated_at, updated_by) values (t.app_key, sh, v, now(), uid)
    on conflict (app_key, name) do update set version = excluded.version, updated_at = now(), updated_by = uid;
  end if;
  update public.scs_trash set restored_at = now(), restored_by = uid where id = p_id;
  update public.audit_log set undone_at = now(), undone_by = uid
   where app_key = t.app_key and table_name = t.table_name and action = 'Delete' and at = t.at and undone_at is null
     and case when t.kind = 'table' then old_data ->> 'id' is not distinct from t.data ->> 'id' else record_ref is not distinct from t.record_ref end;
end $$;
revoke execute on function public.scs_trash_put_back(bigint) from public, anon, authenticated;

create or replace function public.scs_trash_restore(p_ids bigint[], p_pin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t record; n int := 0; bad jsonb := '[]'::jsonb; uid uuid := auth.uid(); win interval;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  for t in select id, at, app_key, actor_id, entity, record_ref from public.scs_trash where id = any (p_ids) and restored_at is null order by id loop
    win := public.scs_restore_window(t.app_key, t.actor_id);
    if win is null then raise exception 'You can restore only what you deleted. / শুধু নিজের মোছা জিনিস ফেরাতে পারবেন।'; end if;
    if t.at < now() - win then
      bad := bad || jsonb_build_object('id', t.id, 'ref', t.record_ref, 'error', 'Time is over / সময় শেষ');
      continue;
    end if;
    if (public.is_super_admin() or (t.app_key <> 'core' and public.has_app(t.app_key, 'admin'))) and not public.scs_trash_pin_ok(t.app_key, coalesce(p_pin, '')) then
      raise exception 'Wrong admin PIN / ভুল অ্যাডমিন পিন';
    end if;
    begin
      perform public.scs_trash_put_back(t.id);
      n := n + 1;
    exception when others then
      bad := bad || jsonb_build_object('id', t.id, 'ref', t.record_ref, 'error', sqlerrm);
    end;
  end loop;
  if n > 0 then
    insert into public.audit_log (app_key, table_name, entity, record_ref, action, new_data, actor_id, actor_email, actor_name)
    select 'core', 'scs_trash', 'Trash', n::text, 'Restore', jsonb_build_object('note', n || ' item(s) restored from Trash'), uid, p.email, coalesce(nullif(p.full_name, ''), p.email)
      from public.profiles p where p.id = uid;
  end if;
  delete from public.scs_trash where restored_at < now() - interval '30 days';
  return jsonb_build_object('restored', n, 'failed', bad);
end $$;
revoke execute on function public.scs_trash_restore(bigint[], text) from public, anon;
grant execute on function public.scs_trash_restore(bigint[], text) to authenticated;

-- চিরতরে মোছা (ফেরানো যাবে না); ফেরত দেয় মোছা ডাটা — সাথে জড়িত ফাইল ব্রাউজার থেকে মোছার জন্য
create or replace function public.scs_trash_purge(p_ids bigint[], p_pin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t record; out jsonb := '[]'::jsonb; n int := 0; uid uuid := auth.uid();
begin
  if not public.is_super_admin() then raise exception 'Super Admin only'; end if;
  for t in select id, app_key, table_name, data from public.scs_trash where id = any (p_ids) loop
    if not public.scs_trash_pin_ok(t.app_key, p_pin) then raise exception 'Wrong admin PIN / ভুল অ্যাডমিন পিন'; end if;
    out := out || jsonb_build_object('table', t.table_name, 'data', t.data);
    delete from public.scs_trash where id = t.id;
    n := n + 1;
  end loop;
  if n > 0 then
    insert into public.audit_log (app_key, table_name, entity, record_ref, action, new_data, actor_id, actor_email, actor_name)
    select 'core', 'scs_trash', 'Trash', n::text, 'Delete', jsonb_build_object('note', n || ' item(s) deleted for ever'), uid, p.email, coalesce(nullif(p.full_name, ''), p.email)
      from public.profiles p where p.id = uid;
  end if;
  return out;
end $$;
revoke execute on function public.scs_trash_purge(bigint[], text) from public, anon;
grant execute on function public.scs_trash_purge(bigint[], text) to authenticated;

-- Activity Log আন্ডু / রিডু: ইউজার শুধু নিজের (১ দিন) · অ্যাপ Admin ৩ দিন · Super Admin ৭ দিন; Trash এর সাথে মিল রাখা
create or replace function public.scs_audit_apply(p_id bigint, p_redo boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.audit_log; r jsonb; x record; win interval;
begin
  select * into a from public.audit_log where id = p_id for update;
  if a.id is null then raise exception 'Log entry not found. / লগ পাওয়া যায়নি।'; end if;
  win := public.scs_restore_window(a.app_key, a.actor_id);
  if win is null then raise exception 'You can undo only your own work. / শুধু নিজের করা কাজ ফেরাতে পারবেন।'; end if;
  if a.at < now() - win then
    raise exception 'Time is over for this. / এটা ফেরানোর সময় শেষ।';
  end if;
  if p_redo and a.undone_at is null then raise exception 'Nothing to redo. / রিডু করার কিছু নেই।'; end if;
  if not p_redo and a.undone_at is not null then raise exception 'Already restored. / আগেই ফেরানো হয়েছে।'; end if;
  if a.action not in ('Add', 'Edit', 'Delete') then raise exception 'This entry cannot be restored. / এই লগ থেকে ফেরানো যায় না।'; end if;
  if a.table_name not like 'sheet:%' then
    r := public.scs_audit_apply_table(p_id, p_redo);
  else
    r := public.scs_audit_apply_sheet(p_id, p_redo);
    if a.action = 'Delete' and rtrim(coalesce(a.record_ref, ''), '′') !~ '^(#|$)' then
      for x in select id from public.audit_log
          where id <> a.id and app_key = a.app_key and action = 'Delete' and table_name like 'sheet:%' and actor_id is not distinct from a.actor_id
            and rtrim(coalesce(record_ref, ''), '′') = rtrim(a.record_ref, '′') and at between a.at - interval '5 seconds' and a.at + interval '5 seconds'
            and (undone_at is not null) = p_redo
          order by id loop
        begin perform public.scs_audit_apply_sheet(x.id, p_redo); exception when others then null; end;
      end loop;
    end if;
  end if;
  if a.action = 'Delete' then
    update public.scs_trash t set restored_at = case when p_redo then null else now() end, restored_by = case when p_redo then null else auth.uid() end
     where t.app_key = a.app_key and t.at = a.at
       and case when a.table_name like 'sheet:%' then rtrim(coalesce(t.record_ref, ''), '′') = rtrim(coalesce(a.record_ref, ''), '′')
                else t.table_name = a.table_name and t.data ->> 'id' is not distinct from a.old_data ->> 'id' end;
  end if;
  return r;
end $$;
revoke execute on function public.scs_audit_apply(bigint, boolean) from public, anon;
grant execute on function public.scs_audit_apply(bigint, boolean) to authenticated;

-- আগে যা মোছা হয়েছে আর লগে এখনো আছে, সেগুলো একবার Trash এ তোলা
do $$
begin
  if not exists (select 1 from public.sys_settings where key = 'trash_backfill_v75') then
    insert into public.scs_trash (at, app_key, kind, table_name, entity, record_ref, data, info, actor_id, actor_name, batch)
    select at, app_key, case when table_name like 'sheet:%' then 'row' else 'table' end, table_name, entity, record_ref,
           case when table_name like 'sheet:%' then old_data -> '__row' else old_data end, old_data - '__row', actor_id, actor_name,
           extract(epoch from at)::bigint
      from public.audit_log
     where action = 'Delete' and undone_at is null
       and ((table_name like 'sheet:%' and jsonb_typeof(old_data -> '__row') = 'array')
         or table_name in ('chem_products', 'chem_sellers', 'chem_orders', 'att_employees', 'att_records', 'mr_month_data', 'leave_employees',
                           'leave_applications', 'leave_signatures', 'visit_entries', 'purchase_companies', 'purchase_entries', 'brand_assets'))
     order by id;
    insert into public.sys_settings (key, value) values ('trash_backfill_v75', 'true'::jsonb) on conflict (key) do nothing;
  end if;
end $$;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 42; $$;

-- =====================================================================
--  v77: ব্যাকআপ — প্রতিটা অ্যাপের নিজের টেবিলও (Daily Visit, Product Purchase…) অ্যাপের ব্যাকআপে আসে,
--       অ্যাপ থেকেই রিস্টোর হয়; ব্যাকআপ শেষে গোনা মিলিয়ে দেখা (scs_backup_expect). বারবার Run করলেও সমস্যা নেই।
-- =====================================================================
-- কোন অ্যাপের কোন টেবিল (GAS অ্যাপের ডাটা gas_* এ থাকে — এগুলো আলাদা টেবিলের অ্যাপ/পুরনো টেবিল)
create or replace function public.scs_backup_app_tables(p_app text) returns text[]
language sql immutable as $$
  select case p_app
    when 'daily-report'     then array['visit_entries']
    when 'product-purchase' then array['purchase_companies', 'purchase_entries']
    when 'attendance'       then array['att_employees', 'att_monthly_summary', 'att_records', 'att_settings']
    when 'leave'            then array['leave_employees', 'leave_applications', 'leave_settings', 'leave_signatures']
    when 'chemical-order'   then array['chem_products', 'chem_sellers', 'chem_orders', 'chem_settings']
    when 'monthly-report'   then array['mr_month_data', 'mr_settings']
    else array[]::text[] end;
$$;

-- অ্যাপের টেবিলের তালিকা ও রো সংখ্যা
create or replace function public.scs_backup_app_tables_info(p_app text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text; out jsonb := '[]'::jsonb; c bigint;
begin
  if p_app is null or p_app = '*' or not public.scs_bk_can(p_app) then raise exception 'Admin access required for this app'; end if;
  foreach t in array public.scs_backup_app_tables(p_app) loop
    continue when not exists (select 1 from pg_tables where schemaname = 'public' and tablename = t);
    execute format('select count(*) from public.%I', t) into c;
    out := out || jsonb_build_array(jsonb_build_object('t', t, 'n', c));
  end loop;
  return out;
end $$;
revoke execute on function public.scs_backup_app_tables_info(text) from public, anon;
grant execute on function public.scs_backup_app_tables_info(text) to authenticated;

-- অ্যাপের টেবিলের একটা পাতা
create or replace function public.scs_backup_app_table_page(p_app text, p_table text, p_offset int, p_limit int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if p_app is null or p_app = '*' or not public.scs_bk_can(p_app) then raise exception 'Admin access required for this app'; end if;
  if not (p_table = any (public.scs_backup_app_tables(p_app))) then raise exception 'Not a table of this app: %', p_table; end if;
  execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from (select * from public.%I order by 1 offset $1 limit $2) t', p_table)
    into v using greatest(0, p_offset), least(greatest(1, p_limit), 5000);
  return v;
end $$;
revoke execute on function public.scs_backup_app_table_page(text, text, int, int) from public, anon;
grant execute on function public.scs_backup_app_table_page(text, text, int, int) to authenticated;

-- অ্যাপের টেবিলে রিস্টোর: ব্যাকআপের রো বসে (একই id থাকলে ব্যাকআপের মতো হয়ে যায়); ব্যাকআপের পরে যোগ হওয়া রো মুছে না
create or replace function public.scs_backup_restore_app(p_app text, p_table text, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pk text[]; cols text[]; sets text; n int := 0; sqlx text;
begin
  if p_app is null or p_app = '*' or not public.scs_bk_can(p_app) or auth.uid() is null then raise exception 'Admin access required for this app'; end if;
  if not (p_table = any (public.scs_backup_app_tables(p_app))) then raise exception 'Not a table of this app: %', p_table; end if;
  if not exists (select 1 from pg_tables where schemaname = 'public' and tablename = p_table) then return jsonb_build_object('rows', 0, 'skipped', 'table not in this database'); end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) = 0 then return jsonb_build_object('rows', 0); end if;
  select array_agg(a.attname::text order by a.attnum) into pk
    from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
   where i.indrelid = ('public.' || quote_ident(p_table))::regclass and i.indisprimary;
  select array_agg(a.attname::text order by a.attnum) into cols
    from pg_attribute a where a.attrelid = ('public.' || quote_ident(p_table))::regclass and a.attnum > 0 and not a.attisdropped and a.attgenerated::text not in ('s', 'v');
  perform set_config('scs.restoring', '1', true);
  if pk is null then
    sqlx := format('insert into public.%I overriding system value select * from jsonb_populate_recordset(null::public.%I, $1) on conflict do nothing', p_table, p_table);
  else
    select string_agg(format('%I = excluded.%I', c, c), ', ') into sets from unnest(cols) c where not (c = any (pk));
    sqlx := format('insert into public.%I overriding system value select * from jsonb_populate_recordset(null::public.%I, $1) on conflict (%s) do %s',
                   p_table, p_table, (select string_agg(format('%I', k), ', ') from unnest(pk) k),
                   case when coalesce(sets, '') = '' then 'nothing' else 'update set ' || sets end);
  end if;
  execute sqlx using p_rows;
  get diagnostics n = row_count;
  perform set_config('scs.restoring', '0', true);
  return jsonb_build_object('rows', n);
exception when others then
  perform set_config('scs.restoring', '0', true);
  raise;
end $$;
revoke execute on function public.scs_backup_restore_app(text, text, jsonb) from public, anon;
grant execute on function public.scs_backup_restore_app(text, text, jsonb) to authenticated;

-- ব্যাকআপ / রিস্টোর মিলিয়ে দেখার জন্য: এখন ডাটাবেসে কতগুলো শিট, ফাইল, টেবিলের রো আছে
create or replace function public.scs_backup_expect(p_scope text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text; c bigint; tb jsonb := '{}'::jsonb; sh bigint; fl bigint;
begin
  if not public.scs_bk_can(p_scope) then raise exception 'Admin access required for this app'; end if;
  if coalesce(p_scope, '*') = '*' then
    select count(*) into sh from public.gas_sheets where app_key in (select key from public.apps);
    select count(*) into fl from public.gas_files where app_key in (select key from public.apps);
    for t in select (x ->> 't') from jsonb_array_elements(public.scs_backup_tables()) x loop
      execute format('select count(*) from public.%I', t) into c;
      tb := tb || jsonb_build_object(t, c);
    end loop;
  else
    select count(*) into sh from public.gas_sheets where app_key = p_scope;
    select count(*) into fl from public.gas_files where app_key = p_scope;
    foreach t in array public.scs_backup_app_tables(p_scope) loop
      continue when not exists (select 1 from pg_tables where schemaname = 'public' and tablename = t);
      execute format('select count(*) from public.%I', t) into c;
      tb := tb || jsonb_build_object(t, c);
    end loop;
  end if;
  return jsonb_build_object('sheets', sh, 'files', fl, 'tables', tb);
end $$;
revoke execute on function public.scs_backup_expect(text) from public, anon;
grant execute on function public.scs_backup_expect(text) to authenticated;

-- "পরিবর্তন নেই" যাচাই: অ্যাপের নিজের টেবিলের পরিবর্তনও ধরে (আগে শুধু শিট/ফাইল/সেটিং ধরত — Daily Visit / Product Purchase বদলালেও "পরিবর্তন নেই" ভাবত)
-- নতুন অংশটা দ্বিতীয় অংশের সাথে '~' দিয়ে জোড়া, তাই রিসেটের যাচাই (প্রথম দুই অংশ) এটাও দেখে
create or replace function public.scs_backup_sig(p_scope text) returns text
language plpgsql stable security definer set search_path = public as $$
declare t text; a text; nat text := ''; r text; apps text[];
begin
  apps := case when coalesce(p_scope, '*') = '*' then array(select key from public.apps) else array[p_scope] end;
  foreach a in array apps loop
    foreach t in array public.scs_backup_app_tables(a) loop
      continue when not exists (select 1 from pg_tables where schemaname = 'public' and tablename = t);
      if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t and column_name = 'updated_at') then
        execute format('select count(*) || '':'' || coalesce(max(updated_at)::text, '''') from public.%I', t) into r;
      else
        execute format('select count(*)::text from public.%I', t) into r;
      end if;
      nat := nat || case when nat = '' then '' else ',' end || r;
    end loop;
  end loop;
  return case when coalesce(p_scope, '*') = '*' then
      coalesce((select max(id)::text from public.audit_log), '0') || '|' || coalesce((select max(updated_at)::text from public.gas_versions), '') || '|' ||
      coalesce((select count(*) || ':' || coalesce(max(updated_at)::text, '') from public.gas_files), '') || case when nat = '' then '' else '~' || nat end
    else
      coalesce((select count(*) || ':' || coalesce(max(updated_at)::text, '') from public.gas_versions where app_key = p_scope), '') || '|' ||
      coalesce((select count(*) || ':' || coalesce(max(updated_at)::text, '') from public.gas_files where app_key = p_scope), '') || case when nat = '' then '' else '~' || nat end || '|' ||
      coalesce((select count(*) || ':' || coalesce(max(updated_at)::text, '') from public.gas_props where app_key = p_scope and scope = 'script'), '')
  end;
end $$;
revoke execute on function public.scs_backup_sig(text) from public, anon;

-- =====================================================================
--  v78: Daily Visit — প্রজেক্টের ধরন (Industry / Private Project / Other); ক্লায়েন্ট লিস্ট এটা দিয়ে ভাগ হয়। বারবার Run করলেও সমস্যা নেই।
-- =====================================================================
alter table public.visit_entries add column if not exists project_type text not null default '';

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 44; $$;

-- =====================================================================
--  v93: Product Purchase — প্রতিটা প্রোডাক্টে ভ্যাট / ট্যাক্স (টাকা)। amount = পরিমাণ × দর + ভ্যাট। বারবার Run করলেও সমস্যা নেই।
-- =====================================================================
alter table public.purchase_entries add column if not exists vat numeric not null default 0;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 45; $$;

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

-- =====================================================================
--  v102: SCS Workspace ⇄ SCS Submit Workorder — ডকুমেন্ট / PDF / ফোল্ডার এক অ্যাপ থেকে আরেক অ্যাপে সরানোর অনুমতি
--  (দুই অ্যাপেই যার অ্যাক্সেস আছে সে-ই সরাতে পারে) — বারবার Run করলেও সমস্যা নেই
-- =====================================================================
insert into public.gas_links (from_app, to_app, can_write, note) values
  ('workspace',        'submit-workorder', true, 'Move documents / PDFs / folders from Workspace to Submit Workorder'),
  ('submit-workorder', 'workspace',        true, 'Move documents / PDFs / folders from Submit Workorder to Workspace')
on conflict (from_app, to_app) do update set can_write = excluded.can_write, note = excluded.note;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 47; $$;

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

-- =====================================================================
--  v104: নতুন অ্যাপ — SCS Scanned & Other Documents (key: scanned-docs)
--  স্ক্যান করা ডকুমেন্ট, PDF, ছবি আর অন্য যেকোনো ফাইল ফোল্ডার করে রাখা, খুলে দেখা, সার্চ, ট্যাগ, ট্র্যাশ।
--  ফাইল থাকে Storage এ (scs-files / scanned-docs/…), তালিকা এই দুই টেবিলে। বারবার Run করলেও সমস্যা নেই।
--  অ্যাপে অ্যাক্সেস দিতে: Admin Console → ইউজার → অ্যাপ অ্যাক্সেস।
-- =====================================================================
insert into public.apps (key, name, name_bn, description, path, icon, color, sort_order) values
  ('scanned-docs', 'SCS Scanned & Other Documents', 'এসসিএস স্ক্যানড ও অন্যান্য ডকুমেন্ট', 'Scanned documents, PDFs, images and any other files — folders, preview, search, tags and trash', '/apps/scanned-docs/', 'logo', '#0891b2', 15)
on conflict (key) do nothing;
insert into public.app_pins (app_key) select key from public.apps on conflict (app_key) do nothing;

create table if not exists public.doc_folders (
  id         uuid primary key default gen_random_uuid(),
  parent_id  uuid,
  name       text not null check (trim(name) <> ''),
  deleted_at timestamptz,
  del_batch  text,
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);
create index if not exists doc_folders_parent on public.doc_folders (parent_id);

create table if not exists public.doc_files (
  id         uuid primary key default gen_random_uuid(),
  folder_id  uuid,
  title      text not null check (trim(title) <> ''),
  file_name  text not null default '',
  mime       text not null default '',
  size       bigint not null default 0,
  path       text not null,
  tags       text not null default '',
  note       text not null default '',
  doc_date   date,
  starred    boolean not null default false,
  by_name    text not null default '',
  deleted_at timestamptz,
  del_batch  text,
  created_at timestamptz default now(), created_by uuid,
  updated_at timestamptz default now(), updated_by uuid
);
create index if not exists doc_files_folder on public.doc_files (folder_id);
create index if not exists doc_files_created on public.doc_files (created_at);

do $$
declare t text; e text; ref text;
begin
  foreach t in array array['doc_folders', 'doc_files'] loop
    e := case t when 'doc_folders' then 'Folder' else 'File' end;
    ref := case t when 'doc_folders' then 'name' else 'title' end;
    execute format('drop trigger if exists aa_stamp on public.%I', t);
    execute format('create trigger aa_stamp before insert or update on public.%I for each row execute function public.stamp_row()', t);
    execute format('drop trigger if exists zz_audit on public.%I', t);
    execute format('create trigger zz_audit after insert or update or delete on public.%I for each row execute function public.audit_trigger(''scanned-docs'', %L, %L)', t, e, ref);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists scs_sd_read on public.%I', t);
    execute format('drop policy if exists scs_sd_insert on public.%I', t);
    execute format('drop policy if exists scs_sd_update on public.%I', t);
    execute format('drop policy if exists scs_sd_delete on public.%I', t);
    execute format('create policy scs_sd_read on public.%I for select to authenticated using (public.has_app(''scanned-docs''))', t);
    execute format('create policy scs_sd_insert on public.%I for insert to authenticated with check (public.has_app(''scanned-docs''))', t);
    execute format('create policy scs_sd_update on public.%I for update to authenticated using (public.has_app(''scanned-docs'')) with check (public.has_app(''scanned-docs''))', t);
    execute format('create policy scs_sd_delete on public.%I for delete to authenticated using (public.has_app(''scanned-docs'', ''admin''))', t);
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
       and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ব্যাকআপে এই অ্যাপের টেবিল (আগের তালিকা + scanned-docs)
create or replace function public.scs_backup_app_tables(p_app text) returns text[]
language sql immutable as $$
  select case p_app
    when 'daily-report'     then array['visit_entries']
    when 'product-purchase' then array['purchase_companies', 'purchase_entries']
    when 'scanned-docs'     then array['doc_folders', 'doc_files']
    when 'attendance'       then array['att_employees', 'att_monthly_summary', 'att_records', 'att_settings']
    when 'leave'            then array['leave_employees', 'leave_applications', 'leave_settings', 'leave_signatures']
    when 'chemical-order'   then array['chem_products', 'chem_sellers', 'chem_orders', 'chem_settings']
    when 'monthly-report'   then array['mr_month_data', 'mr_settings']
    else array[]::text[] end;
$$;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 49; $$;
