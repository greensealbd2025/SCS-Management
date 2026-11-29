# SCS Management — A to Z ডিপ্লয়মেন্ট নোট (Supabase + Netlify বা GitHub Pages)

> এই ফাইলটা প্রতিবার কোড বদলানোর পর আপডেট রাখা হয়। নতুন অ্যাকাউন্টে শুরু থেকে সেটআপ করতে শুধু এই নোট অনুসরণ করুন।
> শেষ আপডেট: 2026-11-28 (ডাটাবেস ভার্সন 14)

**কাঠামো (v5 থেকে):**
- **Supabase** = ডাটাবেস, লগইন, ফাইল, রিয়েল-টাইম, আর সার্ভারের সব কাজ (Edge Function `scs-api`: SMS/ইমেইল কোড, পুশ নোটিফিকেশন, কাস্টমার SMS)।
- **ওয়েবসাইট** = শুধু সাধারণ ফাইল। তাই যেকোনো জায়গায় রাখা যায়: **Netlify** (অপশন ১) বা **GitHub Pages** (অপশন ২), এমনকি দুটোতেই একসাথে।
- সব অ্যাপ রিয়েল-টাইম: কেউ অর্ডার, হাজিরা, রিপোর্ট বা ছুটির আবেদন দিলে বা বদলালে সবার স্ক্রিনে সাথে সাথে আসে।

## 🔄 আপডেট লগ — প্রতিবার কী Run/আপলোড করতে হবে

SQL কোড সবসময় `supabase/schema.sql` ফাইলে থাকে। এটা পুরোটা আবার Run করা নিরাপদ, আগের ডাটা মুছে না।

