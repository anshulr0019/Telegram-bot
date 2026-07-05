import { InlineKeyboard, Keyboard } from "grammy";
import { INTERESTS, MEETUP_TYPES, REPORT_CATEGORIES, DISTANCE_OPTIONS } from "./constants";

// ─── Main Menu ────────────────────────────────────────────────────────────────

export function mainMenuKeyboard() {
  return new Keyboard()
    .text("🔍 Find")
    .text("👤 My Profile")
    .row()
    .text("🎉 Meetups")
    .text("🔔 Notifications")
    .row()
    .text("⚙️ Settings")
    .text("❓ Help")
    .resized()
    .persistent();
}

// ─── Registration ─────────────────────────────────────────────────────────────
export function genderKeyboard() {
  return new Keyboard()
    .text("👨 Male")
    .text("👩 Female")
    .text("🌈 Other")
    .oneTime()
    .resized();
}

export function relationshipKeyboard() {
  return new Keyboard()
    .text("💚 Single")
    .text("💑 In Relationship")
    .row()
    .text("💍 Married")
    .text("🔓 Open")
    .row()
    .text("⏭️ Skip")
    .oneTime()
    .resized();
}

export function keepKeyboard() {
  return new Keyboard().text("⏭️ /keep").oneTime().resized();
}

export function yesNoKeyboard() {
  return new Keyboard().text("✅ Yes").text("❌ No").oneTime().resized();
}

// ─── Interests (Inline) ───────────────────────────────────────────────────────
export function interestsKeyboard(selected: string[] = []) {
  const kb = new InlineKeyboard();
  INTERESTS.forEach((interest, i) => {
    const isSelected = selected.includes(interest);
    const label = isSelected ? `✅ ${interest}` : interest;
    kb.text(label, `interest:${i}`);
    if ((i + 1) % 2 === 0) kb.row();
  });
  kb.row().text("✔️ Done", "interests_done");
  return kb;
}

// ─── Profile Card Actions (Inline — attached to the profile message) ──────────
//
// These inline buttons sit directly on the photo/text bubble.
// In Telegram's UI this means they appear just above the message-input bar —
// right next to the emoji / attachment icon area — so the user can tap them
// without scrolling.
//
export function profileActionKeyboard(candidateId: number) {
  return new InlineKeyboard()
    // Row 1 – primary positive actions
    .text("❤️ Like",       `like:${candidateId}`)
    .text("⭐ Super Like", `superlike:${candidateId}`)
    .text("❌ Skip",       `skip:${candidateId}`)
    .row()
    // Row 2 – secondary actions
    .text("⭐ Fav",        `fav:${candidateId}`)
    .text("🚫 Block",      `block:${candidateId}`)
    .text("🚩 Report",     `report:${candidateId}`);
}

export function undoSkipKeyboard() {
  return new InlineKeyboard().text("↩️ Undo Last Skip", "undo_skip");
}

// ─── My Profile ───────────────────────────────────────────────────────────────
export function myProfileKeyboard() {
  return new InlineKeyboard()
    .text("✏️ Edit Profile", "edit_profile")
    .row()
    .text("📸 Manage Photos", "manage_photos")
    .row()
    .text("🎙️ Voice Intro", "edit_voice")
    .text("🎥 Video Intro", "edit_video")
    .row()
    .text("📊 Completion", "profile_completion")
    .text("🙈 Hide Profile", "toggle_hide");
}

// ─── Edit Profile ─────────────────────────────────────────────────────────────
export function editProfileKeyboard() {
  return new InlineKeyboard()
    .text("📝 Name", "edit:name")
    .text("🎂 Age", "edit:age")
    .row()
    .text("🏙️ City", "edit:city")
    .text("🗺️ State", "edit:state")
    .row()
    .text("💼 Occupation", "edit:occupation")
    .text("🎓 College", "edit:college")
    .row()
    .text("📖 Bio", "edit:bio")
    .text("🗣️ Languages", "edit:languages")
    .row()
    .text("📏 Height", "edit:height")
    .text("💕 Rel. Status", "edit:rel_status")
    .row()
    .text("🎯 Interests", "edit:interests")
    .row()
    .text("✅ Done", "edit_done");
}

// ─── Photo Management ─────────────────────────────────────────────────────────
export function photoManageKeyboard(photoCount: number) {
  const kb = new InlineKeyboard();
  if (photoCount < 4) kb.text("➕ Add Photo", "photo_add").row();
  if (photoCount > 0) {
    kb.text("🗑️ Delete Photo", "photo_delete").row();
    kb.text("⭐ Set Primary", "photo_primary").row();
    if (photoCount > 1) kb.text("🔄 Reorder Photos", "photo_reorder").row();
  }
  kb.text("« Back", "back_profile");
  return kb;
}

