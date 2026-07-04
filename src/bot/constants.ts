// ─── Admin Telegram IDs ───────────────────────────────────────────────────────
export const ADMIN_IDS: number[] = process.env.ADMIN_IDS
  ? process.env.ADMIN_IDS.split(",").map(Number)
  : [5453336688];

// ─── Interests ────────────────────────────────────────────────────────────────
export const INTERESTS = [
  "🏋️ Gym",
  "🚗 Cars",
  "🏍️ Bikes",
  "💻 Coding",
  "🎮 Gaming",
  "🏏 Cricket",
  "⚽ Football",
  "✈️ Travel",
  "🎬 Movies",
  "🎵 Music",
  "📚 Reading",
  "📸 Photography",
  "🍕 Food",
  "☕ Coffee",
  "🚀 Startups",
  "💼 Business",
  "🎌 Anime",
  "🐾 Pets",
];

// ─── Meetup Types ─────────────────────────────────────────────────────────────
export const MEETUP_TYPES = [
  "☕ Coffee",
  "🏍️ Bike Ride",
  "🚗 Car Meet",
  "📚 Study",
  "💻 Coding",
  "🏋️ Gym",
  "🏏 Cricket",
  "⚽ Football",
  "🌅 Weekend",
];

// ─── Indian States ────────────────────────────────────────────────────────────
export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Delhi",
  "Jammu & Kashmir",
  "Ladakh",
  "Chandigarh",
  "Puducherry",
];

// ─── Languages ────────────────────────────────────────────────────────────────
export const LANGUAGES = [
  "Hindi",
  "English",
  "Bengali",
  "Telugu",
  "Marathi",
  "Tamil",
  "Gujarati",
  "Kannada",
  "Malayalam",
  "Punjabi",
  "Odia",
  "Urdu",
];

// ─── Distance Options ─────────────────────────────────────────────────────────
export const DISTANCE_OPTIONS = [5, 10, 25, 50, 100];

// ─── Report Categories ────────────────────────────────────────────────────────
export const REPORT_CATEGORIES = [
  { label: "Spam", value: "spam" },
  { label: "Fake Profile", value: "fake_profile" },
  { label: "Harassment", value: "harassment" },
  { label: "Inappropriate Content", value: "inappropriate_content" },
  { label: "Scam", value: "scam" },
  { label: "Other", value: "other" },
];

// ─── Ice Breakers ─────────────────────────────────────────────────────────────
export const ICE_BREAKERS = [
  "What's your go-to weekend plan? 🌅",
  "Coffee or chai? ☕",
  "Last movie that made you cry? 🎬",
  "If you could travel anywhere right now, where? ✈️",
  "What's your hidden talent? 🎭",
  "Describe your perfect day in 3 words 🌟",
  "What song is on repeat lately? 🎵",
  "Dream car or dream bike? 🚗🏍️",
];

// ─── Profile Completion Fields ────────────────────────────────────────────────
export const COMPLETION_FIELDS: { key: string; label: string; weight: number }[] = [
  { key: "name", label: "Name", weight: 10 },
  { key: "age", label: "Age", weight: 5 },
  { key: "gender", label: "Gender", weight: 5 },
  { key: "city", label: "City", weight: 5 },
  { key: "state", label: "State", weight: 5 },
  { key: "bio", label: "Bio", weight: 10 },
  { key: "occupation", label: "Occupation", weight: 5 },
  { key: "interests", label: "Interests", weight: 10 },
  { key: "photos", label: "Photos", weight: 20 },
  { key: "voiceIntroFileId", label: "Voice Intro", weight: 10 },
  { key: "videoIntroFileId", label: "Video Intro", weight: 5 },
  { key: "phoneVerified", label: "Phone Verified", weight: 5 },
  { key: "photoVerified", label: "Photo Verified", weight: 5 },
];