| তারিখ | SQL Run লাগবে? | কী আপলোড/করবেন | কী বদলেছে |
|---|---|---|---|
| 2026-11-29 (v18.2) | **না** | শুধু নোট বদলেছে — আপলোড লাগবে না (চাইলে `DEPLOY.md` repo তে দিন) | নোটে **D2: GitHub Pages এ ডিপ্লয় — A থেকে Z** পুরো ধাপে ধাপে: repo তৈরি, প্রথমবার আপলোড, লুকানো `.github` ফাইল, Pages চালু, সাইটের ঠিকানা, Supabase এ ঠিকানা বসানো, পরে আপডেট দেওয়ার নিয়ম আর সাধারণ সমস্যার সমাধান |
| 2026-11-29 (v18.1) | **না** (নতুন প্রজেক্ট হলে পুরো schema.sql একবার) | রিপোর মূল পেজে **`apps`** আর **`assets`** ফোল্ডার আপলোড। **Edge Function আবার Deploy** (নতুন `index.ts`) | **"Server function not found" (404) ঠিক:** সাইট এখন সার্ভার ফাংশনের ঠিকানা নিজে খুঁজে নেয় (`config.js` এর নাম → `scs-api` → `smooth-endpoint`) আর মনে রাখে; নতুন Supabase প্রজেক্টে `config.js` এর `API_FUNCTION` না বদলালেও চলে। ফাংশন একদম না থাকলে বার্তায় কী কী নাম চেষ্টা হয়েছে আর কী করতে হবে লেখা থাকে। সার্ভার ফাংশন নতুন ধরনের কী (publishable / secret) দিয়েও চলে। নোটিফিকেশন, SMS আর ইমেইল সব এই ফাংশন দিয়েই যায় |
| 2026-11-29 (v18) | **হ্যাঁ** — পুরো `supabase/schema.sql` আবার Run (ভার্সন 18) | ১) SQL Run। ২) **Edge Function আবার Deploy:** Supabase → Edge Functions → আপনার ফাংশন (scs-api / smooth-endpoint) → Code → `supabase/functions/scs-api/index.ts` এর পুরো লেখা পেস্ট → Deploy। ৩) রিপোর মূল পেজে **`apps`**, **`assets`** ফোল্ডার আর **`admin.html`** আপলোড। Apps Script এ কিছু বদলাতে হবে না | **Google Drive ব্যাকআপ:** "এখনই Google Drive এ পাঠান" এখন Super Admin এর ব্রাউজার থেকে সরাসরি Apps Script এ যায় (ডাউনলোডের মতোই ফাইল, ৮ MB করে, % দেখায়) — সার্ভারের সময়/মেমরির সীমা নেই। **অটো ব্যাকআপ (সার্ভার):** "সব অ্যাপ" এখন প্রতিটা অ্যাপ আলাদা ফাইলে + একটা System ফাইল, "SCS Backup - All apps" ফোল্ডারে; প্রতিটা চেষ্টা History তে আগেই "…" হয়ে বসে, সার্ভার ভুল উত্তর দিলে (যেমন ৪০৪ = ফাংশনের নাম মেলে না, ৪০১ = কী মেলে না) বা ২৫ মিনিটে শেষ না হলে কারণসহ লাল হয়। **SCS Workspace:** ফোল্ডারের তালিকায় "বিষয় / অ্যাটেনশন" এর জায়গায় **টাইটেল** — প্রতিটা সারিতে ✏️ চেপে লেখা/বদলানো; টাইটেল না থাকলে ডকুমেন্টের ভেতরের লেখার শুরুটা হালকা রঙে; ফোল্ডারের খোঁজায় টাইটেলও খোঁজে (টাইটেল আলাদা "Titles" শিটে, আগের ডাটায় কোনো বদল নেই) |
| 2026-11-29 (v17) | **হ্যাঁ** — পুরো `supabase/schema.sql` আবার Run (ভার্সন 17) | ১) SQL Run। ২) রিপোর মূল পেজে **`apps`**, **`assets`**, **`google-drive-backup`** ফোল্ডার আর **`index.html`, `admin.html`, `activity.html`** আপলোড। ৩) Google Drive অটো ব্যাকআপ চাইলে: Admin Console → Backup → নিচের ৫ ধাপ (নতুন কোড কপি/ডাউনলোড → Apps Script এ বসিয়ে New version)। Edge Function এ কিছু না | **সব অ্যাপ একসাথে রিসেট** এখন ইমেইল কোড ছাড়া — Super Admin এর অ্যাকাউন্টের পাসওয়ার্ড দিয়ে (৩ ধাপ: নিশ্চিত → পুরো ব্যাকআপ ডাউনলোড → `ERASE ALL DATA` + পাসওয়ার্ড), লেখা ছোট ও পরিষ্কার। **Drive অটো ব্যাকআপের কোড** Admin পাতার ভেতরেই (শুধু ইংরেজি অক্ষর, কপি করলে উল্টাপাল্টা হয় না) + "Code.gs ডাউনলোড" + "সংযোগ পরীক্ষা" বাটন। **⚙ মেনু থেকে Backup · Restore · Reset সরানো** — প্রতিটা অ্যাপের নিজের Admin এর ভেতরে, আর সব অ্যাপ একসাথে Admin Console এ। **অ্যাক্টিভিটি লগ:** অ্যাপের নিজের "DB History" আর ভেতরের হিসাবের চাবি (DATA_VER …) আর আসে না; প্রতিটা এন্ট্রিতে "ফেরত আনুন / আগের মতো করুন" (যে করেছে সে নিজে, অ্যাপের Admin বা Super Admin); সেটিং/পিন/সিগনেচারের লগ শুধু Admin দেখে; লগ মুছতে পারেন শুধু Super Admin, শুধু Admin Console এর Activity Log থেকে; "এত দিনের পুরনো লগ নিজে থেকে মুছবে" চালু/বন্ধ। **Quotation / Workspace:** মোবাইলে উপরে শুধু Home আর ⚙; খোলার সময় একটাই লোডিং। **হোম ব্যাকগ্রাউন্ড বাছাই:** Admin Console → Branding → অটো / রাতের মহাকাশ / হালকা সৌরজগৎ / ক্লাসিক; ফোনে রাতের মহাকাশ আরও হালকা। **লোগো:** খোলার সময় ভাঙা ছবির চিহ্ন আর দেখায় না; নতুন লোগো আপলোডে নিজে থেকে ছোট (512px) হয়; সব অ্যাপের আইকন = কোম্পানির লোগো (একবার; Admin Console → Apps থেকে বদলানো যায়, আইকনের ঘরে `logo` লিখলে আবার লোগো) |
| 2026-11-29 (v16.4) | **না** | রিপোর মূল পেজে **`apps`** আর **`assets`** ফোল্ডার আপলোড। Edge Function এ কিছু না | **ইউজার পিন বাদ (সব অ্যাপ):** এডিট মোড, এডিট, সাবমিট — অ্যাকাউন্ট দিয়েই হয়, কে করেছে লগে থাকে; ডিলিটের আগে শুধু "নিশ্চিত?" প্রশ্ন। **অ্যাডমিন অংশ লক:** যার অ্যাপে Admin অনুমতি নেই তার সামনে অ্যাডমিন পিনের ঘর খোলে না ("🔒 অ্যাডমিন অনুমতি নেই"); Admin অনুমতি থাকলে Admin Console এর পিন দিয়ে ঢোকে। **লোগো:** অ্যাপের ভেতরের লোগো সেটআপ সরানো; সব অ্যাপে Admin Console এর লোগোই দেখায়। **Monthly Report:** মোবাইলে "Dashboard" আর "Admin" লেখা দেখা যায়। **Chemical Order:** একাধিক প্যাক সাইজসহ JSON ব্যাকআপ → রিস্টোর পরীক্ষা করা হয়েছে (পুরনো Apps Script এর ব্যাকআপও একই ফরম্যাট)। **হোম ব্যাকগ্রাউন্ড:** সবসময় রাতের মহাকাশ — বড় সৌরজগৎ (সূর্য, বৃহস্পতি, শনির বলয়, গ্রহাণু বেল্ট, ছায়াপথ), হাজারো তারা মিটমিট করে, মাঝখানে উজ্জ্বল 3D লোগো; হালকা (২৪ fps, স্থির অংশ একবারই আঁকা, অ্যাপ খোলা থাকলে থামে) |
| 2026-11-29 (v16.3) | **না** | রিপোর মূল পেজে **`apps`**, **`assets`** ফোল্ডার আর **`index.html`** আপলোড (নতুন ফাইল `assets/space-bg.js` সহ)। Edge Function এ কিছু না | **Chemical Order:** প্যাক সাইজ + পরিমাণ এখন ছোট জোড়া, এক সারিতে পাশাপাশি কয়েকটা (জায়গা না থাকলে নিচে নামে)। কন্টাক্ট বাটন সব ফোনে: Android এ সরাসরি লিস্ট; iPhone এ কপি করা নম্বর পেস্ট বা কন্টাক্ট কার্ড (.vcf) থেকে নাম+নম্বর, আর Safari তে সরাসরি লিস্ট চালুর নিয়ম। **প্রোফাইল ছবি:** ক্যামেরার লাইভ ছবি এখন দেখা যায় (আগে ফ্রেমের বাইরে উল্টে যেত), সামনের/পেছনের ক্যামেরা বদলানো যায়, iPhone এও চলে; গোল দাগের বাইরের অংশ অন্ধকার (আগে উল্টো ছিল)। **হোম:** অ্যাপের লোগো আর নামের পট্টি একসাথে লেগে থাকে ও একসাথে বড়-ছোট হয়; ছোট "⤢ ১০০%" বাটন — স্লাইডার বা −/+ (চেপে ধরলে ধীরে ধীরে) দিয়ে ৫০%–১৮০% মসৃণভাবে। **ব্যাকগ্রাউন্ড:** সৌরজগৎ — মাঝখানে 3D লোগো, চারপাশে গ্রহ ঘোরে (লোগোর সামনে-পেছনে), ঘুরন্ত তারা; দিনে হালকা আকাশ, রাতে গভীর মহাকাশ; কার্ডগুলো একটু স্বচ্ছ। অ্যাপ খোলা থাকলে বা ট্যাব লুকালে অ্যানিমেশন থামে (ব্যাটারি বাঁচে) |
| 2026-11-29 (v16.2) | **না** (দরকার হলে শুধু নতুন ফাইলটা) | কিছু আপলোড লাগবে না। Super Admin বানাতে: `supabase/make-super-admins.sql` খুলে স্যাম্পল ইমেইল বদলে SQL Editor এ Run | নতুন ফাইল `supabase/make-super-admins.sql`: একসাথে কয়েকটা ইমেইলকে Super Admin করার কোড (স্যাম্পল ২টা ইমেইল দেওয়া) |
| 2026-11-29 (v16.1) | **না** (v16 আগে Run না করে থাকলে একবার করুন) | রিপোর মূল পেজে **`apps`**, **`assets`** ফোল্ডার আর **`profile.html`** আপলোড। Edge Function এ কিছু না | **Chemical Order:** অর্ডার ফর্ম থেকে "SCS Transport Cost" ঘর বাদ। এক প্রোডাক্টে একাধিক প্যাক সাইজ — "+ প্যাক সাইজ যোগ করুন" বাটন, প্রতিটার আলাদা পরিমাণ, দাম একই; বিল/চালানে প্রোডাক্ট এক সারিতে, Remark এ "20×1, 10×1"। **Projects:** "One-time Projects" মূল মেনুতে (Projects আর Project Due List এর মাঝে)। **Collection:** সব টেবিলে সাজানো — নতুন/পুরনো, A→Z / Z→A। **মোবাইলের উপরের বার (সব অ্যাপ):** শুধু Home আর ⚙; বাকি (ভাষা, নাইট মোড, সাইন আউট ইত্যাদি) ⚙ এর ভেতরে। **Leave:** নিজের আবেদন নিজে; Admin যাদের অনুমতি দেবে (⚙ → "কে অন্যের জন্য আবেদন দিতে পারবে") তারা অন্যের জন্য দিতে পারবে। **প্রোফাইল ছবি:** গ্যালারি বা ক্যামেরা, তারপর ক্রপ |
| 2026-11-28 (v16) | **হ্যাঁ** — পুরো `supabase/schema.sql` আবার Run (ভার্সন 16: অ্যাপ থেকে অ্যাপে লেখার অনুমতি) | ১) SQL Run। ২) রিপোর মূল পেজে **`apps`** ফোল্ডার আর `admin.html` আপলোড। ৩) একবার: SCS Projects → ⚙ → **"সব কালেকশন Collection অ্যাপে পাঠান"**, আর SCS Monthly Report → ⚙ → একই নামের বাটন (Admin)। Edge Function এ কিছু না | **অটো কালেকশন:** Projects এ কালেকশন দিলে (Cash / Cheque / Bank Transfer, ব্যাংক, চেক নং, চেকের তারিখ, গ্রহণকারী, কোন অ্যাকাউন্টে জমা, বিল নং) নিট টাকা (ভ্যাট/ট্যাক্স বাদে) প্রজেক্টের নামেই Collection অ্যাপে যায়। Collection এ টাকা এডিট করলে Projects এও বদলায়। শুধু কালেকশন ডিলিট করলে দুই জায়গা থেকেই যায়; পুরো প্রজেক্ট ডিলিট করলে Collection এর রেকর্ড থেকে যায়। **ওয়ান টাইম প্রজেক্ট:** Projects এ "One-time Projects" ট্যাব (সিরিয়াল, তারিখ, নাম, কাজের ধরন, বিল, পাওয়া, কবে পাওয়া, বাকি); প্রজেক্ট ফর্মে ধরন "মূল প্রজেক্ট / ওয়ান টাইম প্রজেক্ট"; Due List এ "প্রজেক্টের ধরন" কলাম। **Collection অ্যাপ:** নতুন ট্যাব "One-time Project Collection" (Project Bill আর Chemical Sales এর মাঝে), ড্যাশবোর্ডে আলাদা কার্ড, Total Amount টেবিলে আলাদা কলাম, মোটে যোগ। **Monthly Report → Collection:** কেমিক্যাল সেলসের কালেকশন সেভ হলেই "Chemical Sales Collection" এ যায় (এডিট/ফেরত/মুছলে সেখানেও)। প্রথমবারের "পাঠান" বাটন আগে হাতে দেওয়া একই তারিখ + টাকা + নামের এন্ট্রির সাথে যুক্ত করে — নতুন করে বসায় না, কিছু মোছে না |
| 2026-11-28 (v15.5) | না | রিপোর মূল পেজে **`assets`** আর **`apps`** ফোল্ডার, আর `SMS-OTP-সমস্যা-সমাধান.md` আপলোড; তারপর **Super Admin হিসেবে সাইট একবার খুলুন** | **SMS/ইমেইল কোড না যাওয়ার কারণ ঠিক করা:** Supabase এ ফাংশনের নাম "scs-api" হলেও URL ছিল `/functions/v1/smooth-endpoint`; সাইট খুঁজছিল `/scs-api`। এখন ঠিকানা `assets/config.js` এর নতুন `API_FUNCTION` থেকে আসে (`smooth-endpoint`) — লগইন কোড, পুশ, Drive ব্যাকআপ সব সেখানে যায়। ফাংশনে সর্বশেষ কোডই আছে (পরীক্ষিত); Edge Function এ কিছু করতে হবে না। পুরো নোট: `SMS-OTP-সমস্যা-সমাধান.md` |
| 2026-11-28 (v15.4) | না | রিপোর মূল পেজে **`apps`** ফোল্ডার আপলোড | **Monthly Report:** Admin এর ভেতরে শুধু Admin মেনু (রিপোর্ট বাছাই, মাস, রিপোর্ট ট্যাব লুকানো; "← রিপোর্টে ফিরুন" বাটন); "Sync Data" বাটন আর "Sheet Sync" ট্যাব কোড থেকে বাদ (Loan Setup এখন প্রথম)। **যার কাজ সে-ই দেবে:** Attendance — নিজের নাম নিজে থেকে বাছা, তালিকায় শুধু নিজে; Admin ⚙ মেনুতে "অন্যের হাজিরা দেওয়া" চালু করলে অন্যজনও দিতে পারে, রেকর্ডে "Given by: নাম" লেখা থাকে (ডিফল্ট বন্ধ; Leave Record এ সবাই সবারটা দেখে আগের মতো)। Leave — শুধু নিজের নামে আবেদন (Admin অন্যের নামে দিলে বিবরণে লেখা থাকে); Approved by = যে Admin অনুমোদন দিলেন তাঁর নাম। Daily Expense — নিজের নামে ভাউচার, ড্রাফট শুধু নিজে দেখে (সাবমিটের পর সবাই)। Chemical Order — Order By নিজের নাম, সাধারণ ইউজার বদলাতে পারে না (Admin পারে, নোটিফিকেশনে "entered by Admin" লেখা)। Requisition — Requisition By = নিজের নাম (আইডি), মোবাইল অ্যাকাউন্ট থেকে; সাধারণ ইউজার বদলাতে পারে না। Central Store — ইন/আউটে আগে থেকেই অ্যাকাউন্টের নাম যায় |
| 2026-11-28 (v15.3) | না | রিপোর মূল পেজে **`apps`, `assets`** ফোল্ডার আপলোড | **ব্রাউজারের অ্যালার্ট নেই:** সব অ্যাপ ও পোর্টালে alert / confirm / prompt এখন পেজের ভেতরের পপআপে (Android WebView এও চলে); "হ্যাঁ" চাপলে যে বাটন থেকে প্রশ্ন এসেছিল সেটা নিজে থেকে আবার চলে। **মোবাইল টপবার:** অ্যাপের নাম নিজের লাইনে পুরোটা, বাটন নিচের লাইনে। **Central Store:** টেবিলে লম্বা লেখার কলাম (ব্র্যান্ড, নাম, মন্তব্য) বাঁয়ে, সংখ্যা/ছোট কোড মাঝখানে (প্রতিটা কলাম নিজে থেকে বোঝে); ড্যাশবোর্ডের "আজকের কার্যক্রম" বাক্সে আজ / মাস / বছর / লাইফটাইম বাটন (একই জায়গায় বদলায়, শেষ বাছাই মনে থাকে) |
| 2026-11-28 (v15.2) | না (v15 এর SQL আগে Run না করে থাকলে সেটা করুন) | রিপোর মূল পেজে **`apps`, `assets`** ফোল্ডার আর `index.html`, `android-print-bridge.md` আপলোড | **দ্রুত খোলা:** বড় শিটের টুকরো এখন ডিভাইসে জমা থাকে (IndexedDB) — পরের বার অ্যাপ খুললে শুধু বদলানো টুকরো নামে (বড় Quotation ডাটায় "খুলছে…" এ আটকে থাকার সমস্যা)। **Quotation/Workspace মার্জিন:** টুলবারের 📐 বাটনে লাইভ প্যানেল — উপর/নিচ/পাশের মার্জিন আর প্রতি পেজে লেখা কোথা থেকে শুরু (মিমি, −/+), বদলালেই পেজে দেখা যায়; Admin এ মার্জিন সেভ করলে খোলা কোটেশনেও বসে। **জাতীয় সংগীত:** গান বাজার সময় যেকোনো অ্যাপ লিংক হোমের ভেতরেই খোলে, অ্যাপের হোম বাটনে ফিরলে গান থামে না, পাতা রিলোড হলেও যেখানে ছিল সেখান থেকে চলে; ভাসমান গানের বাটন অর্ধেক আকারে। **হোম পেজ:** অ্যাপ তালিকা নতুন ডিজাইন — বাঁয়ে গোল লোগো, ডানে অ্যাপের রঙের পট্টিতে নাম; আকার ছোট/মাঝারি/বড় (A− A A+ বা ⚙ মেনু); ডান কোণে বাংলাদেশ সময় (লাইভ), তারিখ, বার। **Android অ্যাপের প্রিন্ট:** সব অ্যাপের প্রিন্ট (window.print, লুকানো ফ্রেম, নতুন উইন্ডো) আর PDF/Word ডাউনলোড একটাই কমান্ডে — Android WebView এ `SCSAndroid` থাকলে Android এর নিজের প্রিন্ট ডায়ালগ খোলে (কোড: `android-print-bridge.md`); সাধারণ ব্রাউজারে আগের মতো |
| 2026-11-28 (v15.1) | না (v15 এর SQL আগে Run না করে থাকলে সেটা করুন) | রিপোর মূল পেজে **`apps`, `assets`** ফোল্ডার আপলোড | **ভুল ঠিক করা:** v15 এ প্রতিটা অ্যাপের নিজের ব্যাকআপ · রিস্টোর · রিসেট সরিয়ে ফেলা হয়েছিল — সেটা আবার আগের মতো ফিরিয়ে আনা হয়েছে (মোছার কোডটাই বাদ)। Apps Script অ্যাপ থেকে নেওয়া JSON ব্যাকআপ আগের মতো অ্যাপের ভেতর থেকেই রিস্টোর হয় (বড় ফাইলও, কারণ ইঞ্জিন এখন বড় শিট টুকরো করে রাখে)। ⚙ মেনুর নতুন "ব্যাকআপ · রিস্টোর · রিসেট" প্যানেল বাড়তি হিসেবে থাকছে |
| 2026-11-28 (v15) | **হ্যাঁ** — পুরো `supabase/schema.sql` আবার Run করুন (ভার্সন 15) | ১) Supabase SQL Editor এ `schema.sql` Run। ২) **Edge Function `scs-api` আবার deploy** (নতুন `backup_drive`)। ৩) রিপোর মূল পেজে **`apps`, `assets`, `google-drive-backup`** ফোল্ডার আর `admin.html` আপলোড। ৪) Google Drive অটো ব্যাকআপ ব্যবহার করলে: Admin Console > Backup > "Apps Script কোড কপি করুন" → আগের Apps Script প্রজেক্টে পেস্ট → Deploy → Manage deployments → ✏️ → New version → Deploy (URL একই থাকে) | **অ্যাপের পিন-লগইন পুরো বাদ**: ১০টা অ্যাপের পিন-লগইন স্ক্রিন বিল্ডের সময়ই কোড থেকে মুছে ফেলা (লুকানো নয়); খোলার সময় শুধু SCS এর "খুলছে…" স্ক্রিন, সমস্যা হলে কারণ + আবার চেষ্টা। **বড় ডাটা**: ১.৫ MB এর বড় শিট টুকরো হয়ে থাকে (`gas_chunks`), একটা জিনিস বদলালে শুধু সেই টুকরো যায় — ৭৮ MB বা আরও বড় ডাটা সেভ/রিস্টোর হয়। **সব অ্যাপে একটাই ব্যাকআপ · রিস্টোর · রিসেট** (⚙ মেনু, অ্যাপের Admin; Admin Console এ "সব অ্যাপ"): ডিভাইসে ডাউনলোড (.scsbackup.gz), Google Drive এ অটো ব্যাকআপ (মিনিট/ঘণ্টা/দিন, "পরিবর্তন না থাকলে নেবে না" অপশন, শেষের কয়টা রাখবে), রিস্টোর — সব (A–Z) বা কাস্টম (শিট/সেটিং/ফাইল আলাদা বাছাই), পুরনো অ্যাপের JSON (যেমন Quotation এর scsq-backup) ও চলে; রিসেট — প্রশ্ন + টিক → লাইফটাইম ব্যাকআপ → ১০ মিনিটের মধ্যে "RESET" + অ্যাপের অ্যাডমিন পিন (সব অ্যাপে: ইমেইল কোড), সময় পেরোলে বাতিল। (অ্যাপগুলোর নিজের ব্যাকআপ সরানো হয়েছিল — v15.1 এ ফেরত আনা হয়েছে।) Drive receiver এখন বড় ফাইল টুকরো করে নেয়, প্রতিটা অ্যাপ আলাদা সাব-ফোল্ডারে। **নোটিফিকেশন**: কাজের নোটিফিকেশনে (ছুটি, খরচের ভাউচার, রিকুইজিশন) "খুলে অনুমোদন করুন" / "পরে মনে করিয়ে দিন" (১৫ মিনিট/১ ঘণ্টা/৩ ঘণ্টা/কাল সকাল); তখনো বাকি থাকলে ভদ্র রিমাইন্ডার, ছুটির আবেদন ৩ ঘণ্টা পরেও Pending থাকলে নিজে থেকেও মনে করায়। হাজিরা: অফিস টাইমে, ১০ মিনিট পরেও না দিলে আরেকবার; সেদিনের ছুটির আবেদন (অনুমোদিত বা অপেক্ষায়) থাকলে যায় না। Chemical Order: অর্ডার এডিট/ডিলিট হলে অ্যাপের Admin দের নোটিফিকেশন (নতুন নিয়ম `chemical-order.order_changed`)। প্রতি মিনিটের কাজ: `scs-every-minute` (pg_cron) |
| 2026-11-28 (v14.1) | না (SQL লাগবে না — v14 আগে Run না করে থাকলে সেটা করুন) | রিপোর মূল পেজ থেকে **`apps`, `assets`** ফোল্ডার আর `index.html`, `admin.html`, `activity.html` টেনে ছাড়ুন। Edge Function-এ কিছু না | **লাইব্রেরি/প্যাড ঠিক করা:** অ্যাপ এখন লাইব্রেরির ছবি (প্যাড, সিল, সিগনেচার, লোগো) সরাসরি ব্রাউজার থেকে আনে — আগে সার্ভার ফাংশন ঘুরে আনত, তাই ধীর ছিল আর মাঝে মাঝে আসত না (যেমন Workspace এ Letter প্যাড)। Workspace/Quotation এ পেজ Letter/A4/Legal বদলালে সেই মাপের প্যাড নিজে থেকে বসে। 📚 পিকার এখন সব ইউজারের জন্য (আগে শুধু অ্যাডমিন), Workspace এর ছবি/সিলের লিংকের ঘরেও; বাছাই করলে "Load" নিজে চাপে; ধরন অনুযায়ী ফিল্টার (প্যাড/সিল/সিগনেচার/লোগো)। **টপবার:** Quotation/Workspace এ হোম ও সেটিংস বাটন Logout এর ভেতরে বসে যাচ্ছিল — এখন সব অ্যাপে আগে Home, তারপর Settings, তারপর বাকিগুলো। Central Store এর Activity Log আর Projects এর নিজের গিয়ার SCS গিয়ার মেনুর ভেতরে (একটাই সেটিংস)। **Admin Console:** "Logo" ট্যাব এখন "📁 Documents" (লেটারহেড/প্যাড, সিল, সিগনেচার, লোগো)। Apps → Edit এ অ্যাপের আইকন ছবি আপলোড (২৫৬px বর্গ, স্বচ্ছতা থাকে) বা ইমোজি। হোমের টাইল ফোনের মতো: বড় আইকন, নিচে নাম |
| 2026-11-28 (v14) | **হ্যাঁ** — `schema.sql` পুরোটা আবার Run (৪টা নতুন অ্যাপ নিবন্ধন) | রিপোর মূল পেজ থেকে **`apps`, `assets`, `tools`** ফোল্ডার আর `admin.html` টেনে ছাড়ুন। Edge Function-এ কিছু না | **শেষ ৪টা অ্যাপ:** SCS Central Store, SCS Projects (Bill & Measurement সহ — আলাদা ট্যাবে `bill.html`), SCS Quotation, SCS Workspace। সবগুলোতে পিন-লগইন নেই (SCS অ্যাকাউন্ট), অ্যাডমিন = Admin Console পিন। এডিট/ডিলিটের আগের পিন আগের মতো অ্যাপের ইউজার পিন দিয়ে। Workspace আর Quotation ব্রাউজারে আলাদা তথ্য রাখে। পুরনো ডাটা: প্রতিটা অ্যাপের Admin → Backup → Restore (JSON)। Admin Console → Users এ যাদের দরকার তাদের অ্যাক্সেস দিন |
| 2026-11-28 (v13.1) | না (SQL লাগবে না) | রিপোর মূল পেজ থেকে **`apps`, `assets`** ফোল্ডার আর `index.html` টেনে ছাড়ুন | **ঠিক করা:** Chemical Order এ লাইব্রেরির প্যাড দিয়ে প্রিন্টে "No item with the given ID" এরর — এখন ইঞ্জিন লিংক (লাইব্রেরি) থেকে প্যাড/সিল/ছবি আনে; পুরনো Google Drive আইডি থাকলে Drive থেকে আনার চেষ্টা করে ("Anyone with the link" শেয়ার থাকলে)। সব অ্যাপের জন্য একসাথে। **জাতীয় সংগীত:** হোম পেজের উপরে 🎵 — বাজার সময় কোনো অ্যাপ খুললে হোমের ভেতরেই পুরো স্ক্রিনে খোলে, তাই গান থামে না (নিচে ছোট 🎵 ⏸ বাটন); হোম বাটনে ফিরলেও চলতে থাকে। Report ও Worker অ্যাপের নিজের গানের বাটন সরানো |
| 2026-11-28 (v13) | **হ্যাঁ** — `schema.sql` পুরোটা আবার Run (কোম্পানির লাইব্রেরি) | রিপোর মূল পেজ থেকে **`apps`, `assets`** ফোল্ডার আর `admin.html`, `profile.html` টেনে ছাড়ুন। Edge Function-এ কিছু না (v12 এর Deploy আগে না করে থাকলে সেটা করুন) | **ঠিক করা:** মোবাইলে অ্যাডমিন পিনের কিপ্যাড ভেঙে যাচ্ছিল ও লেখা দেরিতে উঠছিল (মেনু-সোয়াইপের নিয়ম কিপ্যাড ধরছিল) — এখন আগের মতো ও দ্রুত। হেডারের Sync বাটন গিয়ার মেনুতে "Refresh data" (রিয়েল-টাইম থাকায় দরকার কম)। প্রোফাইলে পদবি/বিভাগ দেখা যায়, বদলান শুধু Super Admin। Chemical Order: History-তে মোছার বাটন নেই, মোছা Admin পাতার "History cleanup" কার্ডে। **কোম্পানির লাইব্রেরি** (Admin Console → Branding): যত খুশি প্যাড/সিল/সিগনেচার/লোগো, নামসহ; অ্যাপের সেটিংসে সিল/সিগনেচার/লোগো/প্যাডের ঘরের পাশে 📚 দিয়ে বেছে নেওয়া যায় (Google Drive লিংক লাগে না)। Report ও Worker এ অন্য গান সেট না থাকলে জাতীয় সংগীত বাজে |
| 2026-11-28 (v12) | **হ্যাঁ** — `schema.sql` পুরোটা আবার Run | রিপোর মূল পেজ থেকে **`apps`, `assets`** ফোল্ডার আর `index.html`, `admin.html`, `profile.html`, `migrate.html`, `sw.js` টেনে ছাড়ুন। **`supabase/functions/scs-api/index.ts` বদলেছে → scs-api এ আবার পেস্ট করে Deploy (A3)** | অ্যাকাউন্টের নিরাপত্তা: মোবাইল/ইমেইল বদলাতে Super Admin এর অনুমোদন (প্রোফাইলে "অনুরোধ"), পাসওয়ার্ড বদলাতে বর্তমান পাসওয়ার্ড + নিরাপত্তা নোটিফিকেশন, Employee ID শুধু Super Admin, ডকুমেন্ট ইউজার মুছতে পারে না (ডাউনলোড পারে)। Admin Console → ইউজার: অস্থায়ী পাসওয়ার্ডে রিসেট (পরের লগইনে নিজে নতুন পাসওয়ার্ড), ইমেইল বদল, অ্যাকাউন্ট ডিলিট ২ রকম ("চলে গেছে — ইতিহাস থাকবে" / "ভুল করে খোলা — পুরো মুছে ফেলা"), এই ব্যক্তির কোন নোটিফিকেশন বন্ধ। প্রোফাইলে "আমার নোটিফিকেশন"। হোমে শুধু অনুমতি থাকা অ্যাপ; অ্যাপের ক্রম ▲▼ (Apps & admin PINs)। Google Sheet ইম্পোর্ট সরানো (শুধু JSON)। দ্রুত লোড: ভার্সন-নম্বরওয়ালা ফাইল ফোনে/কম্পিউটারে ক্যাশ |
| 2026-11-28 (v11) | **হ্যাঁ** — `schema.sql` পুরোটা আবার Run (ভিজিটর লিংক, সময়কাল-ভিত্তিক টোটাল ব্যাকআপ, নিরাপদ রিসেট) | রিপোর মূল পেজ থেকে **`apps`, `assets`, `tools`** ফোল্ডার আর `index.html`, `admin.html` টেনে ছাড়ুন। **`supabase/functions/scs-api/index.ts` বদলেছে → Supabase → Edge Functions → scs-api এ কোড আবার পেস্ট করে Deploy (A3)** — না করলে রিসেটের ইমেইল কোড যাবে না | সব অ্যাপের টপ বার এক রকম: একটাই সেটিংস আইকন (অ্যাপের নিজের সেটিংস/লগ ওই মেনুতে, শুধু সেই অ্যাপে), মোবাইলে পুরো নাম, লগইন স্ক্রিন আর ঝলকায় না, লগআউটের আগে নিশ্চিতকরণ, মেনু বার মোবাইলে এক লাইনে সোয়াইপ, রিলোডে আগের ট্যাবে ফেরে, সব অ্যাপে ডিফল্ট ইংরেজি। Worker Attendance এর **ভিজিটর লিংক** (লগইন ছাড়া শুধু হাজিরা ও মজুরি দেখা, পিন থাকলে পিন)। Requisition: Summary-তে ৩টা ভিউ, সিল/প্যাড/লোগো লোড না হলে প্রিন্ট হয় না, চালানের প্যাড আপলোড (Admin → Drive Folder)। হোম আরও কম্প্যাক্ট। টোটাল ব্যাকআপ: লাইফটাইম/বছর/মাস/তারিখ, রিসেট: লাইফটাইম ব্যাকআপ + ইমেইল কোড + ৭ ধাপ |
| 2026-11-28 (v10) | **হ্যাঁ** — `schema.sql` পুরোটা আবার Run (৩টা নতুন অ্যাপ নিবন্ধন) | রিপোর মূল পেজ থেকে **`apps`, `assets`, `tools`** ফোল্ডার আর `index.html`, `admin.html`, `profile.html`, `activity.html`, `404.html` টেনে ছাড়ুন | নতুন অ্যাপ: **Requisition, Worker Attendance & Wage, Collection** (লাইভে এখনো টেস্ট হয়নি)। সব অ্যাপের টপ বার সরু, মোবাইলে এক লাইনে। Leave-এর হেডার ঠিক, Fit বাটন সরানো। অনুমোদনের অপেক্ষার পেজে নোটিফিকেশন চালুর বাটন, অনুমোদন হলে নিজে থেকে হোমে যায়। হোম পেজ কম্প্যাক্ট, জীবন্ত ব্যাকগ্রাউন্ড, 3D লোগো |
| 2026-11-28 (v9) | **হ্যাঁ** — `schema.sql` পুরোটা আবার Run (নতুন অ্যাপ Daily Expense নিবন্ধন + নোটিফিকেশন নিয়ম) | রিপোর মূল পেজ থেকে **`apps`, `assets`, `tools` ফোল্ডার** আর `admin.html` টেনে ছাড়ুন (C-4)। Edge Function-এ কিছু না | **নতুন অ্যাপ: SCS Daily Expense** (Apps Script-এর হুবহু UI ও সব ফিচার: ভাউচার, সাবমিট পিন, দুই অ্যাপ্রুভার, প্রিন্ট, ব্যাকআপ/রিস্টোর/রিসেট, অটো ব্যাকআপ)। **ঠিক করা হয়েছে:** Leave অ্যাপ খুলছিল না ("Unexpected token finally")। Chemical Order-এ মোবাইলে নম্বরের ঘর পুরো চওড়া, আর পরিচিত কন্টাক্ট আইকন। অ্যাপের নিজের সেটিংস/লগ বাটন এখন SCS-এর একটা গিয়ার মেনুর ভেতরে (দুটো গিয়ার আর নেই)। ইঞ্জিন এখন Apps Script-এর মতো প্রতিটা কল নতুন করে শুরু করে, তাই অন্য কারও সেভ করা ডাটা পুরনো দেখায় না |
| 2026-11-27 (v8) | **হ্যাঁ** — `schema.sql` পুরোটা আবার Run | **`apps`, `assets` ফোল্ডার পুরোটা**, আর `admin.html`, `migrate.html`, `tools/build-app.ps1` (রিপোর মূল পেজ থেকে ফোল্ডার ধরে টেনে ছাড়ুন, C-4)। GitHub থেকে মুছুন: `apps/leave/backend.js`। Edge Function-এ কিছু না | Apps Script-এর **সর্বশেষ** Attendance (JSON ব্যাকআপ/রিস্টোর/রিসেট/অটো ব্যাকআপ) আর **Leave Application** (একই ফিচার) — দুটোই এখন ইঞ্জিনে, UI হুবহু। ডাটা একবারই থাকে: v7-এর কপি-টেবিল সরানো হয়েছে, Report সরাসরি Chemical Order আর Attendance-এর ডাটা পড়ে। **বাগ ফিক্স:** ইঞ্জিনের `getSheets()` ভুলের কারণে Chemical Order খালি পেজ দেখাতে পারত। হাজিরার রিমাইন্ডার নতুন Leave-এর ছুটি দেখে। Data migration পেজে চার অ্যাপের JSON রিস্টোরের নিয়ম |
| 2026-11-27 (v7) | **হ্যাঁ** — `schema.sql` পুরোটা আবার Run (নতুন সেকশন 14: শেয়ার টেবিল) | `apps/monthly-report/` ফোল্ডার, `admin.html` (আর রেকর্ডের জন্য `supabase/schema.sql`)। Edge Function-এ কিছু না | (v8-এ সরানো হয়েছে) Chemical Order আর Attendance অ্যাপ সেভ করলেই ডাটা নিজে থেকে আসল টেবিলে যেত: `chem_orders`, `att_records`, `att_employees`, `att_monthly_summary`। Report এগুলো শুধু পড়তে পারে। SQL Run করার সাথে সাথে এখন পর্যন্ত থাকা ডাটাও টেবিলে কপি হয়। আগের ইঞ্জিনে সব ঘরে লেখা মাসের টাইটেল Report নিজেই ঠিক করে নেয় |
| 2026-11-27 (v6.1) | **হ্যাঁ** — `schema.sql` পুরোটা আবার Run (নতুন `gas_links` + `gas_can`) | পুরো `apps/monthly-report/`, `apps/attendance/`, `apps/chemical-order/` ফোল্ডার (**ভেতরের `index.html` সহ সব ফাইল**), `assets/gas/runtime.js`, `assets/gas/host.js`, `tools/build-app.ps1`। GitHub থেকে **মুছবেন:** `apps/monthly-report/backend.js` (পুরনো)। Edge Function-এ কিছু করতে হবে না। আপলোডের পর GitHub → Actions-এ সবুজ ✓ আসা পর্যন্ত অপেক্ষা করুন, তারপর পেজ রিলোড করুন | নতুন Report অ্যাপ (ইঞ্জিনে, Apps Script-এর হুবহু), যা Chemical Order-এর অর্ডার সরাসরি পড়ে। Attendance মাসিক সামারি Report-এ লেখে, আর অ্যাপ খুললেই পুরনো মাসগুলোও বানায়। Merge করা সেল Google Sheets-এর মতো। ফাইলে ভার্সন নম্বর যোগ হয়েছে, তাই পুরনো ক্যাশ আর সমস্যা করবে না |
| (ভুল আপলোড ঠিক করা) | — | repo-র মূলে ভুল করে ওঠা `attendance/`, `monthly-report/` ফোল্ডার আর `host.js`, `runtime.js`, `build-app.ps1` মুছে দিন। তারপর নিচের নিয়মে (C-4) `apps`, `assets`, `tools` ফোল্ডারগুলো আবার আপলোড করুন | ফাইল ভুল জায়গায় থাকলে সাইট পুরনো ফাইলই চালায় |
| (সব ফাইল মুছে আবার আপলোড করলে) | — | `.github/workflows/github-pages.yml` আবার বানাতে হবে (Add file → Create new file → নাম লিখে প্রজেক্টের ফাইলের লেখা পেস্ট → Commit)। এটা না থাকলে GitHub Pages আর আপডেট হয় না, সাইটে পুরনো ফাইলই থেকে যায়। চেক করুন: repo → **Actions** ট্যাবে নতুন রান আর সবুজ ✓ | — |
| (ভুল হলে) | — | "getLiveReportData is not a function" এরর = সাইটে **পুরনো `apps/monthly-report/index.html`** রয়ে গেছে। নতুন index.html আপলোড করুন আর পুরনো backend.js মুছুন | — |
| 2026-11-27 (v6, ধাপ ১-এর প্রথম অংশ) | **হ্যাঁ** — পুরো `supabase/schema.sql` | সব ফাইল; নতুন `assets/gas/` ফোল্ডার, `file.html`, `tools/`; `apps/attendance/` ও `apps/chemical-order/` পুরো ফোল্ডার নতুন করে (পুরনো `backend.js` মুছে গেছে — GitHub থেকেও মুছুন); **`supabase/functions/scs-api/index.ts` বদলেছে → Supabase-এ scs-api এর কোড আবার পেস্ট করে Deploy (A3)** | **Apps Script ইঞ্জিন**: অ্যাপের আসল Code.gs + Index.html হুবহু চলে, Google Sheet/Drive এর জায়গায় Supabase। নতুন **Attendance** ও **Chemical Order** (Apps Script Source এর সর্বশেষ ভার্সন) ইঞ্জিনে; এমপ্লয়ি অটো-সিঙ্ক, অ্যাকাউন্ট দিয়ে লগইন, অ্যাডমিন = Admin Console পিন, নিজের হাজিরা শুধু নিজে, নতুন অর্ডারে নোটিফিকেশন, রিয়েল-টাইম। পুরো Google Sheet (.xlsx) একবারে আনা: Admin Console → Tools → Data migration। ⚠️ Monthly Report এখনো পুরনো ভার্সন — পরের ধাপে নতুন Report আসছে |
| 2026-11-25 (v5) | **হ্যাঁ** — পুরো `supabase/schema.sql` | সব ফাইল; নতুন `.github/workflows/github-pages.yml`, `.nojekyll`, `supabase/functions/scs-api/index.ts`। **নতুন একবারের কাজ: A3 (Edge Function scs-api ডিপ্লয়)**। `netlify/lib/` ফোল্ডার মুছে গেছে — GitHub থেকেও মুছে দিন | Netlify বা GitHub Pages যেকোনো জায়গায় ডিপ্লয়; সার্ভারের কাজ Supabase Edge Function-এ; SMS/ইমেইলের গোপন তথ্য ফাইলে নয়, Supabase Secrets-এ; সব অ্যাপ রিয়েল-টাইম (Chemical Order, Attendance, Monthly Report, Leave, Admin Console-এর ইউজার তালিকা) |
| 2026-11-15 (v4) | **হ্যাঁ** — পুরো `supabase/schema.sql` | সব ফাইল, বিশেষ করে `apps/leave/`, `netlify/functions/`, `index.html`, `admin.html`, `migrate.html`, `assets/scs-core.js`, `apps/chemical-order/` | নতুন অ্যাপ **SCS Leave Application**; ইমেইলে কোড; কাস্টমাইজ করা যায় এমন নোটিফিকেশন; ক্লক ইন/আউট রিমাইন্ডার; Activity Log-এ পিন/পাসওয়ার্ড লুকানো; Chemical Order হিস্ট্রি ফিল্টার ও মার্ক করে ডিলিট |
| 2026-11-13 (v3.1) | না | `admin.html`, `index.html`, `activity.html`, `assets/scs-core.js`, `assets/portal.css` | ইউজার "উধাও" হওয়া ঠিক, নতুন Users & access UI, টপ বারে 🕘 আইকন |
| 2026-11-13 (v3) | হ্যাঁ | সব ফাইল | SMS কোড দিয়ে অ্যাকাউন্ট/লগইন, অনুমোদন ঠিক, Employee ID বদলানো, টপ বারে হোম বাটন, Google Drive ব্যাকআপ |
| 2026-11-13 (v2) | হ্যাঁ | সব ফাইল | প্রোফাইল = এমপ্লয়ি, অ্যাডমিন পিন, নোটিফিকেশন, লোগো, Admin Console |