// ─── Settings ─────────────────────────────────────────────────────────────────
export function settingsKeyboard() {
  return new InlineKeyboard()
    .text("🔍 Match Filters", "settings_filters")
    .row()
    .text("📍 Update Location", "settings_location")
    .row()
    .text("🟢 Status", "settings_status")
    .row()
    .text("🥷 Incognito Mode", "settings_incognito")
    .row()
    .text("✅ Verification", "settings_verification")
    .row()
    .text("🗑️ Delete Account", "settings_delete");
}

// ─── Filters ─────────────────────────────────────────────────────────────────
export function filtersKeyboard() {
  return new InlineKeyboard()
    .text("🎂 Age Range", "filter_age")
    .row()
    .text("⚧ Gender", "filter_gender")
    .row()
    .text("📍 Distance", "filter_distance")
    .row()
    .text("✅ Verified Only", "filter_verified")
    .text("🟢 Online Only", "filter_online")
    .row()
    .text("« Back", "settings_back");
}

// ─── Distance Filter ─────────────────────────────────────────────────────────
export function distanceKeyboard() {
  const kb = new InlineKeyboard();
  DISTANCE_OPTIONS.forEach((d) => {
    kb.text(`${d} km`, `dist:${d}`);
  });
  kb.row().text("« Back", "settings_filters");
  return kb;
}

// ─── Status ───────────────────────────────────────────────────────────────────
export function statusKeyboard() {
  return new InlineKeyboard()
    .text("🟢 Online",    "status:online")
    .text("🔴 Busy",     "status:busy")
    .row()
    .text("🟡 Offline",  "status:offline")
    .text("🥷 Invisible","status:invisible")
    .row()
    .text("« Back", "settings_back");
}

// ─── Meetups ─────────────────────────────────────────────────────────────────
export function meetupMainKeyboard() {
  return new InlineKeyboard()
    .text("➕ Create Meetup",   "meetup_create")
    .row()
    .text("📋 Nearby Meetups",  "meetup_browse")
    .row()
    .text("📅 My Meetups",      "meetup_mine");
}

export function meetupTypeKeyboard() {
  const kb = new InlineKeyboard();
  MEETUP_TYPES.forEach((type, i) => {
    kb.text(type, `mtype:${i}`);
    if ((i + 1) % 2 === 0) kb.row();
  });
  return kb;
}

// ─── Report ───────────────────────────────────────────────────────────────────
export function reportKeyboard(targetId: number) {
  const kb = new InlineKeyboard();
  REPORT_CATEGORIES.forEach((c) => {
    kb.text(c.label, `rcat:${targetId}:${c.value}`).row();
  });
  kb.text("❌ Cancel", "report_cancel");
  return kb;
}

// ─── Ice Breaker ─────────────────────────────────────────────────────────────
export function iceBreakerKeyboard(targetTelegramId: number, messages: string[]) {
  const kb = new InlineKeyboard();
  messages.slice(0, 3).forEach((msg, i) => {
    kb.text(`💬 Starter ${i + 1}`, `ice:${targetTelegramId}:${i}`).row();
  });
  return kb;
}

// ─── Verification ────────────────────────────────────────────────────────────
export function verificationKeyboard() {
  return new InlineKeyboard()
    .text("📸 Selfie Verify", "verify_selfie")
    .row()
    .text("📱 Phone Verify",  "verify_phone")
    .row()
    .text("« Back", "settings_back");
}

// ─── Admin Panel ─────────────────────────────────────────────────────────────
export function adminPanelKeyboard() {
  return new InlineKeyboard()
    .text("📊 Stats",           "admin_stats")
    .row()
    .text("🚩 Pending Reports", "admin_reports")
    .row()
    .text("🔨 Ban User",        "admin_ban")
    .text("✅ Unban User",      "admin_unban")
    .row()
    .text("👥 Shadow Ban",      "admin_shadow");
}

// ─── Pagination ───────────────────────────────────────────────────────────────
export function paginationKeyboard(current: number, total: number, prefix: string) {
  const kb = new InlineKeyboard();
  if (current > 0)         kb.text("◀️ Prev", `${prefix}:${current - 1}`);
  if (current < total - 1) kb.text("▶️ Next", `${prefix}:${current + 1}`);
  return kb;
}

// ─── Quick-action reply keyboard (persistent, shown in message-bar area) ─────
//
// Telegram's "reply keyboard" appears as a row of buttons just above the
// text-input bar — the same row where the emoji icon lives.  This gives the
// user one-tap access to the most common actions without tapping inline buttons.
//
export function quickActionReplyKeyboard() {
  return new Keyboard()
    .text("❤️").text("⭐").text("❌").text("🚫").text("🚩")
    .resized()
    .persistent();
}

// ─── Profile Action Reply Keyboard (legacy, kept for compatibility) ───────────
export function profileActionReplyKeyboard() {
  return new Keyboard()
    .text("❤️ Like").text("⭐ Super Like").text("❌ Skip").row()
    .text("💾 Favorite").text("🚫 Block").text("🚩 Report").row()
    .text("🏠 Main Menu")
    .resized()
    .persistent();
}
