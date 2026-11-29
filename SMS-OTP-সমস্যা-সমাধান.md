# SMS / ইমেইল কোড না গেলে — সমস্যা ও পারফেক্ট সমাধান

## লক্ষণ
লগইন পাতায় "Send code" চাপলে লাল বাক্সে লেখা আসে:

> Server function not found. Deploy "scs-api" in Supabase → Edge Functions … (Server error 404 / not set up)

## আসল কারণ
SMS কোড, ইমেইল কোড, পাসওয়ার্ড রিসেট, পুশ নোটিফিকেশন, কাস্টমার SMS আর Google Drive ব্যাকআপ — সব কাজ করে
Supabase এর একটা সার্ভার ফাংশন **`scs-api`** (Edge Function)। ওয়েবসাইট (GitHub Pages) নিজে SMS পাঠাতে পারে না।
এই ফাংশনটা Supabase প্রজেক্টে **ডিপ্লয় করা নেই** (কখনো করা হয়নি, মুছে গেছে, অন্য নামে করা হয়েছে,
অথবা নতুন Supabase প্রজেক্ট খোলা হয়েছে — নতুন প্রজেক্টে ফাংশন নিজে থেকে যায় না)।

২৮ নভেম্বর ২০২৬ এ পরীক্ষা করে দেখা গেছে: প্রজেক্টে কোনো Edge Function-ই নেই — Supabase নিজেই উত্তর দেয়
`{"code":"NOT_FOUND","message":"Requested function was not found"}`।

### ২৮-১১-২০২৬ এর আসল ঘটনা: নাম ঠিক, কিন্তু ঠিকানা আলাদা
Supabase এ ফাংশনের **নাম** "scs-api" দেখাচ্ছিল, কিন্তু তার **URL** ছিল `…/functions/v1/smooth-endpoint`।
Supabase ফাংশন চেনে URL এর শেষ অংশ (slug) দিয়ে — নাম দিয়ে নয়। ফাংশন বানানোর সময় নাম না দিলে Supabase নিজে একটা
নাম (যেমন smooth-endpoint) দেয়; পরে নাম বদলালেও URL বদলায় না। ওয়েবসাইট খুঁজছিল `/scs-api` → পায়নি।

**স্থায়ী সমাধান (করা হয়েছে):** `assets/config.js` এ `API_FUNCTION: 'smooth-endpoint'` বসানো — ওয়েবসাইট এখন সেই
ঠিকানাতেই যায় (লগইন কোড, নোটিফিকেশন, Drive ব্যাকআপ সব)। ভবিষ্যতে ফাংশনের URL বদলালে শুধু এই এক লাইন বদলাবেন:
Supabase → Edge Functions → ফাংশনের URL এর `/functions/v1/` এর পরের অংশটা কপি করে `API_FUNCTION` এ দিন →
`assets/config.js` আপলোড → Super Admin হিসেবে সাইট একবার খুলুন (ডাটাবেসেও নতুন ঠিকানা নিজে থেকে সেভ হয়)।

## ১ মিনিটে নিজে পরীক্ষা
ব্রাউজারে এই লিংক খুলুন:

`https://sodafxwzxfzqewwtmnah.supabase.co/functions/v1/smooth-endpoint?fn=push`

(`smooth-endpoint` = `assets/config.js` এর `API_FUNCTION`; সেটা বদলালে এখানেও সেই নাম)

| যা দেখাবে | মানে |
|---|---|
| `{"publicKey":"…"}` | ✅ ফাংশন চালু আছে |
| `{"code":"NOT_FOUND", …}` | ❌ ফাংশন ডিপ্লয় নেই → নিচের "সমাধান" করুন |
| `Missing authorization header` / `Invalid JWT` (401) | ❌ "Verify JWT" চালু আছে → ধাপ ৫ |
| `Server keys are missing` (500) | ❌ Supabase এর নিজের কী পাওয়া যাচ্ছে না → Supabase সাপোর্ট / প্রজেক্ট ঠিক আছে কি না দেখুন |

## সমাধান (একবার — ৫ মিনিট)
1. **supabase.com** → আপনার প্রজেক্ট খুলুন (`sodafxwzxfzqewwtmnah`)।
2. বাঁ পাশে **Edge Functions** → **Deploy a new function** → **Via Editor**।
3. Function name: **`scs-api`** — হুবহু এই নাম (ছোট হাতের, মাঝে হাইফেন)। ডিপ্লয়ের পর তালিকায় ফাংশনের **URL** দেখুন:
   শেষ অংশ `scs-api` না হয়ে অন্য কিছু হলে (যেমন smooth-endpoint) সেটাই `assets/config.js` এর `API_FUNCTION` এ বসান।
   (আগের ফাংশনটা আবার Deploy করলে — নতুন না বানিয়ে, ফাংশন খুলে Code থেকে — URL একই থাকে।)
