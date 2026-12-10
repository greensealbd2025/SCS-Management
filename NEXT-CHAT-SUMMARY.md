# SCS Management — পরের চ্যাটের জন্য সামারি (অবস্থা: v27, ২০২৬-১২-০১)

> নতুন চ্যাটে বলুন: **"`D:\Web App\SCS Management\NEXT-CHAT-SUMMARY.md` আর `DEPLOY.md` আগে পড়ো, তারপর কাজ করো।"** তারপর নতুন রিকোয়ারমেন্ট দিন।

---

## ১. প্রজেক্ট কী

- Swarup Construction (SCS)-এর ১২টা ওয়েব অ্যাপ। আগে Google Apps Script + Google Sheet-এ চলত।
- এখন ডাটাবেস, লগইন আর সার্ভার **Supabase**। হোস্টিং **GitHub Pages** (Netlify-তেও ডিপ্লয় করা যাবে)। সবকিছু **রিয়েল-টাইম**।
- প্রজেক্ট ফোল্ডার: `D:\Web App\SCS Management` (git repo না, ইউজার ওয়েবে ফাইল আপলোড করেন)
- লাইভ সাইট: https://scssouravmridha-glitch.github.io/SCS-Management/ (repo `scssouravmridha-glitch/SCS-Management`, branch `main`)
- Supabase Edge Function: ড্যাশবোর্ডে নাম `scs-api`, কিন্তু URL slug আলাদা। slug থাকে `assets/config.js` → `API_FUNCTION`।
- পুরনো অ্যাপের কোড: `D:\Web App\Apps Script Source` — **শুধু পড়া যাবে**।
- লক্ষ্য: পুরনো অ্যাপ থেকে সব ডাটা পুরোপুরি আসা পর্যন্ত **পুরনো অ্যাপের ডাটার গঠনের সাথে মিল থাকতে হবে**।

| অ্যাপ key | সোর্স ফোল্ডার |
|---|---|
| central-store | SCS Central Store |
| chemical-order | SCS Chemical Order |
| collection | SCS Collection |
| daily-expense | SCS Daily Expense |
| attendance | SCS Employee Attendance |
| leave | SCS Leave Application |
| projects | SCS Projects |
| quotation | SCS Quotation |
| monthly-report | SCS Report |
| requisition | SCS Requsition |
| worker-attendance | SCS Worker Attendance & Wage |
| workspace | SCS Workspeace |
| daily-report | (Apps Script নেই — সরাসরি ওয়েব অ্যাপ SCS Daily Visit, v44/v45) |

(ফোল্ডারের বানান যেমন আছে তেমনই লিখতে হবে।)

---

## ২. কাজের পদ্ধতি (সবসময় মানতে হবে)

### যোগাযোগ
1. **বাংলায়, সহজ ভাষায়** উত্তর। বেশি টেকনিক্যাল বা লম্বা ব্যাখ্যা নয়।
2. সেটআপ বা ডিপ্লয় জানতে চাইলে ধাপে ধাপে বলা।
3. কোনটা হলো, কোনটা পরীক্ষা হয়নি, কী সীমাবদ্ধতা — সত্যি করে বলা। কাজ না করে "ঠিক হয়েছে" বলা যাবে না। আগে এই নিয়ে অভিযোগ হয়েছে (কালেকশন আর মার্জ)।

### কোড বদলানোর নিয়ম
4. **যা বলা হয়েছে শুধু সেটাই বদলানো।** নিজে থেকে বাড়তি পরিবর্তন বা কোনো ফিচার সরানো যাবে না।
5. একটা ঠিক করতে গিয়ে আরেকটা নষ্ট করা যাবে না। শেয়ার্ড কোড (`scs-core.js`, `host.js`, `runtime.js`) বদলালে সব অ্যাপ আর মোবাইল প্রস্থ দেখা।
6. ইউজার Admin Console-এ অ্যাপের যে **নাম ও ক্রম** দিয়েছেন, SQL বা নতুন কোডে তা বদলাবে না।
7. `Apps Script Source` থেকে কিছু ডিলিট বা বদল করা যাবে না।
8. কোনো ফাইলে `service_role` key, SMS API key বা Gmail পাসওয়ার্ড লেখা যাবে না।

### প্রতিটা পরিবর্তনের পরে
9. `DEPLOY.md`-এর আপডেট লগের উপরে নতুন সারি: তারিখ/ভার্সন, **SQL Run লাগবে কি না**, Edge Function আবার Deploy লাগবে কি না, কী আপলোড করতে হবে, কী বদলেছে।
10. ডাটাবেস বদলালে `supabase/schema.sql`-এ `scs_schema_version()` আর `admin.html`-এ `SCHEMA_NEED` একসাথে বাড়ানো (এখন দুটোই **27**)। SQL পুরোটা বারবার Run করা নিরাপদ থাকতে হবে, ডাটা মুছবে না।
11. সবসময় রাখতে হবে: A-Z নতুন সেটআপের নোট (`DEPLOY.md`, `নতুন-Supabase-সেটআপ.md`) আর `supabase/make-super-admins.sql` (একাধিক সুপার অ্যাডমিন, ২টা স্যাম্পল ইমেইল)।
12. SQL কোড সবসময় প্রজেক্ট ফাইলের ভেতরে থাকবে।
13. আপলোডের সময় বলা: repo-র **মূল পেজে** পুরো `apps` / `assets` / `tools` ফোল্ডার টেনে দিতে। আগে ফাইল ভুল জায়গায় উঠে সাইট পুরনো কোডে চলেছিল। "তবু ঠিক হয়নি" বললে আগে repo-র পাথ যাচাই করা।

### টেকনিক্যাল
14. বিল্ড: `.\tools\build-app.ps1 -Source "D:\Web App\Apps Script Source\<ফোল্ডার>" -Key <key>`
15. `apps/<key>/`-এর তৈরি হওয়া ফাইল সরাসরি এডিট নয়। বদল হয় `adapter.gs`, `adapter-pre.js`, `adapter.js`, `patches.json`-এ। তারপর রিবিল্ড।
    - `patches.json`: `"in":"html"` = HTML-এ, `in` না থাকলে bundle-এ; `rx` = regex; `all:true` = সব জায়গায়। প্যাচ ক্রমে চলে, তাই পরের `find` আগের প্যাচের পরের লেখার সাথে মিলতে হবে।
    - ইঞ্জিন: `assets/gas/runtime.js`, `host.js`। অন্য অ্যাপের ডাটা: `SpreadsheetApp.openById('scs-<app>')` + `gas_links`।
    - Collection-এর কোড IIFE-র ভেতরে। লোন/টোটাল ফিচারের মডিউল `tools/collection-loans.js`, যা `function render() {` প্যাচ দিয়ে ঢোকানো হয়। মডিউল বদলালে ওই প্যাচটাও আপডেট করতে হবে।
    - adapter-এ কোনো ফাংশন override করার আগে দেখা সেটা top-level কি না (IIFE-র ভেতরের হলে অ্যাপ চালু হয় না)।
16. পরীক্ষা: লোকাল সার্ভার `localhost:8765`, অ্যাপের URL-এ `?scs_test=1`। সার্ভারের স্ক্রিপ্ট (`serve.ps1`, `mock-supabase.js`) আগের সেশনের temp scratchpad-এ ছিল, না পেলে নতুন করে বানাতে হবে।
    - প্রতিবার **১২টা অ্যাপই খুলে** পাতার লেখায় "App could not start" খোঁজা (console-এ এই এরর আসে না)।
    - পরিচিত সীমা: টেস্টে Monthly Report-এর রিপোর্ট ট্যাব ক্র্যাশ করে (`b.jsxDEV is not a function`, আগে থেকেই)।
17. PowerShell: `node` ইনস্টল নেই। ফাংশনের নাম `R` নয় (Invoke-History alias)। `[IO.File]`-এ relative path নয়।

---

## ৩. স্থায়ী রিকোয়ারমেন্ট (আগের রাউন্ডগুলোতে চাওয়া হয়েছে, ভাঙা যাবে না)

### অ্যাকাউন্ট ও ইউজার
- এক SCS অ্যাকাউন্টে সব অ্যাপ। **অ্যাপের ভেতরে লগইন স্ক্রিন বা ইউজার পিন থাকবে না** (হাইড নয়, পুরোপুরি বাদ)। অ্যাডমিন পিন থাকবে।
- SMS OTP/ইমেইল কোড দিয়ে অ্যাকাউন্ট ও লগইন। SMS/ইমেইল সেটিংস পরে বদলানো যাবে, শুধু অ্যাডমিন দেখবে।
- Employee ID, পদবি ইত্যাদি ইউজার নিজে বদলাতে পারবে না, সুপার অ্যাডমিন দেবে।
- প্রোফাইল "✏️ এডিট" না চাপলে লক থাকবে। অ্যাকাউন্টের ছবি **সব অ্যাপে সব জায়গায় একদম ডানে**। প্রোফাইল ও ⚙ দুই জায়গাতেই লগআউট।
- হাজিরা যার যার নিজের। অনুমোদনকারীর নাম আসবে অ্যাডমিন অ্যাকাউন্ট থেকে।

### UI
- টপ বার: Home, Settings, তারপর বাকি মেনু। প্রতিটা অ্যাপে **একটাই ⚙**, যাতে শুধু সেই অ্যাপের মেনু। মোবাইলে টপ বার এক লাইনে ধরবে, "Admin" লেখা হারাবে না।
- অ্যাডমিনের ভেতরে গেলে শুধু অ্যাডমিন মেনু দেখাবে।
- Google Sheet সিঙ্ক বাটন/মেনু বাদ।
- অ্যাডমিন পিনে নিউমেরিক কিপ্যাড।
- ⚙-তে সবসময় 📲 অ্যাপ ইনস্টল।
- লোগো শুধু Admin Console থেকে, সব জায়গায় নিজে থেকে যাবে। অ্যাপের ভেতরে লোগো সেটআপ থাকবে না।
- হোম পেজ: গোল লোগো + নামের পট্টি স্টাইলের অ্যাপ টাইল। রাতের মহাকাশ ব্যাকগ্রাউন্ড (3D কোম্পানি লোগো, ধীরে ঘোরা গ্রহ, মিটমিটে তারা, হালকা ওজনের)।
- জাতীয় সংগীত/মিউজিক হোম থেকে চলবে, অন্য অ্যাপে গেলে বা রিফ্রেশেও থামবে না। নিচে বামে খুব ছোট ভাঁজ করা যায় এমন বাটন।
- ড্যাশবোর্ডে Today (রিপোর্ট অ্যাপের মতো কালো) + Monthly / Yearly / Lifetime ফিল্টার, ছোট ও কম জায়গায়।
- প্যাড/লেটারহেড A4 আর Letter দুটোতেই কাজ করবে। প্রিন্টে Android-এর ডিফল্ট ডায়ালগ চাওয়া হয়েছিল (`android-print-bridge.md`)।
- ক্যামেরার লাইভ প্রিভিউ আর কন্টাক্ট বাছাই Android, iPhone, কম্পিউটার সবখানে।