> ডাটাবেস আপডেট হয়েছে কি না: Admin Console খুললে উপরে লাল সতর্কবার্তা না এলে ঠিক আছে।
> SQL Run-এর পর "Success. No rows returned" দেখালেই সফল।

## যা যা লাগবে

| জিনিস | কোথা থেকে | কোথায় বসবে |
|---|---|---|
| Supabase **Project URL** | Supabase → Project Settings → Data API (বা API) | `assets/config.js` |
| Supabase **anon / publishable key** | Project Settings → API Keys | `assets/config.js` (এটা পাবলিক থাকার জন্যই তৈরি) |
| Supabase **service_role / secret key** (গোপন) | ওই একই পেজ | কোথাও বসাতে হয় না (Supabase Edge Function নিজেই পায়)। শুধু Netlify function ব্যবহার করলে Netlify env var-এ |
| SMS: এন্ডপয়েন্ট লিংক, API key, Sender ID | আপনার SMS কোম্পানি | Supabase → Edge Functions → **Secrets** (A4) |
| Gmail ঠিকানা + App Password | Google Account | Supabase → Edge Functions → **Secrets** (A4) |

> ⚠️ কোনো গোপন তথ্য (service_role key, SMS API key, Gmail পাসওয়ার্ড) **কখনো কোনো ফাইলে লিখবেন না।** GitHub Pages ফ্রিতে চালাতে repo পাবলিক রাখতে হয়, তখন ফাইলের সব কিছু সবাই দেখতে পায়।