4. এডিটরে যা লেখা আছে সব মুছে, প্রজেক্টের **`supabase/functions/scs-api/index.ts`** ফাইলের **পুরো লেখা** পেস্ট করুন →
   **Deploy function**। (ফাইলটা ২৮-১১-২০২৬ এ পরীক্ষা করা — লেখায় কোনো ভুল নেই।)
5. ফাংশনটা খুলে **Details / Settings** → **Enforce JWT verification (Verify JWT)** → **বন্ধ** → Save।
6. **Secrets** (Edge Functions → Secrets / Manage secrets) এ যোগ করুন — শুধু এখানেই, কোনো ফাইলে নয়:
   - `SMS_API_URL` — SMS কোম্পানির এন্ডপয়েন্ট লিংক
   - `SMS_API_KEY` — SMS কোম্পানির API key
   - `SMS_SENDER_ID` — Sender ID
   - (ইমেইলের জন্য) `SMTP_USER` = Gmail ঠিকানা, `SMTP_PASS` = Gmail **App Password**
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` বসাতে হয় না — Supabase নিজেই দেয়।
   - Admin Console > SMS & Email এ সেটিং দেওয়া থাকলে সেটাই আগে ব্যবহার হয়।
7. উপরের পরীক্ষার লিংক আবার খুলুন → `{"publicKey":…}` এলে ✅।
8. Admin Console → **SMS & Email** → **Server check** → "Supabase Edge Function ✅" দেখাবে → **Send test SMS**।

## পরে যেন আর না হয় — নিয়ম
- `supabase/functions/scs-api/index.ts` ফাইল বদলালে (DEPLOY.md এর আপডেট লগে "Edge Function আবার deploy" লেখা থাকলে)
  **ধাপ ২–৪ আবার** করুন — একই নামে Deploy করলে আগেরটা বদলে যায়, Secrets আর Verify JWT সেটিং থাকে।
- **নতুন Supabase প্রজেক্ট** খুললে: schema.sql Run + এই পুরো সমাধান আবার + `assets/config.js` এ নতুন URL/কী।
- ফাংশনের নাম কখনো বদলাবেন না (`scs-api`)।
- কোনো গোপন কী (SMS API key, Gmail পাসওয়ার্ড, service_role key) কোনো ফাইলে বা GitHub এ রাখবেন না — শুধু Secrets এ।

## ফাংশন চালু, তবুও SMS যায় না — অন্য কারণ
| বার্তা / অবস্থা | কারণ | সমাধান |
|---|---|---|
| "SMS gateway is not set up yet" / Server check এ "not configured" | Secrets বা Admin Console এ SMS সেটিং নেই | ধাপ ৬ |
| "SMS gateway is turned off" | Admin Console > SMS & Email এ SMS বন্ধ | সেখানে চালু করুন |
| "SMS provider: …" (পরে কোম্পানির নিজের লেখা, যেমন invalid api key / balance / sender id / IP) | SMS কোম্পানি মেসেজ নেয়নি | লেখা অনুযায়ী: নতুন API key, রিচার্জ, অনুমোদিত Sender ID, অথবা কোম্পানিকে IP whitelist বন্ধ করতে বলুন (Supabase এর IP স্থির নয়) |
| "SMS provider unreachable" | SMS কোম্পানির লিংক ভুল বা তাদের সার্ভার বন্ধ | `SMS_API_URL` ঠিক আছে কি না দেখুন |
| "Please wait 1 minute…" / "Too many codes…" | একই নম্বরে বারবার কোড চাওয়া (সুরক্ষা) | ১ মিনিট / ১ ঘণ্টা পরে আবার |
| "More than one account uses this number" | একই মোবাইল দুই অ্যাকাউন্টে | ইমেইল দিয়ে লগইন, বা একটা অ্যাকাউন্ট থেকে নম্বর বদলান |
| "Enter a valid mobile number" | নম্বর 01XXXXXXXXX আকারে নয় | ১১ সংখ্যার নম্বর দিন |
| Supabase → Edge Functions → scs-api → **Logs** | প্রতিটা চেষ্টার আসল কারণ এখানে লেখা থাকে | সমস্যা না বুঝলে Logs এর লেখা ডেভেলপারকে পাঠান |
