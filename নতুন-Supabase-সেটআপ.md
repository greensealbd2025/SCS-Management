# নতুন Supabase প্রজেক্টে পুরো সেটআপ — ধাপে ধাপে

> ⚠️ নতুন প্রজেক্ট মানে **খালি ডাটাবেস**। পুরনো প্রজেক্টের ডাটা (অর্ডার, হাজিরা, কোটেশন…) নিজে থেকে আসে না।
> পুরনো ডাটা চাইলে আগে পুরনো সাইট থেকে Admin Console > Backup > **ব্যাকআপ ডাউনলোড** করে রাখুন (ধাপ ৯-এ রিস্টোর)।

---

## ধাপ ১ — নতুন প্রজেক্ট
supabase.com → **New project** → Region: **Singapore** → নাম আর Database password দিন → **Create**।
(পাসওয়ার্ড কোথাও লিখে রাখুন।)

## ধাপ ২ — দুটো এক্সটেনশন চালু
বাঁ পাশে **Database** → **Extensions** → খুঁজে চালু করুন: **pg_cron** আর **pg_net**।

## ধাপ ৩ — ডাটাবেস বানানো
বাঁ পাশে **SQL Editor** → **New query** → `supabase/schema.sql` ফাইলের **পুরো লেখা** পেস্ট → **Run** → "Success"।

## ধাপ ৪ — সার্ভার ফাংশন
1. বাঁ পাশে **Edge Functions** → **Deploy a new function** → **Via Editor**।
2. নামের ঘরে লিখুন: **`scs-api`** (ডিপ্লয়ের আগেই, হুবহু)।
3. এডিটরের সব লেখা মুছে `supabase/functions/scs-api/index.ts` ফাইলের **পুরো লেখা** পেস্ট → **Deploy function**।
4. ফাংশনটা খুলে **Settings** → **Verify JWT** বন্ধ → Save।
5. ফাংশনের **URL** দেখুন — শেষে `/functions/v1/scs-api` থাকতে হবে। অন্য কিছু থাকলে সেই শেষ অংশটা লিখে রাখুন (ধাপ ৬ এ লাগবে)।

## ধাপ ৫ — SMS আর ইমেইলের গোপন তথ্য
**Edge Functions** → **Secrets** → একটা একটা করে Add:

| Name | Value |
|---|---|
| `SMS_API_URL` | SMS কোম্পানির লিংক |
| `SMS_API_KEY` | SMS কোম্পানির API key |
| `SMS_SENDER_ID` | Sender ID |
| `SMTP_USER` | আপনার Gmail ঠিকানা |
| `SMTP_PASS` | Gmail App Password (১৬ অক্ষর) |

## ধাপ ৬ — ওয়েবসাইটে নতুন প্রজেক্টের ঠিকানা বসানো
1. Supabase → **Project Settings** → **API** (বা Data API / API Keys) থেকে কপি করুন: **Project URL** আর **anon / publishable key**।
2. `assets/config.js` ফাইলে এই তিনটা লাইন বদলান:
   ```js
   SUPABASE_URL: 'https://নতুন-প্রজেক্ট.supabase.co',
   SUPABASE_ANON_KEY: 'নতুন anon / publishable key',
   API_FUNCTION: 'scs-api',        // ধাপ ৪-এর URL এর শেষ অংশ
   ```
3. GitHub এ রিপোর মূল পেজে **`assets`** ফোল্ডার আপলোড।

## ধাপ ৭ — লগইনের ঠিকানা
Supabase → **Authentication** → **URL Configuration**:
- **Site URL** = `https://scssouravmridha-glitch.github.io/SCS-Management/`
- **Redirect URLs** → Add: `https://scssouravmridha-glitch.github.io/SCS-Management/**`

তারপর **Authentication** → **Sign In / Providers** → **Email** → **Confirm email** = **OFF** → Save।

## ধাপ ৮ — নিজেকে Super Admin বানানো
1. সাইট খুলে নিজের ইমেইল দিয়ে **Create account**।
2. Supabase → **SQL Editor** → New query → নিচেরটা পেস্ট করে **নিজের ইমেইল** বসিয়ে Run:
   ```sql
   insert into public.profiles (id, email, status, is_super_admin)
   select id, email, 'active', true from auth.users where lower(email) = lower('আপনার-ইমেইল@gmail.com')
   on conflict (id) do update set status = 'active', is_super_admin = true;
   ```
3. সাইট রিফ্রেশ → ⚙️ মেনুতে **Admin Console** আসবে।

## ধাপ ৯ — শেষ কাজ (Admin Console থেকে)
1. **SMS & Email** → **Server check** → সব ✅ → **Send test SMS**।
2. **Apps & admin PINs** → প্রতিটা অ্যাপের পিন বদলান (ডিফল্ট `2026`)।
3. পুরনো ডাটা থাকলে: **Backup** → **Restore** → পুরনো ব্যাকআপ ফাইল বাছুন → **সব (A–Z)** → রিস্টোর।
4. **Users & access** → অন্যরা অ্যাকাউন্ট খুললে অনুমোদন দিন আর অ্যাপের অ্যাক্সেস দিন।

✅ শেষ। সমস্যা হলে: `SMS-OTP-সমস্যা-সমাধান.md` দেখুন।
