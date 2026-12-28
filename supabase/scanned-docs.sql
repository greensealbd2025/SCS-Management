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
