import { Bot, InlineKeyboard } from "grammy";
import type { BotContext } from "../types";
import { findUserByTelegramId, updateUser, updateUserStatus } from "../db";
import {
  settingsKeyboard,
  filtersKeyboard,
  distanceKeyboard,
  statusKeyboard,
} from "../keyboards";
import { DISTANCE_OPTIONS } from "../constants";

export function registerSettingsHandlers(bot: Bot<BotContext>) {
  // ─── Settings Menu ────────────────────────────────────────────────────────
  bot.hears(["⚙️ Settings", "/settings"], async (ctx) => {
    const user = await findUserByTelegramId(ctx.from!.id);
    if (!user) return ctx.reply("❌ Not registered.");
    await ctx.reply("⚙️ <b>Settings</b>", {
      parse_mode: "HTML",
      reply_markup: settingsKeyboard(),
    });
  });

  bot.callbackQuery("settings_back", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("⚙️ <b>Settings</b>", {
      parse_mode: "HTML",
      reply_markup: settingsKeyboard(),
    });
  });

  // ─── Filters ─────────────────────────────────────────────────────────────
  bot.callbackQuery("settings_filters", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;

    const distStr = `${user.filterDistance ?? 50} km`;
    const ageStr = `${user.filterMinAge ?? 18}–${user.filterMaxAge ?? 50}`;
    const genderStr = user.filterGender ? user.filterGender : "Any";

    await ctx.reply(
      `🔍 <b>Match Filters</b>\n\n🎂 Age: <b>${ageStr}</b>\n⚧ Gender: <b>${genderStr}</b>\n📍 Distance: <b>${distStr}</b>\n✅ Verified: <b>${user.filterVerifiedOnly ? "Yes" : "No"}</b>\n🟢 Online: <b>${user.filterOnlineOnly ? "Yes" : "No"}</b>`,
      { parse_mode: "HTML", reply_markup: filtersKeyboard() }
    );
  });

  // ─── Age Filter ───────────────────────────────────────────────────────────
  bot.callbackQuery("filter_age", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;

    ctx.session.step = "filter_age";
    await ctx.reply(
      `🎂 <b>Age Range Filter</b>\n\nCurrent: ${user.filterMinAge ?? 18}–${user.filterMaxAge ?? 50}\n\nEnter new range (format: MIN-MAX)\nExample: <code>20-35</code>`,
      { parse_mode: "HTML" }
    );
  });

  // ─── Gender Filter ────────────────────────────────────────────────────────
  bot.callbackQuery("filter_gender", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("⚧ <b>Gender Filter</b>", {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard()
        .text("👨 Male", "fg:male")
        .text("👩 Female", "fg:female")
        .text("🌈 Other", "fg:other")
        .row()
        .text("🌍 Any", "fg:any")
        .row()
        .text("« Back", "settings_filters"),
    });
  });

  bot.callbackQuery(/^fg:(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const val = ctx.match[1];
if (val === "any") {
  await updateUser(user.id, { filterGender: null as unknown as "male" | "female" | "non_binary" | "gay" | "lesbian" | "couple" });
} else {
  await updateUser(user.id, {
    filterGender: val as "male" | "female" | "non_binary" | "gay" | "lesbian" | "couple",
  });
}
    await ctx.reply(`✅ Gender filter set to: <b>${val}</b>`, {
      parse_mode: "HTML",
      reply_markup: filtersKeyboard(),
    });
  });

  // ─── Distance Filter ──────────────────────────────────────────────────────
  bot.callbackQuery("filter_distance", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    if (!user.latitude) {
      return ctx.reply(
        "📍 Please share your location first!\n\n⚙️ Settings → 📍 Update Location",
        { reply_markup: filtersKeyboard() }
      );
    }
    await ctx.reply("📍 <b>Distance Filter</b>\n\nSelect max distance:", {
      parse_mode: "HTML",
      reply_markup: distanceKeyboard(),
    });
  });

  bot.callbackQuery(/^dist:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const dist = parseInt(ctx.match[1]);
    await updateUser(user.id, { filterDistance: dist });
    await ctx.reply(`✅ Distance filter set to <b>${dist} km</b>`, {
      parse_mode: "HTML",
      reply_markup: filtersKeyboard(),
    });
  });

  // ─── Verified / Online filters ────────────────────────────────────────────
  bot.callbackQuery("filter_verified", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const newVal = !user.filterVerifiedOnly;
    await updateUser(user.id, { filterVerifiedOnly: newVal });
    await ctx.reply(`✅ Verified only: <b>${newVal ? "ON" : "OFF"}</b>`, {
      parse_mode: "HTML",
      reply_markup: filtersKeyboard(),
    });
  });

  bot.callbackQuery("filter_online", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const newVal = !user.filterOnlineOnly;
    await updateUser(user.id, { filterOnlineOnly: newVal });
    await ctx.reply(`✅ Online only: <b>${newVal ? "ON" : "OFF"}</b>`, {
      parse_mode: "HTML",
      reply_markup: filtersKeyboard(),
    });
  });

  // ─── Location ────────────────────────────────────────────────────────────
  bot.callbackQuery("settings_location", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      "📍 <b>Share your location</b>\n\nUse the button below to share your GPS location for nearby matching:",
      {
        parse_mode: "HTML",
        reply_markup: {
          keyboard: [
            [{ text: "📍 Share Location", request_location: true }],
            [{ text: "❌ Cancel" }],
          ],
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      }
    );
  });

  bot.on("message:location", async (ctx) => {
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const { latitude, longitude } = ctx.message.location;
    await updateUser(user.id, {
      latitude: latitude.toString(),
      longitude: longitude.toString(),
      locationUpdatedAt: new Date(),
    });
    await ctx.reply(
      "✅ <b>Location updated!</b>\n\nYou can now use nearby search and distance filters.",
      { parse_mode: "HTML", reply_markup: settingsKeyboard() }
    );
  });

  // ─── Status ───────────────────────────────────────────────────────────────
  bot.callbackQuery("settings_status", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("🟢 <b>Set your status:</b>", {
      parse_mode: "HTML",
      reply_markup: statusKeyboard(),
    });
  });

  bot.callbackQuery(/^status:(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const status = ctx.match[1] as "online" | "offline" | "busy" | "invisible";
    await updateUserStatus(ctx.from.id, status);
    const labels: Record<string, string> = {
      online: "🟢 Online",
      offline: "🔘 Offline",
      busy: "🔴 Busy",
      invisible: "🥷 Invisible",
    };
    await ctx.reply(`✅ Status set to <b>${labels[status]}</b>`, {
      parse_mode: "HTML",
      reply_markup: settingsKeyboard(),
    });
  });

  // ─── Incognito ────────────────────────────────────────────────────────────
  bot.callbackQuery("settings_incognito", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const newVal = !user.isIncognito;
    await updateUser(user.id, { isIncognito: newVal });
    await ctx.reply(
      newVal
        ? "🥷 <b>Incognito Mode ON</b>\n\nYou can browse profiles without them knowing."
        : "👁️ <b>Incognito Mode OFF</b>\n\nYou're now visible when browsing.",
      { parse_mode: "HTML", reply_markup: settingsKeyboard() }
    );
  });

  // ─── Delete Account ───────────────────────────────────────────────────────
  bot.callbackQuery("settings_delete", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      "⚠️ <b>Delete Account</b>\n\nAre you sure? This cannot be undone!\nAll your data will be permanently deleted.",
      {
        parse_mode: "HTML",
        reply_markup: new InlineKeyboard()
          .text("🗑️ Yes, Delete", "confirm_delete")
          .text("❌ No, Keep", "settings_back"),
      }
    );
  });

  bot.callbackQuery("confirm_delete", async (ctx) => {
    await ctx.answerCallbackQuery("🗑️ Deleted");
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const { db, users } = await import("../db");
    const { eq: drizzleEq } = await import("drizzle-orm");
    await db.delete(users).where(drizzleEq(users.id, user.id));
    await ctx.reply(
      "👋 <b>Account Deleted</b>\n\nYour data has been permanently deleted. Use /start to create a new account.",
      { parse_mode: "HTML", reply_markup: { remove_keyboard: true } }
    );
  });

  // ─── Handle age range text input ─────────────────────────────────────────
  bot.on("message:text", async (ctx, next) => {
    if (ctx.session.step === "filter_age") {
      const match = ctx.message.text.match(/^(\d+)[–\-](\d+)$/);
      if (match) {
        const min = parseInt(match[1]);
        const max = parseInt(match[2]);
        if (min >= 18 && max <= 80 && min <= max) {
          const user = await findUserByTelegramId(ctx.from.id);
          if (user) {
            await updateUser(user.id, { filterMinAge: min, filterMaxAge: max });
            ctx.session.step = undefined;
            await ctx.reply(`✅ Age filter: <b>${min}–${max}</b>`, {
              parse_mode: "HTML",
              reply_markup: filtersKeyboard(),
            });
            return;
          }
        }
      }
      await ctx.reply("❌ Invalid format. Use MIN-MAX (e.g., 20-35):");
      return;
    }
    return next();
  });
}