### নিরাপত্তা, ডিলিট, লগ, ব্যাকআপ
- যেকোনো ডিলিটের আগে নিশ্চিতকরণ। কিন্তু History/View/Filter বাটনে ডিলিটের প্রশ্ন আসবে না।
- অ্যাক্টিভিটি লগ (⚙-তে): কে কী বদলেছে (আগে-পরে তুলনা), ডিলিট হওয়া জিনিস ফেরানো যাবে, একসাথে হওয়া অনেক কাজ এক ড্রপডাউনে। অ্যাপে আলাদা History মেনু দিয়ে একই জিনিস দুবার নয়।
- **ব্যাকআপ · রিস্টোর · ফুল রিসেট সাধারণ ইউজারের ⚙-তে থাকবে না।** প্রতিটা অ্যাপের আলাদা আর সব অ্যাপের একসাথে (Master) — Admin Console-এ, Super Admin-এর জন্য। অ্যাপের নিজের Admin প্যানেলের (পিনসহ) আগের ব্যাকআপ অপশন সরানো যাবে না।
- পুরনো Apps Script-এর JSON ব্যাকআপ (বড় ফাইলও, যেমন Quotation ~78 MB) রিস্টোর হতে হবে।
- ফুল রিসেটে সব ডাটা যাবে। "সেটিংসও রিসেট" টিক দিলে সেটিংসও।
- Master Backup-এ ব্যাকআপের ইতিহাস ভাঁজ করা থাকবে, অটো/ম্যানুয়াল কয়বার ও কখন।
- Google Drive অটো ব্যাকআপ সময়মতো যেতে হবে, ফাইল যত বড়ই হোক।

### Employee Management (Admin Console)
- ট্যাব: **মার্জ**, চলমান, সাবেক, সবাই। টেবিলে যোগদান ও বিস্তারিত তথ্য, প্রতিটা প্রিন্ট/CSV।
- প্রতিটা অ্যাকাউন্টের স্থায়ী Staff code (ST-0001…)।
- চাকরি ছাড়লে ইতিহাস রেখে অ্যাকাউন্ট বন্ধ। Employee ID নতুন কাউকে দেওয়া যাবে, ডাটা মিশবে না। একই নামের আলাদা মানুষও আলাদা থাকবে।
- **মার্জ:** দুজন টিক দিয়ে কে থাকবে বাছা। অ্যাকাউন্ট ছাড়া আমলের নামের সব পুরনো ডাটা (অর্ডার/সেলস, হাজিরা, ছুটি, খরচ ইত্যাদি) এখনকার অ্যাকাউন্টে আসবে, ভবিষ্যতেরও। ডুপ্লিকেট থাকবে না, শেষে যত জন আসল এমপ্লয়ি তত জনই দেখাবে।

### অ্যাপভিত্তিক
- **Monthly Report** Chemical Order আর Attendance-এর ডাটা পড়ে রিপোর্ট বানায়। Chemical Order-এর প্রোডাক্ট তালিকার সারি অর্ডার হিসেবে গোনা যাবে না।
- **Chemical Order:** সার্চ সব মাসে (লাইফটাইম)। মাস/বছর/লাইফটাইম বাছাই এক জায়গায়। অনেক সাজানোর অপশন। সব প্রোডাক্ট ড্রপডাউনে, মোবাইলে কিবোর্ডে ঢাকবে না। অর্ডারের সময় ট্রান্সপোর্ট কস্টের ঘর নয়, পরে বসানো হয়।
- **টেবিলের সারি:** পুরো সারিতে ক্লিক করলে কোথাও যাবে না।
- **Collection → Projects থেকে:** পুরনো-নতুন সব কালেকশন **বাটন ছাড়াই** আসবে (পূর্ণ পেমেন্ট ডিটেইলসসহ)। Projects-এ এডিট করলে Collection-এও বদলাবে। **পুরো প্রজেক্ট ডিলিট করলেও টাকা Collection-এ থাকবে।**
  - বর্তমান বাস্তবায়ন: প্রজেক্ট রেখে শুধু একটা পেমেন্ট মুছলে Collection থেকেও মোছে। Collection থেকে ডিলিট করা এন্ট্রি আর ফিরে আসে না।
  - **আগের নিয়ম বাতিল:** "এখনই সব পাঠান" বাটন আর "একবার এলে আর বদলাবে না"। DEPLOY.md-এর পুরনো সারিতে এগুলো থাকলে উপেক্ষা করো।
- **Collection → Monthly Report থেকে:** নিজে থেকে আসবে। বদলালে বদলাবে, ডিলিট বা রিটার্ন করলে যাবে।
- বর্তমান পদ্ধতি: **Collection নিজে টাকা টেনে আনে** (অন্য অ্যাপ Collection-এ লেখে না)। অ্যাপ খুললে আসে, খোলা থাকলে রিভিশন চেকের সময় সর্বোচ্চ ৪০ সেকেন্ডে একবার। ইউজার চেয়েছেন "এন্ট্রি দেওয়া মাত্রই"।
- **লোন/বরোড** (ক্যাশ ও ব্যাংকের পরে আলাদা মেনু): কবে, কার থেকে, কত, শোধ, বাকি; ফিল্টার, CSV, প্রিন্ট। **শুধু ধার নেওয়া টাকা Total Amount-এ যোগ হবে, শোধ কখনো বিয়োগ হবে না।** কালেকশনের সাথে মিশবে না।

---

## ৪. সর্বশেষ রিকোয়ারমেন্ট (v27) আর তার অবস্থা

| # | চাওয়া | অবস্থা |
|---|---|---|
| 1 | Monthly Salary-তে **Engineer & Contractor** কলাম; Add Entry থেকে কার কত খরচ ও কী কাজে; বেতনের সাথে পাবে | করা হয়েছে, চোখে পরীক্ষা হয়নি |
| 2 | Monthly Salary Entry History চাপলে "ডিলিট করবেন?" আসে | ঠিক করা হয়েছে (`scs-core.js`) |
| 3 | **সব জায়গার** Entry History-তে কে দিয়েছে (নাম/ছবি) | Collection লোন, Monthly Report, Worker Attendance-এ করা। নতুন এন্ট্রি থেকে দেখাবে। অন্য অ্যাপের ইতিহাস/লগ যাচাই বাকি। লাইভে পরীক্ষা হয়নি |
| 4 | Monthly Report কালেকশন সাথে সাথে Collection-এ; ডিলিট/রিটার্নে যাবে | পুল পদ্ধতিতে করা (উপরে দেখুন) |
| 5 | Projects কালেকশন অটো; এডিট সিঙ্ক; প্রজেক্ট ডিলিটে টাকা থাকবে | করা হয়েছে, লোকালে পরীক্ষিত |
| 6 | বড় ব্যাকআপও Drive-এ যাবে, কখনো ফেল নয় | ধাপে ধাপে ও আবার শুরু করা যায় এমন ব্যাকআপ লেখা হয়েছে। বহু-অংশ gzip রিস্টোর পরীক্ষিত। **আসল Drive-এ পরীক্ষা হয়নি।** ৮ বার আবার চালু করেও না হলে ব্যর্থ দেখাবে |
| 7 | মার্জ কাজ করে না, ডুপ্লিকেট থাকে (যেমন বড়-ছোট হাতের পার্থক্যের একই নাম) | কোড ঠিক করা, "⚡ একই নামের সব এখনই মার্জ" বাটন। **লাইভ ডাটায় পরীক্ষা হয়নি** |
| 8 | লোনে অন্য জায়গার মতো "Add Entry"; ডিলিট Entry History থেকে; তারিখ ফিল্টার; প্রতি সারিতে খুব ছোট আইকন → শুধু সেই এন্ট্রির ইতিহাস; **সব অ্যাপের সব টেবিলে** | Collection লোনে করা। **অন্য অ্যাপের টেবিলগুলোতে ছোট আইকন বাকি** |
| 9 | Collection-এ সার্চ/ফিল্টার/টিক করা সারির মোট, কম্প্যাক্ট | করা, লোকালে পরীক্ষিত |
| 10 | Daily Expense: All Expenses-এ ইউজার ড্রপডাউন; সিগনেচার (স্কিপসহ) → "সাবমিট করবেন?" → সাবমিট; লগইন/কিপ্যাড নয় | করা। শুধু `apps/daily-expense`-এ। লোকালে পরীক্ষিত (২০২৬-১২-০১): Skip → নিশ্চিতকরণ → সাবমিট সফল, কিপ্যাড আসেনি; ড্রপডাউন ফিল্টার কাজ করে। সিগনেচার এঁকে সাবমিট আর লাইভ সাইট পরীক্ষা হয়নি |
| 11 | ফোল্ডারের ভেতরের ফাইল তালিকা: ডক নম্বর, নাম, বড় শিরোনাম (২ লাইন), Total ও Last edited বাদ, স্ট্যাটাস আইকন, উপরের বাটন থাকবে। Quotation যেমন আছে থাকবে, বদল লাগলে পরে বলবেন | **Workspace**-এ করা (দেখতে কেমন, পরীক্ষা হয়নি)। ভয়েস টাইপ করা মেসেজে "ডেইলি এক্সপেন্সেস থেকে ফোল্ডার…" লেখা ছিল; Workspace ধরে করা হয়েছে, ইউজারের সাথে মিলিয়ে নিতে হবে |
| 12 | Quotation ও Workspace: সিলেক্ট করা ANSI (বিজয়) বাংলা → ইউনিকোড; অফিসিয়াল ও স্টাইলিশ বাংলা ফন্ট | করা (`assets/bangla-convert.js`, CDN থেকে `bijoy2unicode@1.0.2`, নেট লাগে)। **রূপান্তর পরীক্ষা হয়নি** |
| 13 | সব অ্যাপে সব ফাংশন ও লজিক যাচাই করে পলিশ | **আংশিক।** শুধু ১২টা অ্যাপ চালু হয় কি না দেখা হয়েছে, সব ফাংশন নয় |

---

## ৪ক. v28 (২০২৬-১২-০১) — শুধু SCS Collection

- চাওয়া: সব এন্ট্রির বাটনের নাম "Add Entry"; সব Entry History-তে ধরন/তারিখ/সার্চ ফিল্টার, সব ধরন একসাথে দেখা, মার্ক করে একসাথে ডিলিট; পপআপ স্ক্রিন জুড়ে।
- করা হয়েছে: একটাই ফুল-স্ক্রিন Entry History (`tools/collection-history.js`)। পুরনো দুই পপআপের জায়গায় এটা। Cash & Bank-এ "Add Entry" + "Entry History"। মাসের শুরুর ব্যালেন্স ও Banks বাটনের নাম বদলানো হয়নি (এন্ট্রি নয়, সেটিং)।
- মডিউল (`collection-loans.js` / `collection-history.js`) বদলালে: `.\tools\collection-sync.ps1` চালিয়ে তারপর collection রিবিল্ড।
- লোকালে পরীক্ষিত (কম্পিউটার; মোবাইল সাইজে শুধু দেখতে)। লাইভে হয়নি। SQL লাগবে না, আপলোড: `apps`।

## ৪খ. v29 (২০২৬-১২-০১) — Collection সিঙ্ক ও Chemical Order PDF

