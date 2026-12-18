/**
 * Static page content (copy from the demo design).
 * Event facts that admins can change (date, venue, fee) come from the database, not from here.
 */

export const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/event", label: "Event" },
  { href: "/register", label: "Register" },
  { href: "/payment", label: "Payment" },
  { href: "/status", label: "Status" },
] as const;

export const HERO = {
  eyebrow: "One day. A lifetime of memories.",
  titleTop: "Back to where",
  titleAccent: "it all began.",
  body: "পুরোনো বন্ধু, চেনা মুখ আর হাজারো স্মৃতির টানে — আবার একসাথে হওয়ার গল্প। Reunion 2026-এ আপনাকে স্বাগতম।",
};

export const STATS = [
  { value: "500+", label: "Expected alumni" },
  { value: "10+", label: "Years of memories" },
  { value: "01", label: "Unforgettable day" },
];

export const FEATURES = [
  {
    icon: "✦",
    title: "Reconnect",
    body: "পুরোনো বন্ধু ও সহপাঠীদের সঙ্গে আবার দেখা, আড্ডা এবং স্মৃতি ভাগ করে নেওয়া।",
  },
  {
    icon: "▣",
    title: "Photo Memories",
    body: "নিজের ডিজিটাল Reunion Photo Card তৈরি করুন এবং বন্ধুদের সঙ্গে শেয়ার করুন।",
  },
  {
    icon: "♫",
    title: "Celebrate Together",
    body: "সাংস্কৃতিক আয়োজন, খাবার, ছবি এবং দিনভর আনন্দের মুহূর্ত।",
  },
];

export const FEE_INCLUDES = [
  "Event entry pass",
  "Food & refreshments",
  "Personalised photo card",
  "Event activities & memories",
];

/** How registration works — shown on the homepage. */
export const STEPS = [
  { n: "01", title: "Register", body: "ফর্ম পূরণ করে আপনার তথ্য ও ছবি জমা দিন। একটি Registration Code পাবেন।" },
  { n: "02", title: "Pay", body: "bKash / Nagad / Bank-এ ফি পাঠিয়ে Transaction ID জমা দিন।" },
  { n: "03", title: "Get confirmed", body: "Admin পেমেন্ট যাচাই করলে রেজিস্ট্রেশন Confirmed হবে এবং Photo Card পাবেন।" },
];

/** Placeholder programme — edit before launch. */
export const SCHEDULE = [
  { time: "9:00 AM", title: "Registration & welcome", body: "Entry pass সংগ্রহ, welcome drink" },
  { time: "10:30 AM", title: "Opening ceremony", body: "উদ্বোধনী পর্ব ও স্মৃতিচারণ" },
  { time: "1:00 PM", title: "Lunch", body: "দুপুরের খাবার" },
  { time: "3:00 PM", title: "Cultural programme", body: "গান, আড্ডা ও সাংস্কৃতিক আয়োজন" },
  { time: "5:30 PM", title: "Photo session & closing", body: "ব্যাচভিত্তিক ছবি ও সমাপনী" },
];

export const RULES = [
  "শুধু Confirmed রেজিস্ট্রেশনধারীরা প্রবেশ করতে পারবেন — Photo Card বা Registration Code সঙ্গে রাখুন।",
  "রেজিস্ট্রেশনে উল্লেখ করা অতিথি সংখ্যার বেশি কাউকে আনা যাবে না।",
  "রেজিস্ট্রেশন ফি ফেরতযোগ্য নয়, তবে আয়োজক কমিটির সিদ্ধান্তে ব্যতিক্রম হতে পারে।",
  "ক্যাম্পাসের নিয়ম মেনে চলুন এবং পরিবেশ পরিচ্ছন্ন রাখুন।",
];
