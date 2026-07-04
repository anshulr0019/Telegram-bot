import { Conversation } from "@grammyjs/conversations";
import { Keyboard } from "grammy";
import type { BotContext } from "../types";
import { findUserByTelegramId, createMeetup } from "../db";
import { meetupTypeKeyboard } from "../keyboards";
import { MEETUP_TYPES } from "../constants";

export async function createMeetupConversation(
  conversation: Conversation<BotContext, BotContext>,
  ctx: BotContext
) {
  const telegramId = ctx.from!.id;
  const user = await conversation.external(() => findUserByTelegramId(telegramId));
  if (!user) return ctx.reply("❌ Please register first with /start");

  await ctx.reply(
    "🎉 <b>Create a Meetup</b>\n\nSelect meetup type:",
    { parse_mode: "HTML", reply_markup: meetupTypeKeyboard() }
  );

  // Step 1: Type
  let meetupType = "";
  while (!meetupType) {
    const tc = await conversation.waitFor("callback_query:data");
    const data = tc.callbackQuery.data;
    if (data.startsWith("mtype:")) {
      const idx = parseInt(data.split(":")[1]);
      const raw = MEETUP_TYPES[idx];
      if (raw) {
        // Strip emoji prefix, get clean type name
        const cleanType = raw.replace(/^[^ ]+ /, "");
        meetupType = cleanType;
        await tc.answerCallbackQuery(`Selected: ${raw}`);
      }
    }
  }

  // Step 2: Title
  await ctx.reply("📝 Give your meetup a <b>title</b>:", {
    parse_mode: "HTML",
    reply_markup: { remove_keyboard: true },
  });
  let title = "";
  while (!title || title.length < 3 || title.length > 100) {
    const tc = await conversation.waitFor("message:text");
    title = tc.message.text.trim();
    if (!title || title.length < 3 || title.length > 100)
      await ctx.reply("❌ Title must be 3–100 characters:");
  }

  // Step 3: Description
  const skipKb = new Keyboard().text("⏭️ Skip").oneTime().resized();
  await ctx.reply("📖 Add a <b>description</b> (or skip):", {
    parse_mode: "HTML",
    reply_markup: skipKb,
  });
  let description: string | undefined;
  {
    const dc = await conversation.waitFor("message:text");
    const val = dc.message.text.trim();
    if (val !== "⏭️ Skip" && val !== "Skip") description = val;
  }

  // Step 4: City
  await ctx.reply(`📍 <b>City</b> for the meetup?\n(Press skip to use your city: ${user.city})`, {
    parse_mode: "HTML",
    reply_markup: skipKb,
  });
  let city = user.city ?? "";
  {
    const cc = await conversation.waitFor("message:text");
    const val = cc.message.text.trim();
    if (val !== "⏭️ Skip" && val !== "Skip" && val.length >= 2) city = val;
  }

  // Step 5: Time
  await ctx.reply(
    "🕐 When? Enter date & time:\n<i>Format: DD/MM/YYYY HH:MM (24h)\nExample: 25/12/2024 18:00</i>",
    { parse_mode: "HTML", reply_markup: { remove_keyboard: true } }
  );
  let meetTime: Date | undefined;
  while (!meetTime) {
    const mc = await conversation.waitFor("message:text");
    const val = mc.message.text.trim();
    // Parse DD/MM/YYYY HH:MM
    const match = val.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})$/);
    if (match) {
      const d = new Date(
        parseInt(match[3]),
        parseInt(match[2]) - 1,
        parseInt(match[1]),
        parseInt(match[4]),
        parseInt(match[5])
      );
      if (!isNaN(d.getTime()) && d > new Date()) {
        meetTime = d;
      } else {
        await ctx.reply("❌ Invalid or past date. Format: DD/MM/YYYY HH:MM");
      }
    } else {
      await ctx.reply("❌ Invalid format. Use DD/MM/YYYY HH:MM\nExample: 25/12/2024 18:00");
    }
  }

  // Expiry = meetTime + 24h
  const expiresAt = new Date(meetTime.getTime() + 24 * 3600 * 1000);

  // Save
  const meetup = await conversation.external(() =>
    createMeetup({
      creatorId: user.id,
      type: meetupType as
        | "Coffee"
        | "Bike Ride"
        | "Car Meet"
        | "Study"
        | "Coding"
        | "Gym"
        | "Cricket"
        | "Football"
        | "Weekend",
      title,
      description,
      city,
      meetTime,
      expiresAt,
      maxParticipants: 10,
    })
  );

  await ctx.reply(
    `✅ <b>Meetup Created!</b>\n\n🎉 <b>${title}</b>\n📌 ${meetupType}\n📍 ${city}\n🕐 ${meetTime.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}\n\n<i>ID: #${meetup.id}</i>`,
    { parse_mode: "HTML" }
  );
}
