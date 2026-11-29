/* ================================================================
 *  SCS Management — Supabase সংযোগ
 *  Supabase Dashboard > Project Settings > API থেকে এই দুটি মান বসান।
 *  (anon key ওয়েবসাইটে রাখা নিরাপদ — আসল সুরক্ষা ডাটাবেসের RLS পলিসিতে)
 * ================================================================ */
window.SCS_CONFIG = {
  SUPABASE_URL: 'https://zemjjtfyehsziooitfjv.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_X1IdFiv00G7A5mX_LoSfzw_lbplCBOJ',
  // সার্ভার ফাংশনের ঠিকানার শেষ অংশ (Supabase > Edge Functions এ ফাংশনের URL এর /functions/v1/ এর পরের অংশ)
  // ফাংশনের নাম "scs-api" দেখালেও URL এ অন্য কিছু থাকতে পারে — URL এর অংশটাই এখানে দিতে হয়
  API_FUNCTION: 'smooth-endpoint',
  TIMEZONE: 'Asia/Dhaka',
  COMPANY: 'Swarup Construction Solution'
};
