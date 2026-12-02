-- v31: ব্যাকআপের চলতি অবস্থা (sys_settings 'bkjob:…', আর সার্ভারের নিজের 'bk:…' হালনাগাদ) Activity Log এ আর লেখা হবে না।
-- শুধু এই ফাইলটা Run করলেই হবে (দ্রুত)। কোনো ডাটা মোছে না। বারবার Run করা নিরাপদ।
create or replace function public.audit_trigger() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_old jsonb; v_new jsonb; v_changed text[]; v_ref text;
  v_uid uuid := auth.uid(); v_email text; v_name text;
begin
  if current_setting('scs.restoring', true) = '1' then return coalesce(new, old); end if;
  if tg_op in ('UPDATE','DELETE') then v_old := to_jsonb(old); end if;
  if tg_op in ('INSERT','UPDATE') then v_new := to_jsonb(new); end if;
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

-- ডাটাবেসের ভার্সন: আগে থেকে 27 থাকলে 28 (না থাকলে বদলায় না — তখন পুরো schema.sql Run করতে হবে)
do $$
begin
  if public.scs_schema_version() = 27 then
    execute 'create or replace function public.scs_schema_version() returns int language sql immutable as ''select 28''';
  end if;
end $$;

select public.scs_schema_version() as database_version;