---

## A. Supabase (ডাটাবেস + লগইন + সার্ভার)

> আগের Supabase প্রজেক্টই ব্যবহার করলে A1 বাদ দিন। ডাটা যেমন আছে তেমনই থাকবে।

**A1. নতুন প্রজেক্ট (শুধু একদম নতুন হলে)**
supabase.com → New project → Region: Singapore → নাম আর ডাটাবেস পাসওয়ার্ড দিয়ে Create।

**A2. ডাটাবেস তৈরি / আপডেট**
1. Database → **Extensions** → `pg_cron` আর `pg_net` চালু করুন (রিমাইন্ডার, অটো ব্যাকআপ আর অ্যাপ বন্ধ থাকলেও পুশের জন্য)।
2. SQL Editor → New query → `supabase/schema.sql` ফাইলের **পুরোটা** পেস্ট → Run → "Success" দেখাবে।
   কোড আপডেটের পর আবার Run করা নিরাপদ, আগের ডাটা মুছে যায় না।

**A3. সার্ভার ফাংশন `scs-api` ডিপ্লয় (একবার, আর ফাইলটা বদলালে আবার)**
1. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**।
2. Function name: `scs-api` (হুবহু এই নাম)। নতুন Supabase প্রজেক্টে এই ফাংশন **নতুন করে বানাতেই হবে** — আগের প্রজেক্টের ফাংশন নতুনটায় থাকে না।
   সাইট নিজে থেকে `config.js` এর `API_FUNCTION`, তারপর `scs-api`, তারপর `smooth-endpoint` চেষ্টা করে, যেটা পায় সেটাই মনে রাখে — তাই `config.js` এর এই নাম না বদলালেও চলে।
