import { Bot, InlineKeyboard } from "grammy";
import type { BotContext } from "../types";
import {
  findUserByTelegramId,
  updateUserStatus,
  getUserCount,
  getMatchCount,
  banUser,
  unbanUser,
  shadowBanUser,
  findUserById,
  updateUser,
  calcCompletion,
} from "../db";
import {
  mainMenuKeyboard,
  myProfileKeyboard,
  settingsKeyboard,
  adminPanelKeyboard,
} from "../keyboards";
import { profileCard, getPrimaryPhoto, progressBar } from "../utils";
import { ADMIN_IDS } from "../constants";

export function registerCommands(bot: Bot<BotContext>) {
  // ─── /start ─────────────────────────────────────────────────────────────────
  bot.command("start", async (ctx) => {
    const telegramId = ctx.from?.id;
    if (!telegramId) return;

    await updateUserStatus(telegramId, "online").catch(() => {});
    const user = await findUserByTelegramId(telegramId);

    if (user?.registrationFinished) {
      return ctx.reply(
        `👋 Welcome back, <b>${user.name}</b>!\n\n${user.isPremium ? "👑 Premium Member" : "🆓 Free Member"} | ✅ ${calcCompletion(user)}% Profile`,
        { parse_mode: "HTML", reply_markup: mainMenuKeyboard() }
      );
    }

    await ctx.reply(
      "👋 <b>Welcome to DateBuddy!</b>\n\nIndia's coolest social meetup bot. 🇮🇳\n\nLet's create your profile!",
      { parse_mode: "HTML" }
    );
    await ctx.conversation.enter("registration");
  });

  // ─── Photo handler for mid-flow steps (adding_photo, add_voice, add_video) ──
  //
  // NOTE: The old "verify_selfie" step handler has been REMOVED here.
  //       Verification now goes exclusively through the `verifySelfie`
  //       conversation (src/bot/conversations/verification.ts) which sends
  //       admins an inline Approve/Reject keyboard.  This prevents duplicate
  //       handling and ensures admins always get the interactive keyboard.
  //
  bot.on("message:photo", async (ctx, next) => {
    const step = ctx.session.step;

    // Only handle known non-verification steps; pass everything else along
    if (step !== "adding_photo") return next();

    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return next();

    const photos = (user.photos as { fileId: string; isPrimary: boolean; uploadedAt: string }[]) ?? [];
    if (photos.length >= 4) {
      await ctx.reply("❌ Maximum 4 photos allowed.");
      return;
    }

    const fileId = ctx.message.photo.at(-1)!.file_id;
    photos.push({ fileId, isPrimary: photos.length === 0, uploadedAt: new Date().toISOString() });
    await updateUser(user.id, { photos });
    ctx.session.step = undefined;

    const { photoManageKeyboard } = await import("../keyboards");
    await ctx.reply(`✅ Photo added! (${photos.length}/4)`, {
      reply_markup: photoManageKeyboard(photos.length),
    });
  });

  // ─── Admin: Approve Verification (inline button from verifySelfie) ──────────
  bot.callbackQuery(/^admin_approve:(\d+)$/, async (ctx) => {
    if (!ADMIN_IDS.includes(ctx.from.id)) {
      return ctx.answerCallbackQuery("❌ Access denied.");
    }
    await ctx.answerCallbackQuery("✅ Approved!");

    const userId = parseInt(ctx.match[1]);
    await updateUser(userId, {
      photoVerified:      true,
      verificationStatus: "approved",
    });

    const target = await findUserById(userId);
    if (target) {
      await ctx.api
        .sendMessage(
          target.telegramId,
          "✅ <b>Profile Verified!</b>\n\nCongratulations! Your selfie has been approved by our team.\n\nYou now have the ✅ verified badge on your profile — this increases your visibility and trust with other users! 🎉",
          { parse_mode: "HTML", reply_markup: mainMenuKeyboard() }
        )
        .catch(() => {});
    }

    // Update the admin message to show it's been handled
    try {
      await ctx.editMessageCaption({
        caption: (ctx.callbackQuery.message?.caption ?? "") +
          `\n\n✅ <b>APPROVED</b> by @${ctx.from.username ?? ctx.from.id}`,
        parse_mode: "HTML",
      });
    } catch {}

    await ctx.reply(`✅ User ${userId} (${target?.name ?? "Unknown"}) has been verified.`);
  });

  // ─── Admin: Reject Verification (inline button from verifySelfie) ───────────
  bot.callbackQuery(/^admin_reject:(\d+)$/, async (ctx) => {
    if (!ADMIN_IDS.includes(ctx.from.id)) {
      return ctx.answerCallbackQuery("❌ Access denied.");
    }
    await ctx.answerCallbackQuery("❌ Rejected");

    const userId = parseInt(ctx.match[1]);
    await updateUser(userId, { verificationStatus: "rejected" });

    const target = await findUserById(userId);
    if (target) {
      await ctx.api
        .sendMessage(
          target.telegramId,
          "❌ <b>Verification Not Approved</b>\n\nUnfortunately your selfie was not accepted.\n\n<b>Common reasons:</b>\n• Face not clearly visible\n• Photo too dark or blurry\n• Peace sign not shown\n\nPlease try again with a better photo via ⚙️ Settings → ✅ Verification.",
          { parse_mode: "HTML" }
        )
        .catch(() => {});
    }

    // Update the admin message
    try {
      await ctx.editMessageCaption({
        caption: (ctx.callbackQuery.message?.caption ?? "") +
          `\n\n❌ <b>REJECTED</b> by @${ctx.from.username ?? ctx.from.id}`,
        parse_mode: "HTML",
      });
    } catch {}

    await ctx.reply(`❌ User ${userId} (${target?.name ?? "Unknown"}) verification rejected.`);
  });

  // ─── /myprofile ──────────────────────────────────────────────────────────────
  bot.command(["myprofile", "profile", "me"], async (ctx) => {
    const user = await findUserByTelegramId(ctx.from!.id);
    if (!user) return ctx.reply("❌ Not registered. Use /start");
    if (!user.registrationFinished)
      return ctx.conversation.enter("registration");

    const photos  = (user.photos as { fileId: string; isPrimary: boolean }[]) ?? [];
    const caption = profileCard(user, true);
    const kb      = myProfileKeyboard();

    const primaryPhoto = getPrimaryPhoto(photos);
    if (primaryPhoto) {
      await ctx.replyWithPhoto(primaryPhoto, { caption, parse_mode: "HTML", reply_markup: kb });
    } else {
      await ctx.reply(caption, { parse_mode: "HTML", reply_markup: kb });
    }
  });

  // ─── /find ───────────────────────────────────────────────────────────────────
  bot.command("find", async (ctx) => {
    await ctx.reply("🔍 Searching...");
    ctx.session.step = "find";
  });

  // ─── /settings ───────────────────────────────────────────────────────────────
  bot.command("settings", async (ctx) => {
    const user = await findUserByTelegramId(ctx.from!.id);
    if (!user) return ctx.reply("❌ Not registered.");
    await ctx.reply("⚙️ <b>Settings</b>", {
      parse_mode: "HTML",
      reply_markup: settingsKeyboard(),
    });
  });

  // ─── /help ───────────────────────────────────────────────────────────────────
  bot.command("help", async (ctx) => {
    await ctx.reply(
      `❓ <b>DateBuddy Help</b>\n\n` +
        `<b>Commands:</b>\n` +
        `/start - Register / Main Menu\n` +
        `/find - Find matches\n` +
        `/myprofile - View and edit profile\n` +
        `/meetups - Browse and create meetups\n` +
        `/settings - Filters, location, status\n` +
        `/favorites - Your favorite profiles\n` +
        `/nearby - Find nearby users\n` +
        `/help - This message\n\n` +
        `<b>Tips:</b>\n` +
        `• Complete your profile to get more matches\n` +
        `• Add your location to find nearby users\n` +
        `• Use Super Like to stand out!\n` +
        `• Verified profiles get more visibility ✅\n` +
        `• Skipped profiles reappear after 24h if they're active`,
      { parse_mode: "HTML" }
    );
  });

  // ─── /meetups ────────────────────────────────────────────────────────────────
  bot.command("meetups", async (ctx) => {
    const user = await findUserByTelegramId(ctx.from!.id);
    if (!user) return ctx.reply("❌ Not registered.");
    const { meetupMainKeyboard } = await import("../keyboards");
    await ctx.reply("🎉 <b>Meetups</b>\n\nFind or create local meetups!", {
      parse_mode: "HTML",
      reply_markup: meetupMainKeyboard(),
    });
  });

  // ─── /nearby ─────────────────────────────────────────────────────────────────
  bot.command("nearby", async (ctx) => {
    const user = await findUserByTelegramId(ctx.from!.id);
    if (!user) return ctx.reply("❌ Not registered.");
    if (!user.latitude) {
      return ctx.reply(
        "📍 You need to share your location first!\n\nGo to ⚙️ Settings → 📍 Update Location"
      );
    }
    const { getNearbyUsers } = await import("../db");
    const radius = user.filterDistance ?? 50;
    const nearby = await getNearbyUsers(user, radius);
    if (nearby.length === 0) {
      return ctx.reply(
        `😕 No users found within ${radius} km.\n\nTry increasing your distance filter in ⚙️ Settings.`
      );
    }
    let msg = `📍 <b>Nearby Users (${radius} km)</b>\n\n`;
    for (const u of nearby.slice(0, 5)) {
      msg += `👤 <b>${u.name}</b>, ${u.age} — ${u.distanceKm.toFixed(1)} km\n`;
      msg += `📍 ${u.city} | 💼 ${u.occupation ?? "–"}\n\n`;
    }
    await ctx.reply(msg, { parse_mode: "HTML" });
  });

  // ─── /favorites ──────────────────────────────────────────────────────────────
  bot.command("favorites", async (ctx) => {
    const user = await findUserByTelegramId(ctx.from!.id);
    if (!user) return ctx.reply("❌ Not registered.");
    const { getFavorites } = await import("../db");
    const favs = await getFavorites(user.id);
    if (favs.length === 0) {
      return ctx.reply("⭐ No favorites yet. Like someone's profile to add them!");
    }
    let msg = `⭐ <b>Your Favorites (${favs.length})</b>\n\n`;
    for (const f of favs) {
      msg += `👤 <b>${f.name}</b>, ${f.age} — ${f.city}\n`;
    }
    await ctx.reply(msg, { parse_mode: "HTML" });
  });

  // ─── /admin ──────────────────────────────────────────────────────────────────
  bot.command("admin", async (ctx) => {
    if (!ADMIN_IDS.includes(ctx.from!.id))
      return ctx.reply("❌ Access denied.");
    await ctx.reply("🛡️ <b>Admin Panel</b>", {
      parse_mode: "HTML",
      reply_markup: adminPanelKeyboard(),
    });
  });

  // ─── Admin: /approve_ID (manual fallback) ────────────────────────────────────
  bot.hears(/^\/approve_(\d+)$/, async (ctx) => {
    if (!ADMIN_IDS.includes(ctx.from!.id)) return;
    const userId = parseInt(ctx.match[1]);
    await updateUser(userId, { photoVerified: true, verificationStatus: "approved" });
    const target = await findUserById(userId);
    if (target) {
      await ctx.api
        .sendMessage(
          target.telegramId,
          "✅ <b>Profile Verified!</b>\n\nYour selfie has been approved. You now have the ✅ verified badge!",
          { parse_mode: "HTML" }
        )
        .catch(() => {});
    }
    await ctx.reply(`✅ User ${userId} verified.`);
  });

  // ─── Admin: /reject_ID (manual fallback) ─────────────────────────────────────
  bot.hears(/^\/reject_(\d+)$/, async (ctx) => {
    if (!ADMIN_IDS.includes(ctx.from!.id)) return;
    const userId = parseInt(ctx.match[1]);
    await updateUser(userId, { verificationStatus: "rejected" });
    const target = await findUserById(userId);
    if (target) {
      await ctx.api
        .sendMessage(
          target.telegramId,
          "❌ <b>Verification Rejected</b>\n\nYour selfie was not approved.\nPlease try again with a clearer photo via ⚙️ Settings → ✅ Verification.",
          { parse_mode: "HTML" }
        )
        .catch(() => {});
    }
    await ctx.reply(`❌ User ${userId} rejected.`);
  });

  // ─── Admin: /ban_ID ──────────────────────────────────────────────────────────
  bot.hears(/^\/ban_(\d+)(?:\s+(.+))?$/, async (ctx) => {
    if (!ADMIN_IDS.includes(ctx.from!.id)) return;
    const userId = parseInt(ctx.match[1]);
    const reason = ctx.match[2] || "Violation of community guidelines";
    const target = await findUserById(userId);
    if (!target) return ctx.reply("❌ User not found.");
    await banUser(userId, ctx.from!.id, reason);
    await ctx.api
      .sendMessage(
        target.telegramId,
        "🚫 <b>Account Banned</b>\n\nYour account has been banned for violating our community guidelines.",
        { parse_mode: "HTML" }
      )
      .catch(() => {});
    await ctx.reply(`✅ User ${userId} banned.`);
  });

  // ─── Admin: /unban_ID ────────────────────────────────────────────────────────
  bot.hears(/^\/unban_(\d+)$/, async (ctx) => {
    if (!ADMIN_IDS.includes(ctx.from!.id)) return;
    const userId = parseInt(ctx.match[1]);
    await unbanUser(userId, ctx.from!.id);
    await ctx.reply(`✅ User ${userId} unbanned.`);
  });
}