- অভিযোগ (বারবার): প্রজেক্টের কালেকশন Collection-এ আসে না। কোডে দুটো ত্রুটি ঠিক করা: ব্যর্থ পুলও "হয়ে গেছে" ধরা হত; `SCS_PJ_SEEN` হারানো সারি আটকে রাখত। এখন ব্লক হয় শুধু `SCS_PJ_DEL` (ইউজার নিজে ডিলিট করলে)। অ্যাপ খুললে সমস্যা থাকলে ⚠ বার্তা আসে (`scsColPullStatus`)। লোকালে পরীক্ষিত; **লাইভে কাজ করল কি না ইউজারের কাছ থেকে নিশ্চিত হতে হবে।**
- `scssouravmridha-glitch/SCS-Management` repo-তে ২০২৬-১১-২৯-এর পর আপলোড নেই। ইউজার সম্ভবত অন্য repo/অ্যাকাউন্টে ডিপ্লয় করেন — লাইভ ঠিকানা জেনে নিতে হবে (উপরের ১ নম্বর অংশের লিংক পুরনো হতে পারে)।
- Chemical Order: PDF-এর লেখা সরে যাওয়ার ফিক্স (`scsPdfFix` প্যাচ)। **আসল PDF ডাউনলোড করে যাচাই হয়নি।** বিল-চালানে Order by-এর নিচে Mobile (অ্যাডাপ্টারে), টেস্টে HTML-এ দেখা হয়েছে।

## ৪গ. v29.1 ও v30 (২০২৬-১২-০১)

- v29.1: `schema.sql`-এর audit_log masking এখন একবারই ও শুধু ছোট লগে চলে।
- **ডাটাবেস ৪৫৪ MB (audit_log ৩০৫ MB, gas_chunks ১২৪ MB)** — ফ্রি সীমার কাছে। ইউজারকে `vacuum full` ও app_key অনুযায়ী লগের হিসাব চালাতে বলা হয়েছে; ফলাফল এখনো আসেনি। ইউজারের সম্মতি ছাড়া লগ ডিলিট নয়।
- **নতুন স্থায়ী নিয়ম:** ক্যাশ ও ব্যাংকে প্রজেক্ট/কেমিক্যাল কালেকশন যোগ হবে না — শুধু হাতে লেখা ওপেনিং + ট্রান্সফার।
- Total Amount রিপোর্টের কার্ডের ক্রম: ওপেনিং, প্রজেক্ট বিল, কেমিক্যাল, লোন টেকেন, টোটাল কালেকশন, তারপর বাকিগুলো।
- প্রিন্টে সারি ভাঙা: সাধারণ CSS (`scs-core.js`) দেওয়া হয়েছে, কিন্তু ডেস্কটপ Edge-এ সমস্যা তৈরি করা যায়নি। কোন অ্যাপ/ডিভাইস, ইউজারের কাছ থেকে জানা দরকার।
- `runtime.js`: GET/gas_put_chunk/gas_lock নেট ব্যর্থ হলে ৩ বার চেষ্টা।

## ৪ঘ. v31 — লগের আকার

- vacuum full-এর পর DB ৩৬৫ MB। `core` app_key-এ ৯০৭টা লগ = ১৯২ MB; `workspace` ২২ MB।
- `audit_trigger` এখন `bkjob:%` (এবং সিস্টেমের `bk:%`) লগ করে না। SQL: `supabase/fix-log-size.sql`; schema ভার্সন ও `SCHEMA_NEED` এখন **28**।
- `bkjob` লগই আসল কারণ কি না ইউজারের পরের কোয়েরির ফলাফলে নিশ্চিত হবে। পুরনো লগ ডিলিট ইউজারের সিদ্ধান্ত।

## ৪ঙ. v32

- নিশ্চিত: `core` লগের ১৯৪ MB ছিল `bkjob:` (ব্যাকআপের অবস্থা)।
- Total Amount: ইউজারের দাগ দেওয়া ছবি অনুযায়ী "Total Amount (with opening)" কার্ড ও Cash কার্ড বাদ; **Loan Taken কার্ড থাকবে** (ক্রম: ওপেনিং, প্রজেক্ট, কেমিক্যাল, লোন, টোটাল কালেকশন)। টেবিলে Cash কলাম, লোন ফুটার সারি ও "ধারসহ" লেখা বাদ। Grand Total = ওপেনিং + প্রজেক্ট + কেমিক্যাল + লোন। ওপেনিংয়ের আগের কালেকশন দুইবার গোনা হচ্ছে কি না — ইউজারকে মিলিয়ে দেখতে বলা হয়েছে।
- অল্প লগ: ৩০ দিন, সর্বোচ্চ ৩০০০ (`supabase/keep-small-log.sql`)। schema ভার্সন **29**। ইউজার Run করেছেন কি না জানা নেই।
- খোলা প্রশ্ন: ইউজার "বাংলায় লেখো" বলেছেন — রিপোর্টের লেখা English মোডেও বাংলা চান কি না নিশ্চিত হতে হবে।
- গতি: অ্যাপের ভেতরের লগ-শিট (২০,০০০ সারি পর্যন্ত) ও `gas_chunks` ১২৪ MB — কী জায়গা নিচ্ছে তার হিসাব চাওয়া হয়েছে।

## ৪চ. v34 (২০২৬-১২-০৪) — বিস্তারিত DEPLOY.md তে

- করা: Daily Expense (ভাউচার ডিলিটে পিন নেই; Total Report মেনু ও ২–৪ সই; অটো সিগনেচার `SCS_Signs`), Monthly Report (Tea-bill নাম; Sales Summary maintenance → advance; সেটআপ Admin Console এ `?scs_setup=`), Admin Console রিডিজাইন।
- লোকালে পরীক্ষিত: Daily Expense সব; Admin Console দেখতে; সেটআপ ৪টা খোলে। **maintenance-এর টাকার হিসাব ডাটা দিয়ে চালানো হয়নি; লাইভ পরীক্ষা হয়নি।**
- `TODO-পরবর্তী-কাজ.md` (D:\Web App): পুরনো অর্ডার↔অ্যাকাউন্ট ম্যাচ, সেলার সংখ্যা, কমিশন রেট, হাজিরা অনুমতি, পূর্ণ লোন ম্যানেজমেন্ট — এগুলো এই রাউন্ডে ধরা হয়নি।

## ৪ছ. v35 (২০২৬-১২-০৫)

- করা: Admin Console হোম/⚙ দৃশ্যমান; 🔔 বার (ডেস্কটপ) + একটাই নোটিফিকেশন মেনু (পুশ টগল ভেতরে); Approvals ট্যাব (অ্যাকাউন্ট, Daily Expense, Leave — পেছনের অদৃশ্য iframe এ অ্যাপের সার্ভার ফাংশন); App admin ট্যাব (`?scs_embed=admin` / `?scs_setup=`)।
- লাইভ/আসল Supabase এ Approvals পরীক্ষা হয়নি।
- **ইউজার চেয়েছেন, এখনো বাকি:** (১) যেখানে যেখানে ইউজার পিন (২০১৯) চাওয়া হয় সব বাদ — এডিট/ডিলিটে শুধু কনফার্মেশন (প্রম্পট আছে: attendance, central-store, chemical-order, collection, daily-expense, leave, monthly-report, projects, quotation, requisition, worker-attendance, workspace); অ্যাডমিন-স্তরের কাজে কী হবে ঠিক করতে হবে; (২) প্রতিটা অ্যাপের অ্যাডমিন থেকে লোগো ও ব্যাকআপ/রিস্টোর অপশন সরানো (আগে একবার সরানোয় পুরনো ব্যাকআপ আনা বন্ধ হয়েছিল — সাবধান); (৩) অ্যাপ অ্যাডমিনের পিন-ছাড়া সাধারণ সেটিংস ⚙ → "General Settings" এ নেওয়া; (৪) অ্যাডমিন কনসোলে অ্যাপ অ্যাডমিন খুললে অ্যাপের অ্যাডমিন পিন এখনো চায়।

## ৪জ. v36 (২০২৬-১২-০৫) — বিস্তারিত DEPLOY.md তে (SQL লাগে না, ভার্সন ২৯)

- করা: Admin Console টপ বার সাইডবারের রঙে; Approvals = অপেক্ষমাণ / অনুমোদিত মেনু + "আরও দেখুন" + "অ্যাপে যান" (Leave "did not open" ঠিক — কারণ: inline-স্ক্রিপ্ট অ্যাপে `SCS_APP_LOADED` বসে না); App admin এ শুধু অ্যাপের অ্যাডমিন (পিন নিজে বসে, `scs-core.js` এর `?scs_embed=admin` ব্লক) + "অ্যাপে যান"; Attendance অ্যাডমিন থেকে Employees / Google Drive / Backup লুকানো, "কে হাজিরা দেবে" (`profiles.att_enabled`); Chemical Order থেকে Order By / Destination Sync / Backup / Security PIN ট্যাব লুকানো (কোড-ডাটা আছে); এই দুই অ্যাপে Super Admin ভেতরে Admin মেনু দেখে না (⚙ → কনসোল, লিংক `admin.html#report:<key>`); Daily Expense: হাতে সই নেই, দুইবার কনফার্ম, সেভ করা সই + সাবমিট সময় ভাউচারে; সই 📚 Documents থেকে নেওয়া (`SCS.assetData`); Documents এ PDF ও রাখা যায়।
- লোকালে পরীক্ষিত: ১২ অ্যাপ চালু; App admin embed; Approvals এ Leave অনুমোদন; Daily Expense সাবমিট→অনুমোদন→ভাউচার; খসড়ার সারি ডিলিটে পিন নেই। **লাইভ/আসল Supabase এ পরীক্ষা হয়নি।**
- ইউজার বলেছেন বাকি অ্যাপগুলোর অ্যাডমিন নিয়েও "ধাপে ধাপে" বলবেন (শেষ বার্তা মাঝপথে কাটা ছিল)। v35 এর বাকি: ইউজার পিন সব জায়গা থেকে বাদ; বাকি অ্যাপ অ্যাডমিন থেকে লোগো/ব্যাকআপ/সিকিউরিটি ট্যাব; পিন-ছাড়া সাধারণ সেটিংস ⚙ General Settings এ।

## ৪ঝ. v37 (২০২৬-১২-০৫) — বিস্তারিত DEPLOY.md তে (SQL লাগে না, ভার্সন ২৯)

- করা: Admin রোলে অ্যাপ অ্যাডমিনে PIN নেই (প্রতি অ্যাপের `patches.json`; কনসোল embed ব্লক `scs-core.js`, পিন টাইপ করার পুরনো কোড বাদ); Chemical Delete Order তালিকা/সার্চ/মাস/মার্ক/৪ কনফার্ম (`apps/chemical-order/adapter.js`, `window.__scsAdmApi`); delGuard মেনু ট্যাব ধরে না; Daily Expense অ্যাডমিন ২ ট্যাব + Total Report খালি দিন বাদ; Leave অ্যাপ্রুভার = Super Admin (নাম বদল: `scsLeaveAprList/Set`, ScriptProperties `SCS_LEAVE_APR_ALIAS`), বাড়তি ট্যাব ও 🔔 বাটন বাদ; `host.js` লোগো-লুকানো কোড পুরো Settings অংশ লুকাত — ঠিক; Worker / Monthly Report / অন্য অ্যাপের ব্যাকআপ-রিস্টোর-রিসেট ট্যাব লুকানো; Requisition ফোল্ডার ভিউ, Drive আপলোড বন্ধ, Drive/Backup ট্যাব বাদ, প্যাড Seal পাতায়, Super Admin এর জন্য Admin শুধু কনসোলে।
- অনুমান (ইউজারকে জানানো হয়েছে): ভয়েস-টাইপিংয়ের "রিমুভ অপশন" = Report ও Worker অ্যাপের "রবীন্দ্র সংগীত" ট্যাব; "সেলস সেটআপ" = Requisition এর "Official Seal"। ভুল হলে ঠিক করতে হবে।
- ইউজারের বার্তার শেষ অংশ ("একটা ফোল্ডার ভিউ আকার তৈর...") কাটা ছিল।
- লোকালে পরীক্ষিত: ১২ অ্যাপ চালু; কনসোল embed (PIN ছাড়া); Delete Order (নকল ডাটায় ৪ ধাপ); Leave নাম বদল; Requisition ফোল্ডার ভিউ; Monthly সেটআপ পপআপ। **লাইভ/আসল Supabase এ পরীক্ষা হয়নি।**
- বাকি: ইউজার PIN (২০১৯) সব জায়গা থেকে বাদ; পিন-ছাড়া সাধারণ সেটিংস ⚙ General Settings এ।

