-- v32: অল্প লগ রাখা — শেষ ৩০ দিন, সর্বোচ্চ ৩,০০০টা Activity Log এন্ট্রি। প্রতি রাতে নিজে থেকে ছাঁটা হয়।
-- সতর্কতা: এটা Run করলেই এর চেয়ে পুরনো / বাড়তি লগ স্থায়ীভাবে মুছে যায় (সেই লগ থেকে ডিলিট করা জিনিস আর ফেরানো যাবে না)।
-- অ্যাপের কোনো এন্ট্রি (কালেকশন, অর্ডার, হাজিরা ইত্যাদি) মোছে না।
-- দিন বা সংখ্যা বদলাতে চাইলে নিচের 'days', 30, 'max', 3000 বদলে Run করুন।

-- ১) সেটিং (পরে Admin Console > Activity Log থেকে দিন বদলানো যায়)
insert into public.sys_settings (key, value) values ('audit_retention', jsonb_build_object('on', true, 'days', 30, 'max', 3000))
on conflict (key) do update set value = excluded.value;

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

-- ৪) ব্যাকআপের চলার অবস্থার পুরনো লগ, তারপর এখনই একবার ছাঁটা
delete from public.audit_log where table_name = 'sys_settings' and record_ref like 'bkjob:%';
select public.scs_audit_retention_run() as removed_now;

-- ডাটাবেসের ভার্সন: আগে থেকে 28 থাকলে 29
do $$
begin
  if public.scs_schema_version() = 28 then
    execute 'create or replace function public.scs_schema_version() returns int language sql immutable as ''select 29''';
  end if;
end $$;

select public.scs_schema_version() as database_version, (select count(*) from public.audit_log) as log_entries_left;
