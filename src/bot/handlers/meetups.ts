import { Bot, InlineKeyboard } from "grammy";
import type { BotContext } from "../types";
import {
  findUserByTelegramId,
  getMeetupsInCity,
  joinMeetup,
  getMeetupParticipantCount,
  findUserById,
} from "../db";
import { meetupMainKeyboard } from "../keyboards";
import { meetupCard } from "../utils";

export function registerMeetupHandlers(bot: Bot<BotContext>) {
  // ─── Meetup Main Menu ─────────────────────────────────────────────────────
  bot.hears(["🎉 Meetups", "/meetups"], async (ctx) => {
    await ctx.reply("🎉 <b>Meetups</b>\n\nConnect with people IRL!", {
      parse_mode: "HTML",
      reply_markup: meetupMainKeyboard(),
    });
  });

  // ─── Create Meetup ────────────────────────────────────────────────────────
  bot.callbackQuery("meetup_create", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.conversation.enter("createMeetup");
  });

  // ─── Browse Nearby Meetups ────────────────────────────────────────────────
  bot.callbackQuery("meetup_browse", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;

    const city = user.city ?? "";
    if (!city) {
      return ctx.reply("❌ Please set your city first in your profile.");
    }

    const meetupsList = await getMeetupsInCity(city);
    if (meetupsList.length === 0) {
      return ctx.reply(
        `😕 No active meetups in <b>${city}</b> right now.\n\nBe the first to create one! 🎉`,
        { parse_mode: "HTML", reply_markup: meetupMainKeyboard() }
      );
    }

    await ctx.reply(
      `📋 <b>Meetups in ${city}</b> (${meetupsList.length} found)`,
      { parse_mode: "HTML" }
    );

    for (const meetup of meetupsList) {
      const count = await getMeetupParticipantCount(meetup.id);
      const card = meetupCard(meetup) + `\n👥 Participants: ${count}/${meetup.maxParticipants}`;
      const kb = new InlineKeyboard()
        .text("✅ Join", `join_meetup:${meetup.id}`)
        .text("ℹ️ Info", `meetup_info:${meetup.id}`);

      await ctx.reply(card, { parse_mode: "HTML", reply_markup: kb });
    }
  });

  // ─── Join Meetup ──────────────────────────────────────────────────────────
  bot.callbackQuery(/^join_meetup:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const meetupId = parseInt(ctx.match[1]);
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;

    const count = await getMeetupParticipantCount(meetupId);

    // Get meetup details
    const { db, meetups } = await import("../db");
    const { eq: drizzleEq } = await import("drizzle-orm");
    const meetupRows = await db
      .select()
      .from(meetups)
      .where(drizzleEq(meetups.id, meetupId))
      .limit(1);

    if (!meetupRows[0]) return ctx.reply("❌ Meetup not found.");
    const meetup = meetupRows[0];

    if (count >= (meetup.maxParticipants ?? 10)) {
      return ctx.reply("❌ This meetup is full!");
    }

    await joinMeetup(meetupId, user.id);

    // Notify creator
    const creator = await findUserById(meetup.creatorId);
    if (creator) {
      await ctx.api
        .sendMessage(
          creator.telegramId,
          `🎉 <b>${user.name}</b> joined your meetup: <b>${meetup.title || meetup.type}</b>!`,
          { parse_mode: "HTML" }
        )
        .catch(() => {});
    }

    await ctx.reply(
      `✅ <b>Joined!</b>\n\nYou've joined <b>${meetup.title || meetup.type}</b>!\n\n📍 ${meetup.city}\n🕐 ${meetup.meetTime?.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) ?? "TBD"}`,
      { parse_mode: "HTML" }
    );
  });

  // ─── Meetup Info ──────────────────────────────────────────────────────────
  bot.callbackQuery(/^meetup_info:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const meetupId = parseInt(ctx.match[1]);
    const { db, meetups } = await import("../db");
    const { eq: drizzleEq } = await import("drizzle-orm");

    const meetupRows = await db
      .select()
      .from(meetups)
      .where(drizzleEq(meetups.id, meetupId))
      .limit(1);

    if (!meetupRows[0]) return ctx.reply("❌ Meetup not found.");
    const meetup = meetupRows[0];
    const count = await getMeetupParticipantCount(meetupId);
    const creator = await findUserById(meetup.creatorId);

    let card = meetupCard(meetup);
    card += `\n👥 ${count}/${meetup.maxParticipants} participants`;
    card += `\n👤 Organizer: ${creator?.name ?? "Unknown"}`;

    await ctx.reply(card, { parse_mode: "HTML" });
  });

  // ─── My Meetups ───────────────────────────────────────────────────────────
  bot.callbackQuery("meetup_mine", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;

    const { db, meetups } = await import("../db");
    const { eq: drizzleEq } = await import("drizzle-orm");

    const myMeetups = await db
      .select()
      .from(meetups)
      .where(drizzleEq(meetups.creatorId, user.id));

    if (myMeetups.length === 0) {
      return ctx.reply("📅 You haven't created any meetups yet.", {
        reply_markup: meetupMainKeyboard(),
      });
    }

    await ctx.reply(`📅 <b>Your Meetups (${myMeetups.length})</b>`, {
      parse_mode: "HTML",
    });
    for (const m of myMeetups) {
      const count = await getMeetupParticipantCount(m.id);
      const card = meetupCard(m) + `\n👥 ${count}/${m.maxParticipants}`;
      await ctx.reply(card, {
        parse_mode: "HTML",
        reply_markup: new InlineKeyboard()
          .text("🗑️ Cancel Meetup", `cancel_meetup:${m.id}`),
      });
    }
  });

  // ─── Cancel Meetup ────────────────────────────────────────────────────────
  bot.callbackQuery(/^cancel_meetup:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery("🗑️ Cancelled");
    const meetupId = parseInt(ctx.match[1]);
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;

    const { db, meetups } = await import("../db");
    const { eq: drizzleEq, and } = await import("drizzle-orm");

    await db
      .delete(meetups)
      .where(
        and(
          drizzleEq(meetups.id, meetupId),
          drizzleEq(meetups.creatorId, user.id)
        )
      );

    await ctx.reply("✅ Meetup cancelled.", { reply_markup: meetupMainKeyboard() });
  });
}
