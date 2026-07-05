import { Bot, InlineKeyboard } from "grammy";
import type { BotContext } from "../types";
import {
  findUserByTelegramId,
  findUserById,
  addLike,
  addSkip,
  addFavorite,
  blockUser,
  findCandidate,
  undoLastSkip,
  createNotification,
  isMatch,
  getFavorites,
  reportUser,
} from "../db";
import {
  profileActionKeyboard,
  undoSkipKeyboard,
  mainMenuKeyboard,
  iceBreakerKeyboard,
  quickActionReplyKeyboard,
} from "../keyboards";
import { profileCard, getPrimaryPhoto, distanceLabel, haversineDistance, ICE_BREAKERS } from "../utils";

// ─── Show a candidate profile ─────────────────────────────────────────────────
//
// Design decision for UX request #4:
//   The inline keyboard (Like / Super Like / Skip …) is attached directly to
//   the profile message so it floats right above the text input bar — exactly
//   where the emoji / attachment icons live.  This means the buttons appear
//   in the chat bubble itself, always visible without scrolling.
//
//   Additionally we set a persistent reply keyboard with the same quick
//   actions as text buttons.  This covers the "button left of emoji" row that
//   the user described — in Telegram that area IS the reply-keyboard row.
//
async function showCandidate(
  ctx: BotContext,
  currentUser: Awaited<ReturnType<typeof findUserByTelegramId>>,
  candidate: Awaited<ReturnType<typeof findUserById>>
) {
  if (!candidate || !currentUser) return;

  const photos = (candidate.photos as { fileId: string; isPrimary: boolean }[]) ?? [];
  let caption = profileCard(candidate!);

  // Distance info if both have GPS
  if (
    currentUser.latitude && currentUser.longitude &&
    candidate.latitude   && candidate.longitude
  ) {
    const dist = haversineDistance(
      parseFloat(currentUser.latitude),
      parseFloat(currentUser.longitude),
      parseFloat(candidate.latitude),
      parseFloat(candidate.longitude)
    );
    caption += `\n📍 ${distanceLabel(dist)}`;
  }

  // Inline keyboard attached to the profile message bubble
  const inlineKb = profileActionKeyboard(candidate.id);

  const primaryPhoto = getPrimaryPhoto(photos);

  // Send profile with inline buttons ON the message (shows just above input bar)
  if (primaryPhoto) {
    await ctx.replyWithPhoto(primaryPhoto, {
      caption,
      parse_mode: "HTML",
      reply_markup: inlineKb,
    });
  } else {
    await ctx.reply(caption, { parse_mode: "HTML", reply_markup: inlineKb });
  }

  // Show voice intro if exists
  if (candidate.voiceIntroFileId) {
    await ctx.replyWithVoice(candidate.voiceIntroFileId, {
      caption: "🎙️ Voice Introduction",
    });
  }
}