## ৪ঞ. v38 (২০২৬-১২-০৫) — SQL না, Edge না; আপলোড apps, assets, admin.html
- Daily Expense: অ্যাডমিনে ট্যাব "Signature Setup" (`scsAdminSigns`, সার্ভার `scsSignPanel` / `scsSignSave` / `scsTotalPickSave`); সিগনেচার শিট `SCS_Signs` (key = EmpID বা `uid:<user_id>`)।
- Total Summary (আগের Total Report): ভাউচার-ভিত্তিক; নিচে ডানে দুই Super Admin। সুপার তালিকা = সেটিং `super_list` (Super Admin অ্যাপে Total Summary / Signature Setup খুললে `scsSupersPut`) + কর্মী তালিকার is_super; বাছাই `total_signer_keys`। পুরনো `total_signers` আর ব্যবহার হয় না।
- সিগনেচার ছবি ছোট করা: adapter.js `procSig`। সাবমিট করা সই-ছাড়া ভাউচারে সেভ করা সই দেখানো: adapter.gs `scsFillSign_`।
- admin.html App admin: ফ্রেম মনে রাখা (`aaFrame`, সর্বোচ্চ ৪), hover/সাম্প্রতিক প্রিলোড। scs-core কনসোল embed: ১৫০ms পোল, `hideChrome` প্রতিবার নতুন বিচার, Daily/Quotation/Workspace ডাটা আসার পর অ্যাডমিন খোলে।
- লাইভে যাচাই বাকি (Documents থেকে বাছাই সহ)। বাকি পরিকল্পনা: সব অ্যাপের অ্যাডমিন ধাপে ধাপে Admin Console এ (v35–v37 এ বেশিরভাগ হয়েছে; ব্যবহারকারী কোনটা বাকি বললে সেটা)।
## ৪ট. v39 (২০২৬-১২-০৫) — SQL না, Edge না; আপলোড apps/monthly-report (+ v38 এর ফাইল)
- Loan Setup মুছে যাওয়া: ফর্মের useEffect প্রতিটা সিঙ্কে রিসেট করত; কর্মী বাছাই `SCS-001` ডিফল্ট; লোডের আগে সেভ; পুরনো ট্যাবের পুরো-মাস সেভ। সমাধান: monthly-report patches.json (শেষ ৬টা) + adapter.gs `scsKeepLoans_`।
- লক্ষ্য রাখা: নতুন লোন `isActiveThisMonth:false` হয়ে সেভ হয় (আসল অ্যাপের আচরণ) — স্যালারিতে কাটতে Monthly Salary → Loan থেকে চালু করতে হয়। ব্যবহারকারীকে জিজ্ঞেস করা হয়েছে নিজে থেকে চালু হবে কি না।
## ৪ঠ. v40 (২০২৬-১২-০৫) — SQL না, Edge না; আপলোড apps, assets
- Daily Expense: `window.scsPaint` (adapter.js) + patches — হেডার/মেনু রেখে শুধু `main` আঁকা। সিরিয়াল: adapter.gs `scsNoPlan_` / `scsRenumber_` (bootstrap ও deleteVoucher)।
- scs-core.js: v36 এর Admin বাটন লুকানো এখন MutationObserver (localStorage `scs_hide_appadmin`); হেডার আইকন ও Sync বাটন লুকানো সাথে সাথে।
- রিয়েল-টাইম: host.js `liveWatch` (Realtime + ৭ সেকেন্ড পোল + নিজের ভার্সন `mine`), runtime.js `committed` এ versions; ফাইলের শেষে requisition / worker-attendance / central-store (`__scsCsLive` patch) এর রিফ্রেশ; Daily এর টা adapter.js এ।
- সব অ্যাপের index.html এ `?v=` বদলানো (ক্যাশ)। লাইভে যাচাই বাকি (দুই ডিভাইসে রিয়েল-টাইম)।
- ভাউচার প্রিন্ট ফর্মে "In Word" আগে থেকেই আছে (লোকালে দেখা); ব্যবহারকারী অন্য কোনো ভাউচার বোঝালে জানাবেন।
## ৪ড. v41 (২০২৬-১২-০৫) — SQL না (ভার্সন ২৯), Edge না; আপলোড apps, assets
- ভাউচার: `apps/daily-expense/voucher-form.svg` (উৎস: D:\SCS Documents\SCS ALL DESIGNED DOCUMENT\Voucher Form New copy.svg); patches.json এ VOUCHER_BG ও নিচের অংশ ১১.৫pt উপরে।
- Quotation + Workspace: প্যাড লেজি (adapter.js "লেটারহেড প্যাড": IndexedDB `scs_pad_cache`, `scsPadReady`, `scsPadWarm`; patches.json শেষ ৪টা); adapter.gs `ensureSheet_` Q_Data বুটে পড়ে না।
- runtime.js `lightAudit`: quotation/workspace এ Q_Data র Add/Edit লগে যায় না (Delete যায়), Q_Index Edit/Add এর `__row` থেকে Body ফাঁকা। পুরনো লগের জন্য ঐচ্ছিক `supabase/clean-doc-copies.sql` (ব্যবহারকারী নিজে Run করবেন)।
- Workspace PDF Files: adapter.js + adapter.gs (`scsPdfList/Add/Edit/Remove`, শিট `PDF_Files`); ফাইল Storage `scs-files/workspace/pdf/` (আগের policy তেই চলে)।
- লোকাল পরীক্ষা: ১২টা অ্যাপ চালু; প্যাড, সেভ-ওপেন, লগ, PDF (Storage নকল করে), ভাউচারের ছবি। লাইভে যাচাই বাকি: আসল প্যাডে লোড সময়, আসল Storage এ PDF, প্রিন্টারে ভাউচার।
## ৪ঢ. v42 (২০২৬-১২-০৫) — SQL না (ভার্সন ২৯), Edge না; আপলোড apps (+ v41 বাকি থাকলে assets)
- প্রিন্ট ঠিক (quotation, workspace adapter.js "প্রিন্ট / PDF ঠিক করা"; projects এ patches.json "in":"bill" দিয়ে একই কোড): `scsFitImgs` (html2canvas object-fit বোঝে না), `scsSealBox` (Word), ফন্ট/ছবি লোডে reflow, `scsPrintPages` (ডেস্কটপে পেজ-ছবি + @page মাপ; মোবাইলে আগের PDF)। কোড বদলালে তিন জায়গায় বদলাতে হবে।
- daily-expense: `scsTHead` (টেবিল ভিউর ভাউচার হেডার)। projects: দুই বোতামে "Bill & Measurement" লেখা।
- supabase: ৬টা পুরনো fix SQL মোছা (সব `schema.sql` এ)। থাকল schema.sql, make-super-admins.sql, clean-doc-copies.sql। নিয়ম: আলাদা fix SQL জমিয়ে না রাখা — শুধু বর্তমান / পরের ধাপে লাগবে এমনটা।
- লোকালে যাচাই: সিলের অনুপাত, @page legal/A4, বিল পাতায় প্রিন্ট, বোতামের নাম, হেডার। লাইভ প্রিন্টারে যাচাই বাকি। ব্যবহারকারীর আসল ডকুমেন্টে "মার্জিনের নিচে লেখা" হুবহু পুনরায় ঘটানো যায়নি — থাকলে সেই ডকুমেন্টের ছবি চাই।
## ৪ণ. v43 (২০২৬-১২-০৫) — SQL না (ভার্সন ২৯), Edge না; আপলোড apps, assets (পুরো)
- Daily Expense ডিলিট: adapter.gs `scsNeedDelPin_` — Draft ছাড়া `deleteVoucher` / `deleteItem` (৪র্থ আর্গুমেন্ট adminPin) অ্যাডমিন + পিন ছাড়া হয় না; adapter.js `pinDeleteVoucher`, `reDel`।
- Workspace PDF: Import ভিউতে ট্যাব; adapter.js "PDF ফাইল (v43)"; adapter.gs শিট `PDF_Files`, `PDF_Folders`, `scsPdfList` → {files, folders}, `scsPdfFolderAdd/Rename/Remove`; ফাইল Storage `scs-files/workspace/pdf/`।
- Total Summary সিগনেচার লেখা: সেটিং `total_sign_text`, `scsTotalTextSave`, Signature Setup এ `textForm()`।
- অ্যাডমিন নিয়ম: scs-core.js `SCS.superDirect()` ও "v43" IIFE (পারমিশন না থাকলে Admin বোতাম লুকানো); সব অ্যাপের patches.json এ পিন ছাড়া ঢোকা শুধু superDirect। (Chemical Order টেস্ট মোডে adapter.js জোর করে role=admin।)
- Attendance: গিয়ারের "Attendance activity log" বাদ; "Activity Log" থাকল।
- Admin সেটিংস সাজ: scs-core.js এর শেষ IIFE (`.scs-adm`, `.scs-admhd`); কাজ না করা Security (PIN) কার্ড লুকানো।
- Chemical Order ফ্রি পণ্য: অর্ডার শিটের কলাম ২৩ `Free Type`; adapter.gs "v43: ফ্রি পণ্য"; adapter.js প্রতি সারিতে `.f-free`।
- লোকালে ১২টা অ্যাপ চালু। লাইভে যাচাই বাকি: আসল Storage এ PDF, প্রিন্টারে Total Summary ও ফ্রি পণ্যের বিল/চালান, আসল অ্যাকাউন্টে সুপার / অ্যাপ অ্যাডমিন (বিশেষ করে Attendance, Monthly Report), ফোন।

## ৪ত. v44 (২০২৬-১২-০৫) — **SQL লাগে (ভার্সন ৩০)**, Edge না; আপলোড apps, assets, admin.html, supabase
- নতুন অ্যাপ **SCS Daily Report** (`apps/daily-report`: index.html, app.js, app.css)। এটা Apps Script থেকে বানানো না — build-app.ps1 চলে না; বদলালে index.html এর `?v=` হাতে বাড়াতে হবে।
- ডাটা: টেবিল `visit_entries` (RLS: Draft শুধু লেখক; Submitted সবাই; Submitted মোছা শুধু অ্যাপ Admin), RPC `visit_submit`, `visit_reopen`, `visit_people`; schema.sql এর শেষে v44 অংশ; reset তালিকায় টেবিল যোগ; admin.html `SCHEMA_NEED` ৩০।
- পুরো (সব অ্যাপের) Master Backup এ টেবিলটা যায়; অ্যাপ-আলাদা ব্যাকআপ ইঞ্জিনের শিটের জন্য, এতে এই টেবিল যায় না। Activity Log থেকে ডিলিট করা ভিজিট Undo হয় না।
- অনুমান: "কয়টা বাজেট ভিজিট" কে "কয়টা প্রজেক্ট ভিজিট" ধরা হয়েছে।
- লোকালে নকল ডাটাবেসে যাচাই (সেভ, সাবমিট, ফিল্টার, সাজানো, সামারি, অ্যাডমিন, মোবাইল)। SQL আর RLS আসল Supabase এ চালিয়ে যাচাই বাকি; প্রিন্টার ও ফোনেও।