3. এডিটরের সব লেখা মুছে প্রজেক্টের `supabase/functions/scs-api/index.ts` ফাইলের **পুরোটা** পেস্ট → **Deploy function**।
4. ফাংশনটা খুলে **Details / Settings** → **Enforce JWT verification** (Verify JWT) **বন্ধ** করুন → Save।
   এটা বন্ধ না করলে অ্যাকাউন্ট খোলার কোড যাবে না। ফাংশন নিজেই লগইন যাচাই করে, তাই বন্ধ রাখা নিরাপদ।
5. পরে আমি `index.ts` বদলালে আপডেট লগে লেখা থাকবে। তখন একই ফাংশনের Code ট্যাবে নতুন কোড পেস্ট করে আবার Deploy করবেন।

**A4. SMS আর ইমেইলের গোপন তথ্য (প্রথম দিন থেকেই কোড যাওয়ার জন্য)**
Supabase → Edge Functions → **Secrets** (বা Manage secrets) → Add new secret:

| Name | Value |
|---|---|
| `SMS_API_URL` | SMS পাঠানোর এন্ডপয়েন্ট লিংক (যেমন `https://bulksmsbd.net/api/smsapi`) |
| `SMS_API_KEY` | আপনার SMS API key |
| `SMS_SENDER_ID` | Sender ID / Masking ID |
| `SMS_PARAM_KEY`, `SMS_PARAM_MESSAGE`, `SMS_PARAM_TO`, `SMS_PARAM_SENDER` | (ঐচ্ছিক) SMS কোম্পানি কোন নামে তথ্য চায়। ডিফল্ট `api_key`, `msg`, `to`, `sender_id`। BulkSMSBD হলে: `api_key`, `message`, `number`, `senderid` |
| `SMTP_USER` | আপনার Gmail ঠিকানা |
| `SMTP_PASS` | Gmail **App Password** (১৬ অক্ষর): Google Account → Security → 2-Step Verification চালু → App passwords → নাম "SCS" → Create |

- পরে Admin Console → **SMS & Email** থেকে বদলানো যায়। সেখানে সেভ করা সেটিং সবার আগে ব্যবহার হয়।
- ইমেইল port 465 (SSL) দিয়ে যায়। Gmail-এ এটাই ডিফল্ট, অন্য কিছু বসাতে হয় না।
- ইমেইল কোড আপনার নিজের Gmail দিয়ে যায় (দিনে প্রায় ৫০০টা), তাই Supabase-এর "email rate limit" আর লাগে না।

**A5. লগইনের ঠিকানা (প্রতিবার সাইটের ঠিকানা বদলালে আবার করবেন)**
Authentication → URL Configuration:
- **Site URL** = আপনার মূল সাইট, যেমন `https://scs-xyz.netlify.app` বা `https://<github-নাম>.github.io/<repo-নাম>/`
- **Redirect URLs** → Add URL → প্রতিটা সাইটের জন্য একটা করে, শেষে `/**`:
  `https://scs-xyz.netlify.app/**` এবং/অথবা `https://<github-নাম>.github.io/<repo-নাম>/**`

**A6. ইমেইল কনফার্মেশন বন্ধ রাখা (সুপারিশ)**
Authentication → **Sign In / Providers** → **Email** → **Confirm email** = OFF → Save।
অ্যাকাউন্ট খোলা SMS বা ইমেইল কোড দিয়ে যাচাই হয়, আর অ্যাডমিন অনুমোদন ছাড়া কেউ কোনো অ্যাপে ঢুকতে পারে না।

**A7. (ঐচ্ছিক) Supabase-এর নিজের রিসেট ইমেইল**
শুধু SMTP সেট না থাকলে ব্যবহার হয়। Authentication → Emails → Templates → **Reset Password** → Message body:
```html
<h2>Reset your SCS Management password</h2>
<p>Your reset code:</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
<p>Enter this code on the "Reset password" page, or click: <a href="{{ .ConfirmationURL }}">Reset password</a></p>
```

---

## B. কোডে Supabase কী বসানো

`assets/config.js`:
```js
SUPABASE_URL: 'https://xxxxxxxx.supabase.co',
SUPABASE_ANON_KEY: 'eyJhbGciOi...',   // anon / publishable key (service_role না!)
```

---

## C. GitHub (দুই অপশনেই লাগে)

1. github.com → New repository।
   - শুধু **Netlify** ব্যবহার করলে: **Private** রাখুন।
   - **GitHub Pages** ব্যবহার করলে (ফ্রি অ্যাকাউন্টে): **Public** রাখতে হবে। কোনো ফাইলে গোপন তথ্য নেই, তাই সমস্যা নেই।