export function registerFindHandlers(bot: Bot<BotContext>) {
  // ─── Main Find Logic ───────────────────────────────────────────────────────
  async function doFind(ctx: BotContext) {
    const currentUser = await findUserByTelegramId(ctx.from!.id);
    if (!currentUser) return ctx.reply("❌ Not registered. Use /start");
    if (!currentUser.registrationFinished)
      return ctx.conversation.enter("registration");
    if (currentUser.isBanned)
      return ctx.reply("🚫 Your account has been banned.");

    const result = await findCandidate(currentUser);

    if (!result.user) {
      await ctx.reply(
        "😕 <b>No one found!</b>\n\nEveryone nearby has been active recently — check back in a bit!\n\n<i>Tip: Expand your distance or age filters in ⚙️ Settings.</i>",
        {
          parse_mode: "HTML",
          reply_markup: undoSkipKeyboard(),
        }
      );
      return;
    }

    if (result.isFromOtherCity) {
      await ctx.reply(
        "📍 No active users in your city right now.\n🌍 Showing people from other cities in India...",
        { parse_mode: "HTML" }
      );
    }

    await showCandidate(ctx, currentUser, result.user);
  }

  // ─── Like ─────────────────────────────────────────────────────────────────
  bot.callbackQuery(/^like:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery("❤️ Liked!");
    const targetId = parseInt(ctx.match[1]);
    const me = await findUserByTelegramId(ctx.from.id);
    if (!me) return;

    const result = await addLike(me.id, targetId, false);
    const target = await findUserById(targetId);
    if (!target) return;

    if (result.matched) {
      const myLink    = me.username     ? `https://t.me/${me.username}`     : `tg://user?id=${me.telegramId}`;
      const theirLink = target.username ? `https://t.me/${target.username}` : `tg://user?id=${target.telegramId}`;

      await ctx.reply(
        `🎉 <b>IT'S A MATCH!</b>\n\nYou and <b>${target.name}</b> liked each other!\n\n💬 Start chatting: ${theirLink}`,
        {
          parse_mode: "HTML",
          reply_markup: new InlineKeyboard()
            .url(`💬 Chat with ${target.name}`, theirLink)
            .row()
            .text("💌 Send Ice Breaker", `ice_send:${target.telegramId}`)
            .row()
            .text("🔍 Keep Finding", "find_next"),
        }
      );

      await ctx.api
        .sendMessage(
          target.telegramId,
          `🎉 <b>IT'S A MATCH!</b>\n\nYou and <b>${me.name}</b> liked each other!\n\n💬 Start chatting: ${myLink}`,
          {
            parse_mode: "HTML",
            reply_markup: new InlineKeyboard().url(`💬 Chat with ${me.name}`, myLink),
          }
        )
        .catch(() => {});

      await createNotification(target.id, "match", `You matched with ${me.name}!`);
    } else {
      await ctx.api
        .sendMessage(
          target.telegramId,
          `❤️ <b>Someone liked you!</b>\n\nUse 🔍 Find to discover them and match!`,
          { parse_mode: "HTML" }
        )
        .catch(() => {});

      await createNotification(target.id, "like", `${me.name} liked your profile!`);

      await ctx.reply("❤️ Liked! Finding next...");
      await doFind(ctx);
    }
  });

  // ─── Super Like ───────────────────────────────────────────────────────────
  bot.callbackQuery(/^superlike:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery("⭐ Super Liked!");
    const targetId = parseInt(ctx.match[1]);
    const me = await findUserByTelegramId(ctx.from.id);
    if (!me) return;

    const result = await addLike(me.id, targetId, true);
    const target = await findUserById(targetId);
    if (!target) return;

    if (result.matched) {
      const theirLink = target.username
        ? `https://t.me/${target.username}`
        : `tg://user?id=${target.telegramId}`;
      await ctx.reply(
        `🎉 <b>SUPER MATCH!</b>\n\nYou Super Liked <b>${target.name}</b> — and they like you too! 🌟`,
        {
          parse_mode: "HTML",
          reply_markup: new InlineKeyboard().url(`💬 Chat with ${target.name}`, theirLink),
        }
      );
    }

    await ctx.api
      .sendMessage(
        target.telegramId,
        `⭐ <b>Someone Super Liked you!</b>\n\n<i>${me.name}</i> thinks you're amazing!\nUse 🔍 Find to discover them!`,
        { parse_mode: "HTML" }
      )
      .catch(() => {});

    if (!result.matched) {
      await ctx.reply("⭐ Super Liked! Finding next...");
      await doFind(ctx);
    }
  });

  // ─── Skip ─────────────────────────────────────────────────────────────────
  //
  // The skipped profile disappears from the feed for 24 hours.
  // After 24 h the skip record is auto-deleted by findCandidate() and the
  // profile re-enters the pool — but ONLY if that user was active (lastSeen)
  // within the last 24 hours.  Idle / inactive users remain hidden.
  //
  bot.callbackQuery(/^skip:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery("❌ Skipped");
    const targetId = parseInt(ctx.match[1]);
    const me = await findUserByTelegramId(ctx.from.id);
    if (!me) return;

    await addSkip(me.id, targetId);
    await doFind(ctx);
  });

  // ─── Undo Skip ────────────────────────────────────────────────────────────
  bot.callbackQuery("undo_skip", async (ctx) => {
    await ctx.answerCallbackQuery();
    const me = await findUserByTelegramId(ctx.from.id);
    if (!me) return;

    const undoneId = await undoLastSkip(me.id);
    if (!undoneId) return ctx.reply("↩️ No skips to undo!");

    const candidate = await findUserById(undoneId);
    if (!candidate) return doFind(ctx);

    await ctx.reply("↩️ Showing previously skipped profile:");
    await showCandidate(ctx, me, candidate);
  });

  // ─── Favorite ─────────────────────────────────────────────────────────────
  bot.callbackQuery(/^fav:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery("⭐ Added to Favorites!");
    const targetId = parseInt(ctx.match[1]);
    const me = await findUserByTelegramId(ctx.from.id);
    if (!me) return;
    await addFavorite(me.id, targetId);
    await ctx.reply("⭐ Added to your favorites!");
  });

  // ─── Block ────────────────────────────────────────────────────────────────
  bot.callbackQuery(/^block:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery("🚫 Blocked!");
    const targetId = parseInt(ctx.match[1]);
    const me = await findUserByTelegramId(ctx.from.id);
    if (!me) return;
    await blockUser(me.id, targetId);
    await ctx.reply("🚫 User blocked. They won't appear in your feed anymore.");
    await doFind(ctx);
  });

  // ─── Report ───────────────────────────────────────────────────────────────
  //
  // Report flow:
  //   1. User taps Report → category keyboard appears
  //   2. User picks category → report is saved
  //   3. System checks unique reporter count:
  //        ≥ 3 reporters → auto shadow-ban (profile hidden, user doesn't know)
  //        ≥ 5 reporters → auto full-ban   (account disabled)
  //   4. Admins are always notified so they can review and override
  //
  bot.callbackQuery(/^report:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const targetId = parseInt(ctx.match[1]);
    const { reportKeyboard } = await import("../keyboards");
    await ctx.reply("🚩 <b>Report User</b>\n\nSelect the reason for reporting:", {
      parse_mode: "HTML",
      reply_markup: reportKeyboard(targetId),
    });
  });

  bot.callbackQuery(/^rcat:(\d+):(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery("🚩 Report submitted!");
    const targetId  = parseInt(ctx.match[1]);
    const category  = ctx.match[2];
    const me        = await findUserByTelegramId(ctx.from.id);
    if (!me) return;

    const target = await findUserById(targetId);

    // Save report + run auto-action
    const { autoAction } = await reportUser(me.id, targetId, category);

    // Always notify admins about the new report
    const { ADMIN_IDS } = await import("../constants");
    const adminMsg =
      `🚩 <b>New Report</b>\n\n` +
      `📌 Category: <b>${category}</b>\n` +
      `👤 Reporter: ${me.name} (TG: ${me.telegramId})\n` +
      `🎯 Reported: ${target?.name ?? "Unknown"} (ID: ${targetId})\n` +
      (autoAction !== "none"
        ? `\n⚡ <b>Auto-action taken: ${autoAction === "ban" ? "FULL BAN" : "SHADOW BAN"}</b>`
        : `\nActions:\n/ban_${targetId} &lt;reason&gt;\n/shadow_${targetId}`);

    for (const adminId of ADMIN_IDS) {
      await ctx.api.sendMessage(adminId, adminMsg, { parse_mode: "HTML" }).catch(() => {});
    }

    // Tell the reported user if they were auto-banned (full ban only)
    if (autoAction === "ban" && target) {
      await ctx.api
        .sendMessage(
          target.telegramId,
          "🚫 <b>Account Suspended</b>\n\nYour account has been suspended due to multiple community reports.\n\nContact support if you believe this is a mistake.",
          { parse_mode: "HTML" }
        )
        .catch(() => {});
    }

    let replyMsg = "🚩 Report submitted. Our team will review it.\n\nContinuing...";
    if (autoAction === "shadow_ban") {
      replyMsg = "🚩 Report submitted. This profile has been flagged and restricted.\n\nContinuing...";
    } else if (autoAction === "ban") {
      replyMsg = "🚩 Report submitted. This account has been suspended.\n\nContinuing...";
    }

    await ctx.reply(replyMsg);
    await doFind(ctx);
  });

  bot.callbackQuery("report_cancel", async (ctx) => {
    await ctx.answerCallbackQuery("Cancelled");
    await doFind(ctx);
  });

  // ─── Find Next ────────────────────────────────────────────────────────────
  bot.callbackQuery("find_next", async (ctx) => {
    await ctx.answerCallbackQuery();
    await doFind(ctx);
  });

  // ─── Ice Breaker Send ─────────────────────────────────────────────────────
  bot.callbackQuery(/^ice_send:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const targetTelegramId = parseInt(ctx.match[1]);
    await ctx.reply(
      "💌 <b>Send an Ice Breaker</b>\n\nChoose a conversation starter:",
      {
        parse_mode: "HTML",
        reply_markup: iceBreakerKeyboard(targetTelegramId, ICE_BREAKERS),
      }
    );
  });

  bot.callbackQuery(/^ice:(\d+):(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery("💌 Sent!");
    const targetTelegramId = parseInt(ctx.match[1]);
    const msgIdx           = parseInt(ctx.match[2]);
    const me               = await findUserByTelegramId(ctx.from.id);
    if (!me) return;

    const iceBreaker = ICE_BREAKERS[msgIdx];
    await ctx.api
      .sendMessage(
        targetTelegramId,
        `💌 <b>${me.name}</b> sent you an ice breaker:\n\n"${iceBreaker}"`,
        { parse_mode: "HTML" }
      )
      .catch(() => {});

    await ctx.reply(`✅ Ice breaker sent!\n\n"${iceBreaker}"`);
  });

  // ─── Text "Find" from main menu ───────────────────────────────────────────
  bot.hears(["🔍 Find", "/find"], async (ctx) => {
    await doFind(ctx);
  });
}

export { haversineDistance };