- v44.1: schema.sql আবার Run করলে 42P13 (scs_app_employees) — ঠিক। নিয়ম: ফাংশনের কলাম / return type বদলালে আগের সব সংজ্ঞার আগেও `drop function if exists` লাগবে, কারণ পুরো ফাইল বারবার Run হয়।

## ৪থ. v45 (২০২৬-১২-০৫) — **SQL লাগে (ভার্সন ৩১)**, Edge না; আপলোড apps/daily-report, admin.html, supabase
- চাওয়া: Daily Report অ্যাপের ইউআই অন্য অ্যাপের মতো "সেম টু সেম" (Daily Expense এর মতো); নাম **SCS Daily Visit**; ড্যাশবোর্ড (Today অংশ, নিচে মাসিক / বার্ষিক ফিল্টার); All Visit Reports এ মাস / বছর / নির্দিষ্ট তারিখ; Summary Report বাদ; অ্যাডমিন অংশ অ্যাপে (শুধু অনুমতি থাকলে) আর Admin Console এ শুধু অ্যাডমিন অংশ।
- করা হয়েছে: `apps/daily-report/ui.css` = Daily Expense এর `<style>` ব্লকের কপি (compiled Tailwind); `app.css` এ শুধু বাড়তি ক্লাস; `app.js` নতুন করে লেখা। ভেতরের কী `daily-report` ও টেবিল `visit_entries` আগেরটাই। index.html এর `?v=` হাতে বদলাতে হয়।
- Admin Console embed (`?scs_embed=admin`) এ পিন চায় না, শুধু অ্যাডমিন পাতা। সাবমিট করা ভিজিট ডিলিটে অ্যাডমিন পিন লাগে (Super Admin বাদে)।
- লোকাল mock দিয়ে পরীক্ষা করা; আসল Supabase এ এখনো চালিয়ে দেখা হয়নি।

## ৪দ. v46 (২০২৬-১২-০৬) — SQL না (ভার্সন ৩১), Edge না; আপলোড apps/leave
- চাওয়া: Leave Admin এ ঢুকতে ধীর / সাইন ইন দেখানো বাদ; Super Admin সরাসরি; অ্যাপ Admin পিন দিলেই অটো যাচাই; অনুমতি না থাকলে Admin বোতাম লুকানো; ছুটি অনুমোদনে সব Super Admin (অটো) — একজনে Partial, সবাইয়ে Full, আনঅ্যাপ্রুভ সম্ভব।
- কারণ: `openApprover` প্রতিবার সার্ভারের `verifyAdminPin` ডাকত। এখন `apps/leave/adapter.js` এ `SCS.superDirect()` / `SCS.checkAdminPin()` (ব্রাউজারেই)। পিনের ঘর = `SCS.adminPin` এর দৈর্ঘ্য। অ্যাপ্রুভ নিয়ম: `applyApprove` শুধু নিজের নামে, `stBadge` এ Partially / Fully; সার্ভার নিয়ম (`adapter.gs`) আগের v31 ই।
- লোকাল mock এ পরীক্ষিত; আসল Supabase এ চালিয়ে দেখা হয়নি।
## ৪ধ. v47 (২০২৬-১২-০৬) — **SQL লাগে (ভার্সন ৩২)**, Edge না; আপলোড apps/leave, apps/monthly-report, assets/gas/host.js, admin.html, supabase
- Leave: `scs_app_employees` শুধু Employee ID থাকা মানুষ দেয় বলে ID ছাড়া Super Admin অ্যাপ্রুভার তালিকায় আসত না → তালিকা ফাঁকা → যে কেউ একজন অ্যাপ্রুভ করলেই Approved। এখন `scs_leave_supers()` (SQL) + `host.js` (শুধু APP=leave) সব Super Admin কে ইঞ্জিনের employees এ `is_super:true` দিয়ে যোগ করে (ID ফাঁকা হলে ছুটির কর্মী তালিকায় ঢোকে না)। `adapter.gs` তালিকা না পেলেও অ্যাপ্রুভ / আনঅ্যাপ্রুভ নিজের নামে বাধ্য। Admin Console Approvals: `apLeave` এ Partially / Fully, `data-apu` আনঅ্যাপ্রুভ।
- Monthly Report: লোন কর্তন চালু/বন্ধ মডাল (`Monthly Loan Deduction Control`) আগে শুধু Monthly Salary → Edit (পিন) → 💰 বাটনে ছিল। এখন Settings এ আইটেম (patches.json শেষ প্যাচ, `setup('loan')`)। নতুন লোন ডিফল্টে বন্ধ (`isActiveThisMonth` false) — চালু করতে এই টগল।
- লোকাল mock এ পরীক্ষিত; আসল Supabase এ নয়।
## ৪ন. v48 — Monthly Report Settings শুধু লোন On/Off
- apps/monthly-report/patches.json শেষ দুই patch: Settings nav = শুধু লোন কর্তন আইটেম (অ্যাডমিন), main = ব্যাখ্যা + Open (PIN → Monthly Loan Deduction Control)। Activity Log একটাই জায়গায়: Admin Console।

## ৪প. v49 — Activity Log একটাই (Admin Console + প্রতি অ্যাপের ⚙), Undo/Redo, অটো ছাঁটাই
- SQL: scs_audit_apply(id, redo) + scs_audit_undo/redo, audit_log.redo_data, retention সবসময় চালু (days/per_app/max), cron প্রতি ৬ ঘণ্টা, schema ৩৩। activity.html এ Redo বোতাম ও ছাঁটাই সেটিং। Monthly Report ⚙: লোন কর্তন (পিন ছাড়া) + Activity Log (iframe, ?app=monthly-report)।

## ৪ফ. v50 — বিল পাতার মেনু বার ভেসে নামা
- কারণ: bill.html এর .nav 	op:38px (embed এ .top লুকানো) → মেনু ভেসে নিচে নামত। ফিক্স: bill-extra.js এ ody.embed .nav{top:0!important}। Quotation/Workspace সোর্সে আগেই ছিল। **সতর্কতা:** PS5.1 এ patches.json @(... | ConvertFrom-Json) করলে alue/Count র‍্যাপার বসে যায় — -InputObject ব্যবহার করুন।

## ৪ব. v51 — Projects বিল: মেজারমেন্ট টেবিল পিকার + সিগনেচার তারিখ
- bill-extra.js: tablePicker র‍্যাপ (meas ডকে SCSB_build.meas থেকে টেবিল), .sigs .sdt .dv ডটেড লাইন বাদ। মেনু বারের গ্যাপ v50 এ ঠিক (ব্যবহারকারীর স্ক্রিনশট আপলোডের আগের ছিল বলে ধারণা — সরাসরি টেস্টে top=0)।

