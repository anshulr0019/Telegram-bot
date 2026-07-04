import { User, calcCompletion, haversineDistance } from "./db";
export { haversineDistance };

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

// ─── Profile Card Text ────────────────────────────────────────────────────────
export function profileCard(user: User, showCompletion = false): string {
  const photos = (user.photos as { fileId: string; isPrimary: boolean }[]) || [];
  const interests = (user.interests as string[]) || [];
  const languages = (user.languages as string[]) || [];

  const statusEmoji: Record<string, string> = {
    online: "🟢",
    offline: "🔘",
    busy: "🔴",
    invisible: "🥷",
  };

  const verifiedBadge =
    user.photoVerified ? " ✅" : user.phoneVerified ? " 📱" : "";
  const premiumBadge = user.isPremium ? " 👑" : "";

  let card = `<b>${user.name}${verifiedBadge}${premiumBadge}, ${user.age}</b>\n`;
  card += `${statusEmoji[user.status ?? "offline"]} ${capitalize(user.status ?? "offline")}\n\n`;

  if (user.city || user.state) {
    card += `📍 ${[user.city, user.state].filter(Boolean).join(", ")}\n`;
  }
  if (user.occupation) card += `💼 ${user.occupation}\n`;
  if (user.college) card += `🎓 ${user.college}\n`;
  if (user.height) card += `📏 ${user.height} cm\n`;
  if (user.relationshipStatus) card += `💕 ${capitalize(user.relationshipStatus)}\n`;
  if (languages.length > 0) card += `🗣️ ${languages.join(", ")}\n`;
  if (user.bio) card += `\n"${user.bio}"\n`;
  if (interests.length > 0) card += `\n🎯 ${interests.join("  ")}\n`;

  if (showCompletion) {
    const pct = calcCompletion(user);
    const bar = progressBar(pct);
    card += `\n📊 Profile: ${bar} ${pct}%`;
  }

  return card;
}

export function capitalize(s: string): string {
  if (!s) return "";
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
}

export function progressBar(pct: number): string {
  const filled = Math.round(pct / 10);
  return "█".repeat(filled) + "░".repeat(10 - filled);
}

// ─── Primary Photo ────────────────────────────────────────────────────────────
export function getPrimaryPhoto(
  photos: { fileId: string; isPrimary: boolean }[] | unknown
): string | null {
  if (!Array.isArray(photos) || photos.length === 0) return null;
  const primary = (photos as { fileId: string; isPrimary: boolean }[]).find(
    (p) => p.isPrimary
  );
  return primary ? primary.fileId : (photos as { fileId: string }[])[0].fileId;
}

// ─── Distance Label ───────────────────────────────────────────────────────────
export function distanceLabel(km: number): string {
  if (km < 1) return "< 1 km away";
  return `${Math.round(km)} km away`;
}

// ─── Meetup Card ─────────────────────────────────────────────────────────────
export function meetupCard(meetup: {
  id: number;
  type: string;
  title: string | null;
  description: string | null;
  city: string | null;
  meetTime: Date | null;
  expiresAt: Date | null;
}): string {
  let card = `🎉 <b>${meetup.title || meetup.type}</b>\n`;
  card += `📌 Type: ${meetup.type}\n`;
  if (meetup.city) card += `📍 ${meetup.city}\n`;
  if (meetup.meetTime) {
    card += `🕐 ${meetup.meetTime.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}\n`;
  }
  if (meetup.expiresAt) {
    const remaining = Math.max(
      0,
      Math.round((meetup.expiresAt.getTime() - Date.now()) / 3600000)
    );
    card += `⏳ Expires in ${remaining}h\n`;
  }
  if (meetup.description) card += `\n${meetup.description}\n`;
  return card;
}

// ─── Validation ───────────────────────────────────────────────────────────────
export function isValidAge(age: number): boolean {
  return !isNaN(age) && age >= 18 && age <= 80;
}

export function isValidBio(bio: string): boolean {
  return bio.length >= 10 && bio.length <= 300;
}

export function isValidHeight(h: number): boolean {
  return !isNaN(h) && h >= 100 && h <= 250;
}

// ─── Sanitize ─────────────────────────────────────────────────────────────────
export function sanitize(text: string): string {
  return text.replace(/[<>&"]/g, (c) =>
    ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c] ?? c
  );
}
