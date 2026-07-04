import { Bot } from "grammy";
import type { BotContext } from "../types";
import {
  getUserCount,
  getMatchCount,
  getPendingReports,
  banUser,
  unbanUser,
  shadowBanUser,
  findUserById,
} from "../db";
import { adminPanelKeyboard } from "../keyboards";
import { ADMIN_IDS } from "../constants";

export function registerAdminHandlers(bot: Bot<BotContext>) {
  // ─── Admin Stats ─────────────────────────────────────────────────────────
  bot.callbackQuery("admin_stats", async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!ADMIN_IDS.includes(ctx.from.id)) return;

    const userCount = await getUserCount();
    const matchCount = await getMatchCount();

    const { db, users, likes } = await import("../db");
    const { sql } = await import("drizzle-orm");

    const likeCount = await db
      .select({ count: sql<number>`count(*)` })
      .from(likes)
      .then((r) => Number(r[0]?.count ?? 0));

    await ctx.reply(
      `📊 <b>Bot Statistics</b>\n\n` +
        `👥 Total Users: <b>${userCount}</b>\n` +
        `💕 Total Matches: <b>${matchCount}</b>\n` +
        `❤️ Total Likes: <b>${likeCount}</b>\n\n` +
        `<i>Updated: ${new Date().toLocaleString("en-IN")}</i>`,
      { parse_mode: "HTML", reply_markup: adminPanelKeyboard() }
    );
  });

  // ─── Pending Reports ──────────────────────────────────────────────────────
  bot.callbackQuery("admin_reports", async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!ADMIN_IDS.includes(ctx.from.id)) return;

    const reports = await getPendingReports();
    if (reports.length === 0) {
      return ctx.reply("✅ No pending reports!", { reply_markup: adminPanelKeyboard() });
    }

    await ctx.reply(`🚩 <b>Pending Reports (${reports.length})</b>`, { parse_mode: "HTML" });

    for (const report of reports.slice(0, 5)) {
      const reporter = await findUserById(report.reporterId);
      const reported = await findUserById(report.reportedId);
      await ctx.reply(
        `🚩 Report #${report.id}\n` +
          `📌 Category: ${report.category}\n` +
          `👤 Reporter: ${reporter?.name ?? "Unknown"} (${reporter?.telegramId})\n` +
          `🎯 Reported: ${reported?.name ?? "Unknown"} (${reported?.telegramId})\n` +
          `📝 ${report.description ?? "No details"}\n\n` +
          `Actions:\n/ban_${report.reportedId} <reason>\n/shadow_${report.reportedId}`
      );
    }
  });

  // ─── Shadow Ban ───────────────────────────────────────────────────────────
  bot.callbackQuery("admin_shadow", async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!ADMIN_IDS.includes(ctx.from.id)) return;
    await ctx.reply("Send: /shadow_<userId>\nExample: /shadow_42");
  });

  bot.hears(/^\/shadow_(\d+)$/, async (ctx) => {
    if (!ADMIN_IDS.includes(ctx.from!.id)) return;
    const userId = parseInt(ctx.match[1]);
    await shadowBanUser(userId, ctx.from!.id);
    const target = await findUserById(userId);
    await ctx.reply(`✅ User ${userId} (${target?.name ?? "Unknown"}) shadow banned.`);
  });

  // ─── Ban User Input ───────────────────────────────────────────────────────
  bot.callbackQuery("admin_ban", async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!ADMIN_IDS.includes(ctx.from.id)) return;
    await ctx.reply(
      "🔨 <b>Ban User</b>\n\nSend: /ban_<userId> <reason>\nExample: /ban_42 Spam",
      { parse_mode: "HTML" }
    );
  });

  bot.callbackQuery("admin_unban", async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!ADMIN_IDS.includes(ctx.from.id)) return;
    await ctx.reply("✅ <b>Unban User</b>\n\nSend: /unban_<userId>\nExample: /unban_42", {
      parse_mode: "HTML",
    });
  });

  // ─── Broadcast ────────────────────────────────────────────────────────────
  bot.hears(/^\/broadcast (.+)$/, async (ctx) => {
    if (!ADMIN_IDS.includes(ctx.from!.id)) return;
    const message = ctx.match[1];

    const { db, users } = await import("../db");
    const { eq } = await import("drizzle-orm");

    const allUsers = await db
      .select({ telegramId: users.telegramId })
      .from(users)
      .where(eq(users.registrationFinished, true));

    let sent = 0;
    let failed = 0;

    for (const u of allUsers) {
      try {
        await ctx.api.sendMessage(u.telegramId, `📢 <b>Announcement</b>\n\n${message}`, {
          parse_mode: "HTML",
        });
        sent++;
      } catch {
        failed++;
      }
      // Small delay to avoid rate limits
      await new Promise((r) => setTimeout(r, 50));
    }

    await ctx.reply(`✅ Broadcast complete!\n✅ Sent: ${sent}\n❌ Failed: ${failed}`);
  });
}