2. "uploading an existing file" (বা Add file → Upload files) → `SCS Management` ফোল্ডারের **ভেতরের সব কিছু** টেনে ছাড়ুন → Commit।
   - `config.js`-এ আসল URL আর anon key থাকতে হবে, নইলে সাইটে "Setup pending" দেখাবে।
3. `.github` ফোল্ডার আর `.nojekyll` ফাইল অনেক সময় টেনে ছাড়লে যায় না (নামের শুরুতে বিন্দু)। GitHub Pages ব্যবহার করলে দেখে নিন:
   - repo-তে `.github/workflows/github-pages.yml` না থাকলে: **Add file → Create new file** → নামের ঘরে `.github/workflows/github-pages.yml` লিখুন → প্রজেক্টের ওই ফাইলের লেখা পেস্ট → Commit।
   - `.nojekyll` না থাকলেও চলবে (workflow নিজেই বানায়)।
4. **পরে আপডেট আপলোড করার সঠিক নিয়ম (খুব জরুরি):** ফাইল সবসময় নিজের ফোল্ডারের ভেতরে যেতে হবে।
   - repo-র **মূল পেজে** (github.com/<আপনি>/SCS-Management) থাকুন → Add file → Upload files।
   - File Explorer-এ `D:\Web App\SCS Management` খুলে **`apps`, `assets`, `tools` ফোল্ডারগুলোকেই** টেনে ছাড়ুন। ফোল্ডার খুলে ভেতরের ফাইল টানবেন না।
   - Commit করার আগে লিস্টে নাম দেখে নিন। যেমন `apps/monthly-report/index.html` বা `assets/gas/host.js` দেখাবে। শুধু `index.html` বা `monthly-report/index.html` দেখালে ভুল জায়গায় যাচ্ছে।
   - একই নামের ফাইল থাকলে GitHub নিজেই নতুনটা বসিয়ে দেয়।

---

## D. অপশন ১ — Netlify

1. app.netlify.com → **Add new project → Import an existing project → GitHub** → অনুমতি দিন → repo বাছুন।
   - GitHub repo অন্য জিমেইলের অ্যাকাউন্টে থাকলেও চলবে। GitHub অনুমতির পেজে "Configure the Netlify app on GitHub" দিয়ে সেই repo-র access দিন।
2. Build settings: **Build command ফাঁকা**, **Publish directory `.`**। এগুলো `netlify.toml` নিজেই সেট করে দেয়।
3. Deploy। Environment variables **লাগে না** (সার্ভারের কাজ Supabase-এ)।
   - চাইলে বিকল্প হিসেবে Netlify function-ও চালাতে পারেন। Supabase-এর `scs-api` না পেলে সাইট নিজে থেকেই Netlify function ব্যবহার করে। এজন্য Environment variables-এ `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (আর চাইলে A4-এর SMS/SMTP নামগুলো) দিয়ে Trigger deploy করুন।
4. সাইটের ঠিকানা কপি করে **A5**-এ বসান।

**Credit বাঁচানো:** ফ্রি প্ল্যানে প্রতিটা production deploy-এ ১৫ ক্রেডিট খরচ হয় (মাসে ৩০০)।
অনেকগুলো ফাইল একবারে আপলোড/commit করুন, বারবার ছোট ছোট commit করবেন না।

---

## D2. অপশন ২ — GitHub Pages এ ডিপ্লয় (ফ্রি) — A থেকে Z

> আগে **A** (Supabase) আর **B** (`config.js` এ URL ও anon key) শেষ করুন। নিচের ধাপগুলো শুধু ব্রাউজার দিয়েই করা যায়, কিছু ইনস্টল লাগে না।

**ধাপ ১ — GitHub অ্যাকাউন্ট ও repo**
1. github.com এ অ্যাকাউন্ট খুলুন / লগইন করুন।
2. উপরে ডানে **+** → **New repository**।
   - Repository name: যেমন `SCS-Management` (স্পেস ছাড়া)।
   - **Public** বাছুন (ফ্রি অ্যাকাউন্টে GitHub Pages এর জন্য Public লাগে। কোনো ফাইলে গোপন তথ্য নেই — anon key সবার দেখার জন্যই)।
   - "Add a README" টিক **দেবেন না** → **Create repository**।

**ধাপ ২ — সব ফাইল আপলোড (প্রথমবার)**
1. নতুন repo এর পাতায় **"uploading an existing file"** লিংকে ক্লিক করুন।
2. কম্পিউটারে `D:\Web App\SCS Management` ফোল্ডার খুলুন → ভেতরের **সব কিছু** সিলেক্ট করুন (Ctrl+A) → ব্রাউজারের পাতায় টেনে ছাড়ুন।
   - ফোল্ডারটাকে (`SCS Management`) নিজে টানবেন না — তার **ভেতরের** ফাইল-ফোল্ডারগুলো টানবেন, যাতে repo এর মূলে `index.html` থাকে।
3. সব ফাইল লোড হওয়া পর্যন্ত অপেক্ষা করুন → নিচে **Commit changes**।
4. **লুকানো ফাইল দেখে নিন:** নামের শুরুতে বিন্দু থাকা `.github` ফোল্ডার অনেক সময় টেনে ছাড়লে যায় না।
   - repo এর মূল পাতায় `.github` ফোল্ডার না দেখালে: **Add file → Create new file** → নামের ঘরে লিখুন `.github/workflows/github-pages.yml` → কম্পিউটারের `D:\Web App\SCS Management\.github\workflows\github-pages.yml` ফাইলটা Notepad এ খুলে পুরো লেখা কপি-পেস্ট → **Commit changes**।
   - `.nojekyll` না থাকলেও চলে (workflow নিজেই বানায়)।

**ধাপ ৩ — GitHub Pages চালু**
1. repo → **Settings** → বাম পাশে **Pages**।
2. **Build and deployment → Source** = **GitHub Actions** বাছুন (Deploy from a branch নয়)।
3. উপরে **Actions** ট্যাব → বাম পাশে **Deploy to GitHub Pages** → ডানে **Run workflow** → **Run workflow**।
4. ১–২ মিনিট অপেক্ষা করুন। হলুদ ⏳ থেকে সবুজ ✅ হলে কাজ শেষ। লাল ❌ হলে নিচের "সমস্যা হলে" দেখুন।

**ধাপ ৪ — সাইটের ঠিকানা**
- **Settings → Pages** এ উপরে লেখা থাকে: *Your site is live at* `https://<github-নাম>.github.io/<repo-নাম>/`
- এই ঠিকানাটা খুলে দেখুন — লগইন পাতা আসবে। ("Setup pending" এলে `config.js` এ URL/anon key ঠিক নেই — B ধাপ দেখুন।)

**ধাপ ৫ — Supabase কে সাইটের ঠিকানা জানানো (জরুরি)**
- Supabase → **Authentication → URL Configuration**:
  - **Site URL** = `https://<github-নাম>.github.io/<repo-নাম>/`
  - **Redirect URLs** → Add URL → `https://<github-নাম>.github.io/<repo-নাম>/**`
- এটা না করলে পাসওয়ার্ড রিসেটের লিংক আর কিছু লগইন ঠিকমতো ফেরে না।
- তারপর সাইটে Super Admin হিসেবে একবার ঢুকুন (E ধাপ) — সাইট তখন নিজের ঠিকানা আর সার্ভার ফাংশনের ঠিকানা ডাটাবেসে রেখে দেয় (রিমাইন্ডার, পুশ নোটিফিকেশন, অটো ব্যাকআপের জন্য)।

**ধাপ ৬ — পরে আপডেট দেওয়া (প্রতিবার)**
1. repo এর **মূল পাতায়** (github.com/<আপনি>/<repo-নাম>) থাকুন → **Add file → Upload files**।
2. আপডেট লগে যে ফোল্ডার/ফাইলের নাম লেখা থাকে (যেমন `apps`, `assets`, `admin.html`), File Explorer থেকে **ঠিক সেগুলোকেই** টেনে ছাড়ুন। ফোল্ডার খুলে ভেতরের ফাইল আলাদা করে টানবেন না।
3. Commit এর আগে লিস্টে পথ দেখে নিন: `apps/monthly-report/index.html` বা `assets/gas/host.js` এভাবে দেখালে ঠিক আছে। শুধু `index.html` দেখালে ভুল জায়গায় যাচ্ছে — তখন বাতিল করে আবার মূল পাতা থেকে করুন।
4. **Commit changes** → Actions ট্যাবে নিজে থেকে নতুন ডিপ্লয় শুরু হয় → সবুজ ✅ হলে ১–২ মিনিটে সাইটে নতুনটা আসে।
5. ফোনে পুরনোটাই দেখালে: পাতাটা একবার টেনে রিফ্রেশ করুন বা কয়েক মিনিট পরে খুলুন (GitHub প্রায় ১০ মিনিট পুরনো কপি রাখে)।

**সমস্যা হলে**
| কী দেখাচ্ছে | সমাধান |
|---|---|
| Actions এ লাল ❌ "Get Pages site failed" | Settings → Pages → Source = **GitHub Actions** বাছা হয়নি। বেছে আবার Run workflow |
| Actions ট্যাবে "Deploy to GitHub Pages" নেই | `.github/workflows/github-pages.yml` আপলোড হয়নি — ধাপ ২ এর ৪ নম্বর করুন |
| সাইটে 404 / "There isn't a GitHub Pages site here" | প্রথম ডিপ্লয় এখনো শেষ হয়নি, অথবা ফাইলগুলো একটা ফোল্ডারের ভেতরে চলে গেছে (repo এর মূলে `index.html` থাকতে হবে) |
| সাইটে "Setup pending" | `assets/config.js` এ Supabase URL আর anon key বসানো হয়নি / ভুল |
| লগইনের পর আবার লগইন পাতা / রিসেট লিংক কাজ করে না | ধাপ ৫ (Site URL + Redirect URLs) করা হয়নি |
| "Server function not found" | Supabase এ `scs-api` ফাংশন বানানো/ডিপ্লয় হয়নি — A3 দেখুন |
| আপডেট দিলাম কিন্তু বদল দেখাচ্ছে না | Actions এ সবুজ হয়েছে কি না দেখুন; তারপর কয়েক মিনিট পরে রিফ্রেশ করুন |

- শুধু ওয়েবসাইটের ফাইল প্রকাশ পায়। `supabase`, `netlify`, `tools`, `google-drive-backup` ফোল্ডার আর `.md` নোট সাইটে যায় না (workflow বাদ দেয়), কিন্তু repo তে রেখে দিন — পরে কাজে লাগে।

> একই repo থেকে Netlify আর GitHub Pages দুটোতেই একসাথে চালানো যায়। দুটোর ঠিকানাই A5-এ দিন।
> ফোনে "অ্যাপ" হিসেবে ইনস্টল আর পুশ নোটিফিকেশন যে সাইট থেকে চালু করবেন, সেই সাইটের জন্যই কাজ করবে।

