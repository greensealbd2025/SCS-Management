-- =====================================================================
--  একসাথে একাধিক ইমেইলকে Super Admin করা
--
--  কীভাবে চালাবেন:
--   ১) নিচের স্যাম্পল ইমেইল দুটো (admin1@example.com, admin2@example.com) মুছে
--      নিজের ইমেইল লিখুন। প্রতিটা ইমেইল সিঙ্গেল কোটেশনে '...' আর মাঝে কমা।
--      আরও ইমেইল লাগলে একইভাবে যোগ করুন, যেমন:
--      lower('a@gmail.com'), lower('b@gmail.com'), lower('c@gmail.com')
--   ২) Supabase → SQL Editor → পুরো কোড পেস্ট করে Run।
--
--  খেয়াল রাখুন: যাদের অ্যাডমিন করবেন, তারা আগে অন্তত একবার সাইটে লগইন
--  করে থাকতে হবে — না হলে তাদের ইমেইল auth.users এ থাকে না, কাজ হবে না।
--  এটা বারবার Run করা নিরাপদ; কোনো ডাটা মোছে না।
-- =====================================================================

insert into public.profiles (id, email, status, is_super_admin)
select id, email, 'active', true
from auth.users
where lower(email) in (
  lower('admin1@example.com'),
  lower('admin2@example.com')
)
on conflict (id) do update
  set status = 'active',
      is_super_admin = true;

-- ফলাফল দেখা: কারা এখন Super Admin
select email, status, is_super_admin
from public.profiles
where is_super_admin = true
order by email;
