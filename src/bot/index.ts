import { Bot, session, InlineKeyboard } from "grammy";
import { conversations, createConversation } from "@grammyjs/conversations";
import { limit } from "@grammyjs/ratelimiter";
import type { BotContext, SessionData } from "./types";
import { registration } from "./conversations/registration";
import { editProfile } from "./conversations/editProfile";
import { createMeetupConversation } from "./conversations/createMeetup";
import { verifySelfie } from "./conversations/verification";
import { registerCommands } from "./handlers/commands";
import { registerFindHandlers } from "./handlers/find";
import { registerProfileHandlers } from "./handlers/profile";
import { registerSettingsHandlers } from "./handlers/settings";
import { registerMeetupHandlers } from "./handlers/meetups";
import { registerAdminHandlers } from "./handlers/admin";
import { mainMenuKeyboard } from "./keyboards";
import { updateUserStatus } from "./db";

export function createBot(token: string) {
  const bot = new Bot<BotContext>(token);

  // ─── Rate Limiter ─────────────────────────────────────────────────────────
  bot.use(limit());

  // ─── Session ─────────────────────────────────────────────────────────────
  bot.use(
    session<SessionData, BotContext>({
      initial: (): SessionData => ({}),
    })
  );

  // ─── Conversations ────────────────────────────────────────────────────────
  bot.use(conversations<BotContext, BotContext>());
  bot.use(createConversation<BotContext, BotContext>(registration, "registration"));
  bot.use(createConversation<BotContext, BotContext>(editProfile, "editProfile"));
  bot.use(createConversation<BotContext, BotContext>(createMeetupConversation, "createMeetup"));
  bot.use(createConversation<BotContext, BotContext>(verifySelfie, "verifySelfie"));

  // ─── Online status on any message ─────────────────────────────────────────
  bot.use(async (ctx, next) => {
    if (ctx.from?.id) {
      await updateUserStatus(ctx.from.id, "online").catch(() => {});
    }
    return next();
  });

  // ─── Register all handlers ────────────────────────────────────────────────
  registerCommands(bot);
  registerFindHandlers(bot);
  registerProfileHandlers(bot);
  registerSettingsHandlers(bot);
  registerMeetupHandlers(bot);
  registerAdminHandlers(bot);

  // ─── Main menu text handlers ──────────────────────────────────────────────
  bot.hears("🔔 Notifications", async (ctx) => {
    const { findUserByTelegramId } = await import("./db");
    const { db, notifications } = await import("./db");
    const { eq, desc } = await import("drizzle-orm");

    const user = await findUserByTelegramId(ctx.from!.id);
    if (!user) return ctx.reply("❌ Not registered.");

    const notifs = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(10);

    if (notifs.length === 0) {
      return ctx.reply("🔔 No notifications yet.", { reply_markup: mainMenuKeyboard() });
    }

    const typeEmoji: Record<string, string> = {
      like: "❤️",
      match: "🎉",
      superlike: "⭐",
      meetup: "🎯",
      verification: "✅",
    };

    let msg = "🔔 <b>Recent Notifications</b>\n\n";
    for (const n of notifs) {
      const emoji = typeEmoji[n.type] ?? "📢";
      msg += `${emoji} ${n.message}\n`;
    }
    await ctx.reply(msg, { parse_mode: "HTML", reply_markup: mainMenuKeyboard() });
  });

  bot.hears(["❓ Help", "/help"], async (ctx) => {
    await ctx.reply(
      `❓ <b>LinkUp Help</b>\n\n` +
        `<b>Main Menu:</b>\n` +
        `🔍 Find — Browse profiles & match\n` +
        `👤 My Profile — View & edit your profile\n` +
        `🎉 Meetups — IRL meetup events\n` +
        `🔔 Notifications — Recent activity\n` +
        `⚙️ Settings — Filters, location, status\n\n` +
        `<b>Commands:</b>\n` +
        `/start — Main menu\n` +
        `/find — Find matches\n` +
        `/myprofile — View profile\n` +
        `/meetups — Meetups\n` +
        `/favorites — Saved profiles\n` +
        `/nearby — Nearby users\n` +
        `/settings — Preferences\n` +
        `/help — This message\n\n` +
        `<b>How it works:</b>\n` +
        `1. Build your profile 👤\n` +
        `2. Find matches 🔍\n` +
        `3. Like or Super Like ❤️⭐\n` +
        `4. Mutual like = Match! 🎉\n` +
        `5. Chat & meet up! ☕`,
      { parse_mode: "HTML", reply_markup: mainMenuKeyboard() }
    );
  });

  // ─── Error Handler ────────────────────────────────────────────────────────
  bot.catch((err) => {
    const ctx = err.ctx;
    console.error(`Error for update ${ctx.update.update_id}:`, err.error);
  });

  return bot;
}

// ─── Set Bot Commands Menu ────────────────────────────────────────────────────
export async function setBotCommands(bot: Bot<BotContext>) {
  await bot.api.setMyCommands([
    { command: "start", description: "🚀 Start / Main Menu" },
    { command: "find", description: "🔍 Find Matches" },
    { command: "myprofile", description: "👤 View / Edit Profile" },
    { command: "meetups", description: "🎉 Meetups & Events" },
    { command: "favorites", description: "⭐ Favorite Profiles" },
    { command: "nearby", description: "📍 Nearby Users" },
    { command: "settings", description: "⚙️ Settings & Filters" },
    { command: "help", description: "❓ Help & Info" },
  ]);
}