---

## E. প্রথম Super Admin

1. সাইট খুলে নিজের ইমেইল দিয়ে **Create account** → (Confirm email চালু থাকলে ইমেইলের লিংকে কনফার্ম) → লগইন → প্রোফাইল ছবি দিন।
2. Supabase → SQL Editor → **New query** → নিচের কোড (শুরুতে `--` ছাড়া) পেস্ট করে নিজের ইমেইল বসিয়ে Run:
   ```sql
   insert into public.profiles (id, email, status, is_super_admin)
   select id, email, 'active', true from auth.users where lower(email) = lower('your-email@example.com')
   on conflict (id) do update set status = 'active', is_super_admin = true;
   ```
3. সাইটে রিফ্রেশ → ⚙️ → **Admin Console** দেখা যাবে।

**একসাথে ২ বা তার বেশি Super Admin:** প্রজেক্টের [`supabase/make-super-admins.sql`](supabase/make-super-admins.sql) ফাইল খুলুন → স্যাম্পল ইমেইল দুটো (`admin1@example.com`, `admin2@example.com`) বদলে নিজেদের ইমেইল লিখুন → পুরো কোড SQL Editor এ Run। প্রত্যেকে আগে একবার সাইটে অ্যাকাউন্ট খুলে থাকতে হবে। বারবার Run করা নিরাপদ।

আগের Supabase প্রজেক্ট রেখে শুধু Netlify বদলালে এই ধাপ লাগবে না, আগের Super Admin থেকে যাবে।

---

## F. Admin Console-এ প্রথম কাজ

1. **Apps & admin PINs** → প্রতিটা অ্যাপের ৪ সংখ্যার পিন বদলান (ডিফল্ট `2026`)।
2. **SMS & Email** → প্রথমে **Server check** চাপুন। "Server: Supabase Edge Function ✅" আর SMS/Email "configured" দেখাবে (A4 করে থাকলে)। তারপর Send test SMS / Send test email। এখানে সেভ করা সেটিং A4-এর চেয়ে আগে ব্যবহার হয়।
   - **SMS/ইমেইল কোড না গেলে পুরো সমাধান:** [SMS-OTP-সমস্যা-সমাধান.md](SMS-OTP-সমস্যা-সমাধান.md) (১ মিনিটের পরীক্ষা, ধাপে ধাপে ডিপ্লয়, অন্য কারণের তালিকা)।
- Server check-এ ❌ "Server function not found" দেখালে A3 করা হয়নি। "Verify JWT" লেখা এলে A3 ধাপ ৪ করুন।
   - টেস্ট SMS-এ "SMS provider: ..." error দেখালে মেসেজটা আপনার SMS কোম্পানির। API key, Sender ID বা ব্যালান্স চেক করুন।
   - SMS কাজ করলে নতুন অ্যাকাউন্ট খোলা, লগইন আর পাসওয়ার্ড রিসেট মোবাইল কোড দিয়েই হবে। ইমেইল লিমিটের সমস্যা আর থাকবে না।
3. **Logo** → দরকার হলে নতুন লোগো আপলোড করুন।
4. **Users & access** → "Waiting for your approval" কার্ডে **Approve & give access** চাপুন। পপআপে প্রতিটা অ্যাপে No access / User / Admin বেছে নিন, দরকার হলে Employee ID দিন, তারপর **Approve & save**। পরে যেকোনো ইউজারের উপর ক্লিক করলে একই পপআপে সব বদলানো যায়।
5. Chemical Order → Admin (পিন দিয়ে) → SMS Setup আর PDF & Letterhead আবার চেক করুন।
6. **Backup** → Google Drive অটো ব্যাকআপ (নিচে H দেখুন)।

---

## H. Google Drive অটো ব্যাকআপ (একবার সেটআপ)

এখানে সব অ্যাপের পুরো লাইফটাইম ডাটা একটা JSON ফাইলে যায়, আর সেটা দিয়েই রিস্টোর করা যায়।
ব্যাকআপ Supabase নিজেই সময়মতো পাঠায় (pg_cron + pg_net), তাই Netlify credit খরচ হয় না।

1. Google Drive-এ একটা ফোল্ডার বানান, যেমন "SCS Backup"। তার লিংক কপি করুন।
2. Admin Console → **Backup** → "One-time setup" খুলে **Copy Apps Script code** চাপুন। কোডে টোকেন আগেই বসানো থাকে।
   - ফাইলটা প্রজেক্টের `google-drive-backup/Code.gs`-এও আছে। সেটা ব্যবহার করলে TOKEN নিজে বসাতে হবে।
3. script.google.com → New project → কোড পেস্ট → ফাংশন **authorize** বেছে Run → অনুমতি দিন।
4. Deploy → **New deployment** → Web app → Execute as **Me** → Who has access **Anyone** → Deploy → **Web app URL** কপি করুন।
5. Admin Console-এ Drive ফোল্ডারের লিংক আর Web app URL বসিয়ে সময় বেছে নিন: প্রতি মিনিট, ঘণ্টা, দিন, ইত্যাদি। কয়টা ফাইল রাখবেন সেটাও দিন। তারপর **Save & schedule**।
6. **Send to Drive now** চাপুন। কয়েক সেকেন্ড পর **Refresh status**-এ ✅ 200 বা 302 দেখালে Drive-এ ফাইল চলে গেছে।
- "pg_net" বা "pg_cron" error এলে: Supabase → **Database → Extensions** → `pg_net` আর `pg_cron` চালু করে `schema.sql` আবার Run করুন।
- **রিস্টোর:** Admin Console → Backup → **Restore from file** → Drive থেকে নামানো JSON দিন। শুধু যেগুলো নেই সেগুলো যোগ হয়, আগের ডাটা বদলায় না।
  একদম নতুন Supabase প্রজেক্টে রিস্টোর করলে আগে ইউজারদের আবার অ্যাকাউন্ট খুলতে হবে। প্রোফাইল তখনই জোড়া লাগে, কারণ লগইন পাসওয়ার্ড ব্যাকআপে থাকে না।
- ছবি আর PDF Supabase Storage-এ থাকে, JSON-এ না।

---

## K. Apps Script ইঞ্জিন — অ্যাপ আপডেট ও নতুন অ্যাপ (v6)

কিছু অ্যাপ এখন "ইঞ্জিনে" চলে: অ্যাপের **আসল Apps Script কোড (Code.gs + Index.html) হুবহু** ব্রাউজারে চলে, শুধু Google Sheet / Drive / Properties এর জায়গায় Supabase।
এতে সব ফিচার আগের মতো থাকে, আর Apps Script-এ অ্যাপ বদলালে নতুন ভার্সন আনা খুব সহজ।

- ডাটা: প্রতিটা অ্যাপের "শিট" Supabase-এর `gas_sheets` টেবিলে, সেটিং `gas_props`-এ, ফাইল Storage-এ (`file.html` দিয়ে খোলে)।
- প্রতিটা পরিবর্তন Activity Log-এ অ্যাকাউন্টের নামে যায়: কোন শিটের কোন রো, আগে কী ছিল, পরে কী।
- দুজন একসাথে সেভ করলে ডাটা হারায় না (লক + ভার্সন চেক)। অন্য কেউ বদলালে সবার স্ক্রিন সাথে সাথে আপডেট হয়।
- **পুরনো ডাটা আনা:** শুধু JSON — পুরনো Apps Script অ্যাপের ব্যাকআপ (JSON) → নতুন অ্যাপের ভেতরে একই জায়গায় Restore। (v12 থেকে Google Sheet/.xlsx ইম্পোর্ট সরানো হয়েছে)
  অ্যাপের নিজের JSON ব্যাকআপ থাকলে অ্যাপের ভেতরের Restore দিয়েও আনা যায়।