## ৪ভ. v52–v53 (2026-12-07)
- v52 Daily Expense: `adapter.gs` এর `scsFillSign_` — সেট করা সিগনেচার থাকলে পুরনো ভাউচারেও সেটাই দেখায় (ডাটা বদলায় না)।
- v53 Projects বিল পাতা (`bill-extra.js` অংশ ৭, ৮): টুলবার স্ক্রল (সোয়াইপ/ড্র্যাগ/হুইল) + ডানে ⋮ মেনু; (ft-in) কলামে 20 → 20'-0", 20-6 → 20'-6"; ব্যবহারকারীর সিদ্ধান্ত: দশমিকের পরের অংশ = ইঞ্চি (68.9 → 68'-9"); ১২ বা বেশি হলে (68.75) যেমন আছে তেমন।
- v53 সিরিয়াল: বিল ও মেজারমেন্ট আলাদা (`patches.json` এ `"in":"code"` প্যাচ; `build-app.ps1` এখন Code.gs ও প্যাচ করে)। মেজারমেন্ট ১ থেকে ফাঁকা নম্বর ধরে; বিল `startSeq` থেকে।
## ৪ম. v54–v55 (2026-12-07)
- v54: সিগনেচার ফুটারের শেষ কলাম ডান প্রান্তে (`.sg:last-child`)।
- v55: `assets/scs-doclist.js` (তিন অ্যাপে লোড: quotation/workspace এর `adapter.js`, projects এর `bill-extra.js`) — অ্যাপের লিস্ট টেবিলকে কম্প্যাক্ট করে, সর্ট, টাইটেল (`doc.title` → meta.subject)। বদলালে `?v=` বাড়াতে হবে (এখন 56)। v56: রিনেম বাটন + অটো-সেভ; `html,body{height:auto}` (আগে height:100% এর জন্য টপ বার স্ক্রলে সরে যেত); মেনুর top = টপ বারের উচ্চতা। v57: টুলবার ⋮ ও সোয়াইপ কোডও `scs-doclist.js` এ (তিন অ্যাপে), `?v=57`। লিস্ট থেকে Total/Status/Last edited কলাম সরানো হয়েছে।
- v58: লিস্টের সব অ্যাকশন রো-র শেষের ⋮ মেনুতে + রো ক্লিক করলে উপরে বার (#scsSel); অ্যাপের আসল `.acts` বাটন লুকানো থাকে, মেনু সেগুলোই চাপে। রো-র আলাদা রিনেম বাটন বাদ। `?v=58`।

- v59: রো-র ⋮ বাদ (ব্যবহারকারী চায়নি)। `#scsSel` এখন আইকন-অনলি বার, `gapBeside()` শিরোনাম (`.wscrumb`/`.h1`) লাইনের সবচেয়ে বড় ফাঁকে বসায়, নইলে nav এর নিচে। `?v=59`।

- v60 (লোকাল টেস্ট পাস): (১) লাইভ তালিকা `scs-doclist.js` এ (`BroadcastChannel scs-live-<app>`, `host.js` এর `H.nudge` ও খবর দেয়)। আসল কারণ: বিল অ্যাপের লুকানো তালিকা-ফ্রেম redraw করত না। (২) রিফ্রেশে আগের জায়গা: `scs-core.js` এর শেষ ব্লক। IIFE-তে মোড়া অ্যাপে (central-store, chemical-order, collection, daily-report) আর attendance, monthly-report এ মেনু-বাটনের চাপ মনে রাখা হয় (`byClick`), তাই সেগুলোতে শুধু ট্যাব/পাতা ফেরে, ভেতরের ফিল্টার বা অর্ধেক লেখা ফর্ম নয়। অ্যাডমিন পাতা ইচ্ছে করে ফেরে না। Projects এর জন্য `patches.json` এ `window.SCS_PJ` সেতু। (৩) `sw.js` ক্যাশ নাম `scs-static-v60`। পরীক্ষা বাকি: আসল Supabase এ দুই ডিভাইসে রিয়েল-টাইম; Workspace এ টাইটেল বদল (কোড Quotation এর সাথে একই)।

- v61: নতুন অ্যাপ SCS Product Purchase (key `product-purchase`; Apps Script নেই, `apps/product-purchase/app.js` সরাসরি এডিট; `ui.css` = Projects এর স্টাইল)। টেবিল `purchase_companies`, `purchase_entries`; schema ভার্সন **34** (`admin.html` এর `SCHEMA_NEED` ও 34)। ব্যালেন্স = Amount − Return − Payment তারিখের ক্রমে; ধনাত্মক = Due, ঋণাত্মক = Advance। ডিলিট শুধু অ্যাপ Admin। রিফ্রেশে আগের জায়গা `window.SCSPP`; `bootApp(..., {navWatch:false})`। সম্ভাব্য পুরনো সমস্যা (যাচাই হয়নি): `navWatch` অন্য অ্যাপেও টুলবার-বাটনকে ট্যাব ভেবে রিফ্রেশে চাপতে পারে। `sw.js` ক্যাশ `scs-static-v61`।

- v62 (SQL না, লোকাল টেস্ট পাস): Product Purchase এ All Entries পাতা, মার্ক করে ডিলিট, কোম্পানি ডিলিট (এন্ট্রিসহ), প্রোডাক্ট সাজেশন, Day/Month/Year/Lifetime, পূর্ণ-লেখা সার্চ, ড্যাশবোর্ডে Today ও গ্রাফ। Edit Mode টগল আর নেই। অ্যাকশন কলাম ডানে sticky (`.pp-stick`)। asset `?v=202612071900`।

- v63: (১) `.elbar` বোতাম এডিট চলা অবস্থায় ক্লিক হারাত (blur → redraw)। ফিক্স `assets/scs-doclist.js` এর শেষে (`__scsElBar`), তিন ডকুমেন্ট অ্যাপের জন্য। (২) মেজারমেন্টের সাইজ-নোট `apps/projects/bill-extra.js` এ `dropSizeNote` (newDocument + loadDoc); projects রিবিল্ড করা হয়েছে।
- v64: (১) তারিখ: `assets/scs-datepick.js` সব অ্যাপে (scs-core.js থেকে লোড) — date/month ঘর = দিন·মাসনাম·বছর; স্ক্রিনের লেখা তারিখ "7 December 2026" (DOM লেভেলে; ডকুমেন্টের `.el/.page`, contenteditable, `[data-nodate]` বাদ)। CSV/ফাইল এক্সপোর্ট ও SMS এর তারিখ আগের মতো (Product Purchase ছাড়া)। (২) Product Purchase: Add Entry chooser (buy/pay/ret), Entry History মডাল (Activity Log সহ), `mergedLedger` (একই তারিখ এক রো), `wordsBox` (কথায় টাকা), ⋮ মেনু, "Purchase Summary" (মার্ক করে ডিলিট আছে, Action কলাম নেই)। (৩) Projects: ⋮ মেনু `patches.json` এর শেষে (`pjDots/pjMenu/pjCoMenu`), Manage Projects বাদ। (৪) `scs-doclist.js` `importantOf` — টাইটেলহীন ডকুমেন্টে ভেতরের বিষয় (getQuotation, localStorage `scs_doclist_auto`)। ব্যবহারকারীর "প্ল্যান ম্যানেজমেন্ট" = বিল-মেজারমেন্ট ধরে নেওয়া হয়েছে। অ্যাসেট `?v=202612072200`।

- v65 (**SQL Run লাগবে**, স্কিমা ৩৫; SQL আসল সার্ভারে চালিয়ে পরীক্ষা হয়নি, UI নকল ডাটায় পরীক্ষিত): `scs_audit_apply` এখন দুই ভাগ — `scs_audit_apply_table` (টেবিলের অ্যাপ, শুধু app admin / super) ও `scs_audit_apply_sheet` (রো মিলানো `scs_row_match`); নতুন অডিট-টেবিল যোগ করলে SQL এর তালিকা আর `activity.html` এর `TABLES` দুটোতেই যোগ করুন। `runtime.js` diff অপরিবর্তিত রো আগে বাদ দেয়, Delete লগ ছাঁটা হয় না। `scs_audit_tick` (৬ ঘণ্টা)। Admin Console: `AA_NOADMIN` (product-purchase) + প্রতি অ্যাপে log ট্যাব; অ্যাডমিন না খুললে পুরো অ্যাপ দেখায় না। datepick: সরু grid এ ঘর পুরো সারি নেয়। ভার্সন `?v=202612072330`। Quotation / Workspace / Attendance এর কনসোল ভিউ লোকালে যাচাই করা যায়নি (সার্ভার লাগে)।

## ৪য. v66 (2026-12-07) — SQL না, Edge না; আপলোড apps, assets
- Collection অ্যাডমিনে শুধু Print & Signature (Company & Logo, Import Old Data, Security & Privacy বাদ — Edit Mode Lock ও PIN Recovery-ও সাথে গেছে)।
- অ্যাপের ভেতরের পিন বদলানোর অপশন বাদ (chemical-order, leave, quotation, workspace, projects)। Central Store এর ইউজার ম্যানেজমেন্টে ইউজার-প্রতি PIN ঘর আছে।
- দ্বিতীয় Activity Log বাদ; ⚙ মেনুর কেন্দ্রীয় লগই থাকে। Projects / Product Purchase এর Entry History লগ ট্যাব রাখা হয়েছে।
- Daily Expense `scsSignFor_`: সুপার অ্যাডমিনের সই অ্যাকাউন্ট/ID/একই নামের যে কোনো চাবি থেকে খোঁজে। অন্য কর্মীর নামে বানানো ভাউচারে সেই কর্মীর নাম ও সই-ই থাকে।

## ৪র. v77 (2026-12-09) — SQL না, Edge না; আপলোড assets, apps, index.html
- লগইন ঘর (`liEmail`, `slPhone`): `assets/scs-core.js` এর কন্টাক্ট হেল্পার (`isPhone`) এখন নিজের placeholder/label এ email/@ থাকলে ঘরটাকে ফোন-ঘর ধরে না; `index.html` এ `inputmode="email"`, `data-scs-nocontact`, `autocapitalize="none"`। `normId()` বাংলা সংখ্যা ও অদৃশ্য অক্ষর ঠিক করে।

## ৪ল. v78 (2026-12-09) — **SQL লাগে (ভার্সন ৪৩)**, Edge `scs-api` আবার Deploy; আপলোড assets, admin.html, apps, supabase
- ব্যাকআপ: নতুন SQL `scs_backup_app_tables / _info / _table_page / scs_backup_restore_app / scs_backup_expect`, `scs_backup_sig` এ অ্যাপের টেবিল যোগ। `assets/scs-backup.js` (`appTablesEmit`, `verifyBuild`, `verifyRestore`), Edge `bkStart/bkUnit/bkStep/bkVerify/bkFinish` বদলেছে। অটো-অল ফাইল অ্যাপের নিজের সাব-ফোল্ডারে। আসল Supabase/Drive এ পরীক্ষা হয়নি — শুধু ব্রাউজারে নকল ডাটাবেস দিয়ে ব্যাকআপ→রিস্টোর ঘুরিয়ে দেখা (বড় শিট, ৭ MB ফাইল, টেবিল)।

## ৪ম. v79 (2026-12-09) — SQL/Edge লাগে না; আপলোড assets + html
- `SCS.signOut` (scs-core.js): push.forget ও signOut সময়সীমা দিয়ে (১.৫s/২.৫s), `signOut({scope:"local"})`, তারপর `scs-management-auth`/`sb-*` চাবি নিজে মুছে redirect। `scs-backup.js`: `isTimeout`, `retry(fn,n,cap)`, `putStrs` (অংশ ১.২ MB, timeout হলে অর্ধেক, `partCur` মনে রাখে)। ব্রাউজারে নকল ডাটাবেস দিয়ে পরীক্ষা (আটকে থাকা signOut; timeout দিলে অর্ধেক করে ১২০০ রো ঠিক ক্রমে ফেরত)। আসল Supabase এ ৫৪ MB ফাইল পরীক্ষা হয়নি।

## ৪য়. v80 (2026-12-09) — SQL/Edge লাগে না; আপলোড apps + assets + html
- `apps/quotation|workspace/adapter.gs`: `pinRole_` এ ফাঁকা বা `scs-account` → user। `apps/projects/adapter.gs`: `tokenRole_` এ `scs-account` ও ফাঁকা → user (বিলের ভেতরের pinRole_ বাইরে থেকে বদলানো যায় না, তাই tokenRole_ দিয়ে)। নকল ডাটাবেসে Final ডকুমেন্ট/বিল ফাঁকা ও scs-account পিনে ডিলিট পরীক্ষা পাস।

## ৪ঃ. v81 (2026-12-09) — SQL/Edge লাগে না
- `apps/daily-report/app.js` (formDay/editDay, paintSug/suggestFor, pickct, dayGroups in Add tab), `assets/scs-datepick.js` (`data-cal` ক্যালেন্ডার `openCal`), `assets/scs-trash.js` (`friendly`). Quotation/Workspace/Bill এ ডিলিট আগেই Trash এ যায় (gas_commit); শুধু প্রদর্শন সহজ করা হয়েছে। নকল ডাটাবেসে পরীক্ষা: খসড়ায় তারিখ বদল (লেখা থাকে), ফোন মিলিয়ে অটোফিল, ক্যালেন্ডারে মাস/বছর বাছা। আসল Trash পাতা ও ফোনের কন্টাক্ট বাছাই পরীক্ষা হয়নি।

## ৪ঃঃ. v82 (2026-12-09) — SQL ভার্সন 44 লাগে
- `visit_entries.project_type` (text, default ''); `apps/daily-report/app.js`: PTYPES, ফর্মের select, ট্যাব `cl` (clientList/clTable/paintClients/printClients/clientsCsv), `app.css` এ `.cl-t`। ধরন ছাড়া পুরনো রিপোর্ট Other এ। গ্রুপ = প্রজেক্ট নামের normalize। নকল ডাটাবেসে পরীক্ষা হয়েছে; আসল Supabase এ SQL Run এর পর পরীক্ষা বাকি।

## ৪ঃঃঃ. v83–v84 (2026-12-09/10) — SQL লাগে না
- v83: Client List রঙ .dv-t (গোলাপি), নম্বর 	elLinks() → tel: লিংক।
- v84: product-purchase prodRow/addRows/pasteRows/rowIdx, নতুন buy ফর্মে বহু সারি → insert(list); daily-report pasteHtml/parseProject/parseContact/applyPaste (data-pz)। নকল ডাটাবেসে পরীক্ষা হয়েছে।

## ৪ঃঃঃঃ. v85 (2026-12-10) — SQL লাগে না
- daily-report: ফর্ম FIELDS = pblock/cblock (blockField); সেভে project_name = ঘর ১ পুরো লেখা, contact_name = ঘর ২ পুরো লেখা, contact_mobile = ভেতরের নম্বর (শুধু খোঁজা), address/designation ফাঁকা। দেখানো: projBlock/conBlock/blockHtml (PH_RE দিয়ে tel লিংক), গ্রুপিং projName (প্রথম লাইন)। Client List এ clvisit → visitFromClient। নকল ডাটাবেসে পরীক্ষা হয়েছে।

## ৪ঃঃঃঃঃ. v86 (2026-12-10) — SQL লাগে না
- product-purchase: mergedLedger এ একই তারিখে >১ সারি ও ঠিক ১টা পেমেন্ট সারি হলে row.mergePay — পেমেন্ট শেষ সারিতে ব্যালেন্সে কাটে; ledgerTable এ PAYMENT/PAYMENT DATE/PAYMENT DETAILS rowspan। entryForm এ `#pp-due` (preview() ভরে: owe, "পুরোটা দিন" data-a="payfull"), নতুন pay ফর্মে payment = এখনকার বাকি, onfocus select। companyView বার: CARD স্টাইল, Add Entry আগে। app.js?v=202612101330, app.css?v=202612101300। নকল ডাটাবেসে পরীক্ষা হয়েছে।
- v87 (v88 এ বাদ): DUE/ADVANCED rowspan — ইউজার চায়নি।
- v88: DUE প্রতি সারিতে। mergedLedger: mergePay গ্রুপে gpay[d] = দিনের মোট পেমেন্ট; প্রতি সারিতে gross (আগের জের + ক্রয় − ফেরত), bal = gross − min(P, max(gross,0)), শেষ সারিতে gross − P (অগ্রিম হলে)। নেভ মেনু "Product Purchase"। app.js?v=202612101600।
- v89: prodRow এ `payment_i` (data-payrow; ফাঁকা অবস্থায় click → amount বসে, select)। নতুন multi-buy ফর্মে payMulti (শুধু payment_date + payment_details, `#pp-due` এ data-a="payall")। preview() multi শাখা আলাদা ও return করে। submit: প্রতি সারির payment নিজের এন্ট্রিতে। mergedLedger: day-merge শুধু যখন একমাত্র পেমেন্ট নিজের প্রোডাক্টের দামের চেয়ে বেশি (dayPay, pc['~'+d])। ledger এ বাকি সারিতে data-a="payrow" → entryForm(e, null, {pay}) (তৃতীয় প্যারামিটার opt)। app.js/css ?v=202612101700। নকল ডাটাবেসে পরীক্ষা হয়েছে।
- v90: payMethods(cid)/payDetUI(cid) → `#pp-paydet` datalist + চিপ (data-a="paydet"), দুই payment_details ঘরে। histModal টেবিল ১৫ কলাম (recLine/recMoney আর হিস্ট্রি সারিতে ব্যবহার হয় না, লগে হয়)। app.js?v=202612101800।
- v91: scs-core.js শেষে `__scsTsc` মডিউল — table যার thead আছে আর ৩ ধাপের মধ্যে overflow-x auto/scroll বক্স, সেই বক্সে `.scs-tsc` (max-height 100vh−64px, overflow auto), thead সেল sticky (একাধিক সারিতে top হিসাব), স্বচ্ছ হলে ব্যাকগ্রাউন্ড বসায়; `#print-area`/`.scs-notsc` বাদ; প্রিন্টে বন্ধ। সব html এ scs-core.js?v=202612101900। product-purchase: eyeBtn(recs)/viewEntries(ids) (data-a="viewen"), modal(...,'full') + `.pp-full .scs-tsc`, S.hh.sort ('new'/'old', data-f="hhsort")। app.js/css ?v=202612101900।
- v99 (দ্রুততা, scs-core.js): tsc মডিউল `fix()` টেবিলে `_scsK/_scsKey` ক্যাশ, `touchesTable()` দিয়ে শুধু টেবিল-সম্পর্কিত mutation-এ scan, sig-এ `_scsGen`; mountInHeader MO শুধু হেডার-সম্পর্কিত বদলে `findHeader()` (অন্যথায় 300 ms পরে একবার), 250 ms interval হেডার ঠিক হলে থামে; admin-hide `apply()` অ্যাডমিন হলে বাদ। মাপার জন্য টেস্ট mock-এ `?prof=1` প্রোফাইলার (`__profTop()`) আছে। Courier condition: ইউজার বলেছেন এখন লাগবে না।
- v98: requisition patches.json-এ ২টা প্যাচ — `SUMV` (localStorage scsreq_sv), `sumViewBtns/setSumView/openSumFolder/sumTile/buildSumFolderHtml`; ফোল্ডার = groupName (না থাকলে Private Project / General Group) → projectName। অপেক্ষায়: Chemical Order-এ কুরিয়ার কন্ডিশন বাটন — ইউজার "হ্যাঁ করো" বললে করা হবে (এখন আছে Transport Fee ঘর আর অভ্যন্তরীণ SCS Transport Cost)।
- v97: workspace / quotation / submit-workorder patches.json-এ ১৫টা প্যাচ (v97 + v97b): `wsfCard(g, base, act, big, name)` (tiles `.wsgrid.tl`, cards `.wsgrid.cd`), `wsfSubs()` (সাব-ফোল্ডার ভিউ `data-wsf="sv"` → COV.view), `wsfPaint()/wsfToggle()`, body `.wsf-mode`, contextmenu / long-press / Esc; টিক `.wsn`-এর ভিতরে আইকনের জায়গায়। "Bill Measurement" নামে আলাদা অ্যাপ প্রজেক্টে নেই।
- v96: scs-datepick.js `data-typed` = টাইপ করা যায় এমন এক ঘর (fmtTyped "24 Apr 2026", parseTyped, 📅 openCal, ↑↓) — product-purchase-এর dateIn/pdate_i এতে; ⚙ manage বাটনে `data-scsdel` প্যাচ (submit-workorder/workspace/quotation); collection মেনু "Opening Balance Cash & Bank" (৩ প্যাচ: nav, SIG_PAGES, পেজ হেডিং)। scs-core / datepick / product-purchase স্ট্যাম্প 202612110200।
- v95: product-purchase — `pdate_i` সারির তারিখ (S.pdTop দিয়ে উপরের তারিখের সাথে মেলানো), modal('xl'), `dbox()`/`dateIn()` (data-nodp নেটিভ তারিখ + showPicker, `data-a="pdset"` আজ/গতকাল)। স্ট্যাম্প 202612110100। নকল ডাটায় পাস।
- v94: submit-workorder / quotation / workspace — patches.json এর শেষ প্যাচ `wsAfter()` বদলে `wsfDecorate()` + ফোল্ডার মেনু কোড (WSF, wsfMenu, wsfMove/wsfMoveOne, wsfDelete, #wsfBar, #wsfMenu; ক্লিক document capture এ, `data-scsdel` দিয়ে scs-core এর সাধারণ "Delete this?" এড়ানো)। সরানো = registry তে নতুন পাথ + moveQuotations পাথ-অনুযায়ী + পুরনো entry ডিলিট; একই মেইন ফোল্ডারে সাব-ফোল্ডার সরানো = renameProject। নকল ডাটায় পরীক্ষা পাস (মেনু, সরানো, ডকুমেন্ট সরিয়ে ডিলিট); "ডকুমেন্টসহ সব ডিলিট" অ্যাডমিন পিন পর্যন্ত দেখা, আসল ডিলিট পরীক্ষা হয়নি।
- v93: scs-core টেবিল-হেডার বদল — পেজের টেবিলে `.scs-tsc` আর বসে না; `#scsFloatHead` (position fixed, হেডারের কপি, প্রতিটা th এর মাপ/স্টাইল কপি, পাশে-স্ক্রলে translateX, উপরের আটকে থাকা মেনুর নিচে topOff) — rAF দিয়ে, তাই লুকানো ব্রাউজার পেনে টেস্ট করলে পেন দেখাতে হয়। মোডাল (fixed পূর্বপুরুষ) বা নিজের max-height স্ক্রল বক্সে আগের মতো sticky। product-purchase: `vat` কলাম (SQL v45, SCHEMA_NEED 45), COLS এ 'VAT / TAX' ও 'DATE TOTAL' (rowspan), `vat_pct` ইনপুট (সেভ হয় না), vat 0 হলে payload থেকে বাদ। daily-report: `printPanel()` (#dvPrintPanel, PP অবস্থা, ppRows/ppPrint), reportTable এ সিরিয়াল = দিনের ভিতরে ক্রম (i+1); কার্ডে এখনো আসল v.serial। স্ট্যাম্প 202612102300।
- v92: scs-core এ `.scs-full`, `.scs-eye`, `.scs-view/.scs-vg`, `.scs-pn-full .scs-lt-wrap`, `window.SCS_EYE_SVG`, `window.SCS_ENTRY_VIEW(fromEl, titleHtml, [[label, html]], attrs|fn)` — এডিট চাপলে attrs দিয়ে অ্যাপের নিজের বাটন বানিয়ে from এর পাশে click (অ্যাপের ডেলিগেশন চলে), fn হলে সেটা চলে। patches.json এ নতুন প্যাচ (শেষে যোগ): projects ১০টা (pjEye/pjView, data-a="pjview", modal 'full', S.hsort), worker-attendance ৬টা (waEye/waView inline onclick, hf().so), monthly-report ৫টা (ScsEntryHistory এ so/ty useState, full:true, চোখ → setAsk({kind:'edit'}))। collection এ আগেই 👁 (data-a="view") + ehShell পুরো স্ক্রিন + sort ছিল। সব html এ scs-core.js?v=202612102100 (বিল্ডের পরে হাতে বসানো)। নকল ডাটায় পরীক্ষা: projects ও worker-attendance পুরো; monthly-report এ ডাটা ছিল না — শুধু বড় প্যানেল ও সাজানোর অপশন দেখা হয়েছে।

## ৫. এখনকার অবস্থা

- ১২টা অ্যাপ রিবিল্ড করা। লোকাল টেস্টে সবগুলো চালু হয়।
- v27 ডিপ্লয় করতে ইউজারকে করতে হবে (করা হয়েছে কি না এখনো জানানো হয়নি):
  1. Supabase-এ `supabase/schema.sql` পুরোটা Run (ভার্সন 27)
  2. Edge Function `scs-api` নতুন `supabase/functions/scs-api/index.ts` দিয়ে আবার Deploy
  3. repo-র মূল পেজে `apps`, `assets`, `admin.html` আপলোড
  - Google Apps Script-এর Drive রিসিভার বদলাতে হবে না।

### বাকি / পরের কাজ
- লাইভে যাচাই: বড় Drive ব্যাকআপ, মার্জ, Collection-এ টাকা আসা, Salary-র নতুন কলাম, "কে দিয়েছেন", Daily Expense সাবমিট, Workspace টেবিল, বিজয় রূপান্তর।
- সব অ্যাপের সব টেবিলে ছোট History আইকন আর "কে দিয়েছেন"।
- সব অ্যাপের ফাংশন ধরে ধরে যাচাই ও পলিশ।

---

## ৬. দরকারি ফাইল

| ফাইল | কাজ |
|---|---|
| `DEPLOY.md` | A-Z সেটআপ + প্রতি ভার্সনের আপডেট লগ |
| `নতুন-Supabase-সেটআপ.md` | নতুন Supabase প্রজেক্ট সেটআপ |
| `SMS-OTP-সমস্যা-সমাধান.md` | SMS OTP সমস্যা |
| `supabase/schema.sql` | পুরো ডাটাবেস |
| `supabase/make-super-admins.sql` | একাধিক সুপার অ্যাডমিন |
| `supabase/functions/scs-api/index.ts` | সার্ভার (লগইন, SMS, ইমেইল, পুশ, ব্যাকআপ) |
| `admin.html` | Admin Console |
| `assets/scs-core.js` | সব অ্যাপের শেয়ার্ড অংশ (টপ বার, ⚙, ডিলিট গার্ড) |
| `assets/scs-backup.js`, `assets/drive-backup-code.js` | ব্যাকআপ/রিস্টোর, Drive রিসিভার |
| `tools/build-app.ps1` | অ্যাপ বিল্ড |

## v67 (2026-12-08) — নতুন অ্যাপ SCS Submit Workorder (SQL লাগে, ভার্সন ৩৬)
- key `submit-workorder`; বিল্ড: `.\tools\build-app.ps1 -Source "D:\Web App\Apps Script Source\SCS Workspeace" -Key submit-workorder` (Workspace এর সোর্স, নিজের adapter / patches)।
- Workspace এর `adapter.js` / `adapter.gs` / `patches.json` এ কিছু বদলালে চাওয়া হলে এই অ্যাপেও আলাদা করে বসাতে হবে (কপি, লিংক নয়)।
- নম্বর `SCSWO No:YYYY-MM-NN` (`NO_RE_`, `numberParts_` প্যাচ); সিরিয়াল Workspace এর মতোই চলতে থাকে, মাসে ১ থেকে শুরু হয় না (ব্যবহারকারীকে জানানো হয়েছে)।
- নিজের টুলবার মেনু adapter.js এ; `window.SCS_TOOLS_OWN` থাকলে `scs-doclist.js` এর ⋮ চলে না।

## v68 (2026-12-08) — Asset Configure, Replace, Workorder মেনু (SQL লাগে না)
- Replace: `admin.html` `baReplace()` একই storage path এ upsert করে, তারপর `scs-public/brand/versions.json` এ `{path: সময়}` লেখে। `sw.js` লাইব্রেরি ফাইলের ডাকে `?scsv=` যোগ করে। তাই কোনো ডাটা রিরাইট হয় না।
- Quotation / Workspace / Submit Workorder এর প্যাড ক্যাশ: লাইব্রেরির প্যাড হলে খোলার ৪ সেকেন্ড পরে মিলিয়ে নেয়।
- যেসব জায়গা ছবির কপি (data URL) রাখে সেগুলো Replace এ বদলায় না: Leave (লোগো, সিগনেচার, সিল), Daily Expense (সিগনেচার, লোগো), Collection (লোগো, সিগনেচার), Central Store / Worker Attendance লোগো, Requisition প্যাড, Chemical Order। ব্যবহারকারীকে জানানো হয়েছে; এগুলোকে লিংকভিত্তিক করা বাকি (অনুমতি চাওয়া হয়েছে)।
- টেস্ট: Replace ফ্লো নকল Supabase দিয়ে, `sw.js` এর যুক্তি নকল পরিবেশে (ব্রাউজার প্যানে service worker চলে না)। আসল Supabase / ফোনে পরীক্ষা হয়নি।
- Merge: `emp_rekeys` প্রতি অ্যাপে একবারই চলে। পরে পুরনো ডাটা ইমপোর্ট করলে বা Chemical Order এ পুরনো সেলার নাম আবার যোগ করলে আলাদা হতে পারে, তাই Merge সরানো হয়নি।

## v69 (2026-12-08) — Replace কপি-রাখা অ্যাপেও
- ডাটায় ছবি থাকলে (Leave, Daily Expense, Collection, Requisition): `SCS.linkImage()` (scs-core) → `SCS_ASSET_LINKS` প্রোপার্টি; অ্যাপ খোলার ৬ সেকেন্ড পরে `SCS.syncAssets()` → `scsAssetApply()` (runtime.js) পুরনো কপির জায়গায় নতুনটা। লোডিং এ বাড়তি সময় নেই। ওই অ্যাপ কেউ না খোলা পর্যন্ত তার ডাটা বদলায় না।
- ফাইল/লিংক রাখে (Central Store, Worker Attendance, Monthly Report, Chemical Order): লাইব্রেরির লিংকটাই রাখা হয় (patches / adapter.gs)।
- নতুন কোনো ছবি বাছাইয়ের জায়গা যোগ করলে `SCS.assetOf(file)` দিয়ে একই ভাবে বাঁধতে হবে।
- Daily Expense / Collection / Worker Attendance এর স্ক্রিনের লোগো আসলে Admin Console এর Company logo।
- টেস্ট শুধু টেস্ট মোডে (নকল লিংক); আসল Supabase থেকে লাইব্রেরির ফাইল টানা আর ফোনে পরীক্ষা হয়নি।

## v70 (2026-12-08) — তারিখ, কমপ্যাক্ট হেডার, দ্রুত খোলা, Daily Visit খরচ (SQL Run লাগে: ভার্সন 37)
- Submit Workorder সিগনেচার ডেট: `apps/submit-workorder/adapter.js` শেষ ব্লক (`g.sdt`), Word এক্সপোর্ট patches.json।
- Quotation / Workspace / Submit Workorder / Projects(bill): হেডার CSS ও ভার্সন/সার্চ লুকানো `adapter-pre.js` এ; সাইন-ইন লেখা বাদ patches.json এ।
- ইঞ্জিন: `runtime.js` শিটের `version@updated_at` মিললে ডিভাইসের কপি ব্যবহার করে; `host.js` Code.gs/adapter.gs আগাম নামায় ও ?v ধরে ক্যাশ করে — তাই **Code.gs / adapter.gs বদলালে অ্যাপের index.html এ host.js এর ?v বদলাতেই হবে**।
- Daily Visit: `visit_entries.guests` (jsonb [{role,name}]), `ent_cost`; RPC `visit_cost_month('YYYY-MM')`; app.js এ dayGroups / dayCard / paintCost।
- Monthly Report: `adapter.gs` হাজিরার রো তে `visitCost` বসায়, app.js patch `engConExpense` / `engConVisit`। ভিজিট খরচ থাকলে হাতে লেখা অঙ্কের জায়গায় সেটাই বসে। হাজিরায় নাম না থাকলে স্যালারি শিটে খরচ আসে না।
- যা টেস্ট হয়নি: আসল সার্ভারে লোডের গতি, SQL (Postgres নেই), আসল হাজিরা ডাটা দিয়ে Monthly Salary।

## v71 (2026-12-08) — **SQL লাগে (ভার্সন ৩৮)**, Edge না; আপলোড apps, assets, admin.html, sw.js, supabase
- quotation এখন **`Apps Script Source\SCS Workspeace`** থেকে বিল্ড হয় (আগের SCS Quotation থেকে নয়); quotation / workspace / submit-workorder এর adapter.js / adapter.gs প্রায় একই — একটায় বদলালে বাকিগুলোতেও দিন।
- Bill (apps/projects/bill-extra.js): ⚙ / ⋮, হেডার ডিজাইনার (cfg.hdrLayout), PDF Files, মার্জিন প্যানেল।
- নিয়ম: user access থাকলে কোথাও অ্যাডমিন পিন চাওয়া হবে না; পিন শুধু Admin মেনুতে। এডিটর অ্যাপে Final ডকুমেন্টও ইউজার এডিট/ডিলিট করতে পারে (লগে থাকে)। অ্যাডমিন ছাড়া করা যায় না (পিনও নেই): Chemical history ডিলিট, সাবমিট করা Daily Expense ডিলিট, Product Purchase ডিলিট। Monthly Report এর আগের মাসের লক আগের মতোই।
- assets/scs-core.js: আবছা লেখা গাঢ় করা (`__scsClear`; বাদ দিতে `data-scs-noclear`), মোবাইল ঘরে কন্টাক্ট বোতাম (`__scsContacts`; বাদ দিতে `data-scs-nocontact`)।
- Daily Visit: সিরিয়াল ডাটাবেস বসায় (প্রত্যেকের ১,২,৩…; আগেরটা `serial_before_v71` এ), `visit_mark_read` RPC, Admin ট্যাব শুধু Admin Console এর ভেতরে (ফেরত / ডিলিট সেখান থেকে)।
- যাচাই হয়নি: আসল Supabase এ নতুন SQL, আসল ফোন / iPhone / Mac এ কন্টাক্ট, আসল প্রিন্টার, Bill এ আসল PDF আপলোড।

## v72 (2026-12-08) — SQL না; আপলোড apps/daily-report
- স্থায়ী নিয়ম: প্রতিটি অ্যাপে অন্তত Super Admin যেন ভুল এন্ট্রি ডিলিট করতে পারে (অথবা অ্যাডমিন পিন দিয়ে অ্যাডমিন অংশে)। Daily Visit এ এখন কার্ডেই Delete / Send back।

## v73 (2026-12-08) — **SQL লাগে (ভার্সন ৩৯)**; আপলোড apps/daily-report, admin.html, supabase
- নিয়ম: সাধারণ ইউজার সাবমিট করা বা ফেরত আসা (returned_at) রিপোর্ট ডিলিট করতে পারবে না। Super Admin সব পারে। অ্যাপের Admin অনুমতি = শুধু সেই অ্যাপের Admin অংশ ও তার ভেতরের কাজ (v71 এর "Admin ট্যাব নেই" আর v72 এর পিন বোতাম আর খাটে না)।

## v74 (2026-12-08) — editor apps: formatting kept inside elements
- New shared file `assets/scs-richtext.js`, loaded by quotation/workspace/submit-workorder `adapter.js` and projects `bill-extra.js` (rebuilt all four).
- Rich text of plain fields (terms title/items, sig fields, in-words label, header labels) stored in `el.rt`; plain values unchanged. Word export still uses plain text.
- Autosave no longer blurs the field being typed in; re-render while typing flushes first; silent remote reload waits while typing.
- SQL v40: `authenticated` statement_timeout = 30s. Which query timed out on the user's real Supabase is NOT confirmed. If the toast still appears, ask which app/action and look at Supabase > Logs > Postgres.

## v75 (2026-12-08) — Trash
- SQL v41: table `scs_trash` (+ `zy_trash` delete triggers, `gas_commit` redefined to copy deleted rows/sheets), RPCs `scs_trash_restore/purge(ids, pin)` (super admin), `scs_audit_apply` limited to 1 day for non-super. One-time backfill from audit_log deletes.
- `assets/scs-trash.js`: Admin Console > Trash UI and the admin-PIN popup (also used by activity.html). `runtime.js` sends the full deleted row (`full`) in the audit.
- Interpretation of "admin 1 din porjonto": app admins / users can undo-redo for 24h; only Super Admin after that and for Trash. Confirm with user if they meant something else.
- Not in Trash: user accounts, settings values, app "Reset" of sheet apps, files deleted before v75.
- NOT tested: the SQL on a real Postgres/Supabase. UI tested with mock only.


## v76 (2026-12-08) - Simple Trash + restore windows
- Schema version 42 (not yet run on real Supabase). Edge deploy: no.
- Restore windows: user 1 day (own only, no PIN), app admin 3 days (that app, PIN), super admin 7 days (all, PIN). Enforced in SQL (`scs_restore_window`, RLS on scs_trash, scs_trash_restore, scs_audit_apply).
- activity.html has a Trash view (assets/scs-trash.js `mount(el, {me, app})`); admin console uses `{console: true}` (select, delete for ever).
- Internal sheets (history/log/backup/settings...) are hidden from Trash (`scs_trash_noise`).
- Items older than 7 days stay until super admin deletes them for ever.
- Tested only with mock Supabase.