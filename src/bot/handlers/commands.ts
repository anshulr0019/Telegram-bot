import { Bot, InlineKeyboard } from "grammy";
import type { BotContext } from "../types";
import {
  findUserByTelegramId,
  updateUserStatus,
  getUserCount,
  getMatchCount,
  getPendingReports,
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

  // ─── Verification Selfie Handler ─────────────────────────────────────────────
  bot.on("message:photo", async (ctx, next) => {
    if (ctx.session.step !== "verify_selfie") return next();

    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return next();

    const fileId = ctx.message.photo.at(-1)!.file_id;
    await updateUser(user.id, {
      selfieFileId: fileId,
      verificationStatus: "pending",
    });
    ctx.session.step = undefined;

    const adminMsg =
      `📸 <b>New Verification Request</b>\n\n` +
      `👤 Name: ${user.name}\n` +
      `🎂 Age: ${user.age}\n` +
      `📍 City: ${user.city}\n` +
      `🆔 ID: ${user.id}\n\n` +
      `Approve or reject:`;

    const adminKb = new InlineKeyboard()
      .text("✅ Approve", `admin_approve:${user.id}`)
      .text("❌ Reject", `admin_reject:${user.id}`);

    for (const adminId of ADMIN_IDS) {
      await ctx.api
        .sendPhoto(adminId, fileId, {
          caption: adminMsg,
          parse_mode: "HTML",
          reply_markup: adminKb,
        })
        .catch(() => {});
    }

    await ctx.reply(
      "✅ Selfie submitted! Admins are reviewing it.\nYou will be notified shortly.",
      { reply_markup: { remove_keyboard: true } }
    );
  });

  // ─── Admin: Approve Verification ─────────────────────────────────────────────
  bot.callbackQuery(/^admin_approve:(\d+)$/, async (ctx) => {
    if (!ADMIN_IDS.includes(ctx.from.id)) return;
    const userId = parseInt(ctx.match[1]);
    await updateUser(userId, {
      photoVerified: true,
      verificationStatus: "approved",
    });
    const target = await findUserById(userId);
    if (target) {
      await ctx.api
        .sendMessage(
          target.telegramId,
          "✅ <b>Profile Verified!</b>\n\nYour selfie has been approved.\nYou now have a verified badge! ✅",
          { parse_mode: "HTML" }
        )
        .catch(() => {});
    }
    await ctx.answerCallbackQuery("✅ Approved");
    await ctx.reply(`✅ User ${userId} verified.`);
  });

  // ─── Admin: Reject Verification ──────────────────────────────────────────────
  bot.callbackQuery(/^admin_reject:(\d+)$/, async (ctx) => {
    if (!ADMIN_IDS.includes(ctx.from.id)) return;
    const userId = parseInt(ctx.match[1]);
    await updateUser(userId, { verificationStatus: "rejected" });
    const target = await findUserById(userId);
    if (target) {
      await ctx.api
        .sendMessage(
          target.telegramId,
          "❌ <b>Verification Rejected</b>\n\nYour selfie was not approved.\nPlease try again with a clearer photo.",
          { parse_mode: "HTML" }
        )
        .catch(() => {});
    }
    await ctx.answerCallbackQuery("❌ Rejected");
    await ctx.reply(`❌ User ${userId} rejected.`);
  });

  // ─── /myprofile ──────────────────────────────────────────────────────────────
  bot.command(["myprofile", "profile", "me"], async (ctx) => {
    const user = await findUserByTelegramId(ctx.from!.id);
    if (!user) return ctx.reply("❌ Not registered. Use /start");
    if (!user.registrationFinished)
      return ctx.conversation.enter("registration");

    const photos =
      (user.photos as { fileId: string; isPrimary: boolean }[]) ?? [];
    const caption = profileCard(user, true);
    const kb = myProfileKeyboard();

    if (photos.length > 0) {
      const primaryPhoto = getPrimaryPhoto(photos);
      if (primaryPhoto) {
        await ctx.replyWithPhoto(primaryPhoto, {
          caption,
          parse_mode: "HTML",
          reply_markup: kb,
        });
      } else {
        await ctx.reply(caption, { parse_mode: "HTML", reply_markup: kb });
      }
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
        `• Verified profiles get more visibility ✅`,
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
      return ctx.reply(
        "⭐ No favorites yet. Like someone's profile to add them!"
      );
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

  // ─── Admin: /approve_ID ──────────────────────────────────────────────────────
  bot.hears(/^\/approve_(\d+)$/, async (ctx) => {
    if (!ADMIN_IDS.includes(ctx.from!.id)) return;
    const userId = parseInt(ctx.match[1]);
    await updateUser(userId, {
      photoVerified: true,
      verificationStatus: "approved",
    });
    const target = await findUserById(userId);
    if (target) {
      await ctx.api
        .sendMessage(
          target.telegramId,
          "✅ <b>Profile Verified!</b>\n\nYour selfie has been approved.\nYou now have a verified badge! ✅",
          { parse_mode: "HTML" }
        )
        .catch(() => {});
    }
    await ctx.reply(`✅ User ${userId} verified.`);
  });

  // ─── Admin: /reject_ID ───────────────────────────────────────────────────────
  bot.hears(/^\/reject_(\d+)$/, async (ctx) => {
    if (!ADMIN_IDS.includes(ctx.from!.id)) return;
    const userId = parseInt(ctx.match[1]);
    await updateUser(userId, { verificationStatus: "rejected" });
    const target = await findUserById(userId);
    if (target) {
      await ctx.api
        .sendMessage(
          target.telegramId,
          "❌ <b>Verification Rejected</b>\n\nYour selfie was not approved.\nPlease try again with a clearer photo.",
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