- **Apps Script-এ অ্যাপ আপডেট করলে** (এটা আমি করি, আপনাকে শুধু নতুন কোড `Apps Script Source` ফোল্ডারে দিতে হয়):
  `.\tools\build-app.ps1 -Source "D:\Web App\Apps Script Source\<অ্যাপ>" -Key <app-key>`
  এটা `apps\<app-key>\`-এ Code.gs কপি করে আর Index.html এর সাথে অ্যাকাউন্ট/ইঞ্জিন জুড়ে দেয়। Apps Script Source ফোল্ডারে কিছু বদলায় না।
  অ্যাপ-ভিত্তিক সমন্বয় থাকে `apps\<app-key>\adapter.gs` (সার্ভার), `adapter.js` (পেজ), `patches.json` (UI-তে পিন/লগইন সংযোগ)।

| অ্যাপ | কোথায় চলে | পুরনো ডাটা আনা (কোনো ডাটা হারায় না) |
|---|---|---|
| Employee Attendance | ইঞ্জিন (v8, Apps Script-এর সর্বশেষ ভার্সন) | অ্যাপের Admin → Backup → **Restore** (পুরনো অ্যাপের লাইফটাইম JSON) |
| Chemical Order | ইঞ্জিন | অ্যাপের Admin → Backup & Restore → **Restore from JSON** |
| Monthly Report | ইঞ্জিন | অ্যাপের Admin → Backup → **Restore** (JSON) |
| Leave Application | ইঞ্জিন (v8, Apps Script-এর সর্বশেষ ভার্সন) | অ্যাপের Admin → Backup → **Restore** (পুরনো অ্যাপের লাইফটাইম JSON) |
| Daily Expense | ইঞ্জিন (v9) | অ্যাপের Admin → Backup → **Restore** (পুরনো অ্যাপ থেকে Download JSON করা ফাইল)। পুরনো শিটের হাতে লেখা খরচ: Admin → Import old data |
| Requisition, Worker Attendance & Wage, Collection | ইঞ্জিন (v10) | অ্যাপের Admin → Backup → Restore (JSON) |
| Central Store, Projects (+ Bill), Quotation, Workspace | ইঞ্জিন (v14) | অ্যাপের Admin → Backup → Restore (JSON) |

(v12 থেকে Google Sheet/.xlsx ইম্পোর্ট নেই — শুধু অ্যাপের JSON ব্যাকআপ দিয়ে Restore।)

**ডাটা কোথায় থাকে আর কে কী পড়ে (v8):**
- প্রতিটা অ্যাপের ডাটা Supabase-এর `gas_sheets` টেবিলে **একবারই** থাকে। প্রতি সারি = অ্যাপের একটা ট্যাব (`app_key` + `name`, ভেতরে `data`)। সেটিং থাকে `gas_props`-এ, ফাইল Storage-এ।
- একই ডাটা আলাদা টেবিলে কপি করা হয় না। সম্পর্কিত অ্যাপ অনুমতি নিয়ে সরাসরি সেটাই পড়ে (`gas_links` টেবিল):

  | কে | কার ডাটা | অনুমতি | কী জন্য |
  |---|---|---|---|
  | Monthly Report | Chemical Order → `SCS Order` | শুধু পড়া | বিক্রি, কমিশন, ট্রান্সপোর্ট, ডিউ রিপোর্ট |
  | Monthly Report | Attendance | শুধু পড়া | — |
  | Attendance | Monthly Report → `Employee Attendance` | লেখা | মাসিক হাজিরা সামারি (বেতন রিপোর্টের জন্য) |

- **নতুন অর্ডার দিলে** খোলা থাকা Report নিজে থেকেই রিফ্রেশ হয় (রিয়েল-টাইম)। Report-এর Sync বাটন শুধু আবার পড়ে, Google Sheet লাগে না।
- **হাজিরা দিলে** সাথে সাথে Report-এ সামারি যায়। পুরনো ডাটা Restore করার পর **একবার Attendance অ্যাপ খুললেই** সব মাসের সামারি তৈরি হয়।
- `chem_orders`, `att_*`, `leave_*`, `mr_*` টেবিলগুলো পুরনো ভার্সনের। এখন ব্যবহার হয় না, তাই খালি থাকা স্বাভাবিক।
- কোনো অ্যাপ অন্য অ্যাপের ডাটা পড়লে সেই অ্যাপের নাম `apps\<app-key>\linked.txt`-এ থাকে (লাইভ রিফ্রেশের জন্য)।

## I. SCS Leave Application (v8 থেকে ইঞ্জিনে)

1. Admin Console → Users → কর্মীর উপর ক্লিক → **Leave Application: User বা Admin** দিন। কর্মীর **Employee ID** অবশ্যই দিন (যেমন `201903`)।
   - **User**: পিন ছাড়াই ঢোকে, শুধু নিজের নামে আবেদন দিতে পারে।
   - **Admin**: অ্যাডমিন পিন দিয়ে Admin খুলে অ্যাপ্রুভ / এডিট / কর্মী / ছুটির ধরন / অ্যাপ্রুভার / সিগনেচার / ব্যাকআপ।
2. অ্যাডমিন পিন: Admin Console → Apps & admin PINs → Leave Application (ডিফল্ট `2026`)। অ্যাপের ভেতর থেকে পিন বদলানো যায় না।
3. SCS অ্যাকাউন্টের কর্মী নিজে থেকেই "Employee List"-এ যোগ হয় (Employee ID মিলিয়ে)। আগের কোটা, ছুটির ধরন, অ্যাপ্রুভার যেমন আছে থাকে।
4. নোটিফিকেশন: নতুন আবেদন → অ্যাপের Admin রা; অ্যাপ্রুভ/আনঅ্যাপ্রুভ → আবেদনকারী। অনুমোদিত ছুটির দিনে হাজিরার রিমাইন্ডার যায় না।
5. **পুরনো ডাটা আনা:** পুরনো Apps Script অ্যাপে Admin → Backup → *Lifetime* ডাউনলোড → নতুন অ্যাপে Admin → Backup → Restore → *Replace*।
6. অটো ব্যাকআপ (অ্যাপের Admin → Backup): ফাইল যায় Supabase Storage-এ (`file.html` দিয়ে খোলে)। যখন কেউ অ্যাপ খোলে তখন সময় হয়ে থাকলে চলে।
## J. নোটিফিকেশন ও রিমাইন্ডার

- Admin Console → **Notifications & Log**: প্রতিটা নোটিফিকেশন চালু/বন্ধ আর কে পাবে (সব ইউজার / অ্যাপের Admin / শুধু Super Admin / শুধু সংশ্লিষ্ট ব্যক্তি)।
  - নতুন অ্যাকাউন্ট → Super Admin। অ্যাকাউন্ট অনুমোদন → সেই ব্যক্তি।
  - নতুন ছুটির আবেদন → Leave অ্যাপের Admin। অ্যাপ্রুভ/রিজেক্ট → শুধু আবেদনকারী।
  - নতুন অর্ডার → Chemical Order-এর সব ইউজার।
  - **Clock IN রিমাইন্ডার** অফিস শুরুর সময়ে, **Clock OUT রিমাইন্ডার** অফিস শেষের সময়ে। সময় Attendance অ্যাপের Office Settings থেকে আসে।
    যে এখনো ক্লক ইন করেনি শুধু সে পায়, অনুমোদিত ছুটিতে থাকলে পায় না। শুক্রবার আর ছুটির দিনে যায় না। "minutes after office time"-এ -10 দিলে ১০ মিনিট আগে যায়।
- অ্যাপ বন্ধ থাকলেও ফোনে পুশ যেতে হলে:
  - Supabase → Database → Extensions-এ `pg_cron` আর `pg_net` চালু থাকতে হবে।
  - সার্ভার ফাংশন `scs-api` ডিপ্লয় থাকতে হবে (A3), আর Super Admin অন্তত একবার আসল সাইট খুলবেন (ঠিকানা ডাটাবেসে সেভ হয়)।
  - প্রত্যেক ইউজার ⚙️ → Push notifications চালু করবেন।
- **Activity Log**: পিন, পাসওয়ার্ড, টোকেন, API key কখনো লগে দেখায় না, পুরনো লগ থেকেও লুকানো হয়েছে।
  একই পেজে টিক তুলে দিলে কোন ধরনের লগ সাধারণ ইউজার দেখবে না সেটা ঠিক করা যায় (যেমন সেটিংস)। Super Admin ও অ্যাপের Admin সব দেখেন।
- Chemical Order → **History**: আজ / গতকাল / গত ৭ দিন / এই মাস / গত মাস / তারিখ বেছে, আর অর্ডার / প্রোডাক্ট / সেলার / সেটিংস দিয়ে ফিল্টার।
  Admin **Mark & delete** দিয়ে বেছে বেছে মুছতে পারেন।

---

## G. চেকলিস্ট (সব ঠিক আছে কি না)

- [ ] Create account → "Email code" বেছে নিলে ইমেইলে কোড আসে (A4)।
- [ ] Leave Application খোলে, New Application দিলে Admin-এর কাছে নোটিফিকেশন যায়, অ্যাপ্রুভ করলে আবেদনকারী পান।
- [ ] অফিস শুরুর সময় ক্লক ইন না করা ইউজার রিমাইন্ডার পান।

- [ ] সাইট খুললে লগইন পেজ আসে, "Setup pending" নয় → `config.js` ঠিক আছে।
- [ ] পাসওয়ার্ড রিসেটের লিংক আপনার সাইটে নিয়ে যায় → A5 ঠিক আছে।
- [ ] Forgot password → By email → কোড আসে আর কাজ করে → A4 (SMTP) ঠিক আছে।
- [ ] Forgot password → By mobile SMS → কোড আসে → A3 + A4 ঠিক আছে।
- [ ] Create account → মোবাইলে কোড আসে → অ্যাকাউন্ট খুলে যায় (ইমেইল লাগে না)।
- [ ] লগইন পেজে মোবাইল নম্বর + পাসওয়ার্ড, আর "Log in with SMS code" দুটোই কাজ করে।
- [ ] Admin Console → Backup → Send to Drive now → Drive ফোল্ডারে JSON ফাইল আসে।
- [ ] ⚙️ → Push notifications → ON → আবার চাপলে OK = টেস্ট নোটিফিকেশন আসে।
- [ ] অ্যাপের Admin ট্যাবে পিন চায়, আর User রোলে ঢুকতে দেয় না।

## সমস্যা হলে

| দেখাচ্ছে | কারণ / সমাধান |
|---|---|
| "Setup pending" | `config.js`-এ URL বা anon key নেই বা ভুল |
| "email rate limit exceeded" | Supabase-এর ফ্রি ইমেইল লিমিট শেষ। A6 অনুযায়ী Confirm email বন্ধ করুন, আর A4 অনুযায়ী Gmail (SMTP_USER / SMTP_PASS) দিন |
| Build fail: "Secrets scanning" | কোনো ফাইলে service_role key আছে, সেটা মুছুন। অথবা `netlify.toml` আপলোড হয়নি |
| রিসেট/কনফার্ম লিংক localhost-এ যায় | A5 করা হয়নি বা পুরনো ঠিকানা আছে |
| SMS যায় না, Server check-এ "SMS gateway: not configured" | A4-এর SMS Secrets দিন, অথবা Admin Console → SMS & Email-এ সেভ করুন |
| "Unregistered API key" / "Invalid API key" | `assets/config.js`-এর anon key বা URL অন্য প্রজেক্টের / পুরনো। Supabase থেকে আবার কপি করে বসান। (Netlify function বিকল্প ব্যবহার করলে Netlify env vars-ও মিলিয়ে দেখুন) |
| "Email could not be sent: SMTP (login) → 535 ..." | Gmail App Password ভুল, অথবা সাধারণ Gmail পাসওয়ার্ড দেওয়া হয়েছে। 2-Step Verification চালু করে নতুন App Password বানান |
| Leave অ্যাপে "Employee not found" / New Application ফাঁকা | অ্যাকাউন্টটি অনুমোদিত এমপ্লয়ি নয় (Admin Console → Users → "Show in Employee Attendance" টিক, Active), অথবা schema.sql v4 Run হয়নি |
| রিমাইন্ডার / পুশ আসে না | pg_cron ও pg_net চালু করে schema.sql আবার Run করুন। Super Admin একবার আসল সাইট খুলুন। ইউজারের Push চালু আছে কি না দেখুন |
| SMS টেস্টে "SMS provider: ..." | এই মেসেজ SMS কোম্পানির: API key, Sender ID, ব্যালান্স বা IP whitelist চেক করুন |
| Admin Console-এ লাল "database is not up to date" | সর্বশেষ `supabase/schema.sql` পুরোটা Run করুন |
| ইউজার তালিকা থেকে কেউ "উধাও" হয়ে যায় | সার্চ বক্সে কিছু লেখা আছে কি না দেখুন। হলুদ "Search: … showing x / y" বারে **Clear search** চাপুন (v3.1-এ ব্রাউজারের অটোফিল বন্ধ করা হয়েছে) |
| অনুমোদন/অ্যাক্সেস সেভ হয় না | লাল বার্তায় কারণ দেখাবে। সাধারণত schema.sql পুরনো, অথবা আপনি Super Admin নন (E ধাপ) |
| কোনো অ্যাপে অ্যাডমিন পিন চায় না | GitHub-এ সেই অ্যাপের `apps/<app>/app.js` আর `backend.js` পুরনো রয়ে গেছে। নতুনগুলো আপলোড করুন, তারপর ব্রাউজারে Ctrl+F5 |
| "Permission denied" | অ্যাকাউন্টের ওই অ্যাপে অ্যাক্সেস নেই, Admin Console থেকে দিন |
| লগইন করে অনুমোদনের অপেক্ষা দেখায় | Admin Console-এ অনুমোদন দিন, অথবা প্রথমবার হলে E ধাপ করুন |
