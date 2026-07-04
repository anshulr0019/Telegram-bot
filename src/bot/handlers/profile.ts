import { Bot, InlineKeyboard } from "grammy";
import type { BotContext } from "../types";
import {
  findUserByTelegramId,
  updateUser,
  calcCompletion,
} from "../db";
import {
  myProfileKeyboard,
  editProfileKeyboard,
  photoManageKeyboard,
  mainMenuKeyboard,
  verificationKeyboard,
} from "../keyboards";
import { profileCard, getPrimaryPhoto, progressBar } from "../utils";

export function registerProfileHandlers(bot: Bot<BotContext>) {
  // ─── My Profile ───────────────────────────────────────────────────────────
  bot.hears(["👤 My Profile", "/myprofile", "/profile", "/me"], async (ctx) => {
    const user = await findUserByTelegramId(ctx.from!.id);
    if (!user) return ctx.reply("❌ Not registered. Use /start");
    if (!user.registrationFinished) return ctx.conversation.enter("registration");

    const photos = (user.photos as { fileId: string; isPrimary: boolean }[]) ?? [];
    const caption = profileCard(user, true);
    const kb = myProfileKeyboard();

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
  });

  // ─── Edit Profile ─────────────────────────────────────────────────────────
  bot.callbackQuery("edit_profile", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("✏️ <b>Edit Profile</b>\n\nWhat would you like to update?", {
      parse_mode: "HTML",
      reply_markup: editProfileKeyboard(),
    });
  });

  // ─── Edit Field Callbacks ─────────────────────────────────────────────────
  const editFields = [
    "name", "age", "city", "state", "occupation", "college",
    "bio", "languages", "height", "rel_status", "interests"
  ];

  for (const field of editFields) {
    bot.callbackQuery(`edit:${field}`, async (ctx) => {
      await ctx.answerCallbackQuery();
      ctx.session.editField = field;
      await ctx.conversation.enter("editProfile");
    });
  }

  bot.callbackQuery("edit_done", async (ctx) => {
    await ctx.answerCallbackQuery("✅ Done!");
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const caption = profileCard(user, true);
    await ctx.reply(caption, {
      parse_mode: "HTML",
      reply_markup: myProfileKeyboard(),
    });
  });

  // ─── Profile Completion ───────────────────────────────────────────────────
  bot.callbackQuery("profile_completion", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;

    const pct = calcCompletion(user);
    const bar = progressBar(pct);
    const photos = (user.photos as { fileId: string }[]) ?? [];
    const interests = (user.interests as string[]) ?? [];

    let msg = `📊 <b>Profile Completion: ${pct}%</b>\n${bar}\n\n`;
    msg += `${user.name ? "✅" : "❌"} Name\n`;
    msg += `${user.age ? "✅" : "❌"} Age\n`;
    msg += `${user.gender ? "✅" : "❌"} Gender\n`;
    msg += `${user.city ? "✅" : "❌"} City\n`;
    msg += `${user.state ? "✅" : "❌"} State\n`;
    msg += `${user.bio ? "✅" : "❌"} Bio\n`;
    msg += `${user.occupation ? "✅" : "❌"} Occupation\n`;
    msg += `${interests.length > 0 ? "✅" : "❌"} Interests\n`;
    msg += `${photos.length > 0 ? "✅" : "❌"} Photos (${photos.length}/4)\n`;
    msg += `${user.voiceIntroFileId ? "✅" : "❌"} Voice Intro\n`;
    msg += `${user.videoIntroFileId ? "✅" : "❌"} Video Intro\n`;
    msg += `${user.phoneVerified ? "✅" : "❌"} Phone Verified\n`;
    msg += `${user.photoVerified ? "✅" : "❌"} Photo Verified\n`;

    if (pct < 100) {
      msg += `\n💡 <i>Complete your profile to get more matches!</i>`;
    } else {
      msg += `\n🏆 <b>Profile 100% complete!</b>`;
    }

    await ctx.reply(msg, { parse_mode: "HTML" });
  });

  // ─── Manage Photos ────────────────────────────────────────────────────────
  bot.callbackQuery("manage_photos", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const photos = (user.photos as { fileId: string; isPrimary: boolean; uploadedAt: string }[]) ?? [];

    let msg = `📸 <b>Photo Gallery</b> (${photos.length}/4)\n\n`;
    if (photos.length === 0) msg += "No photos yet. Add your first photo!";

    await ctx.reply(msg, {
      parse_mode: "HTML",
      reply_markup: photoManageKeyboard(photos.length),
    });
  });

  // ─── Add Photo ────────────────────────────────────────────────────────────
  bot.callbackQuery("photo_add", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const photos = (user.photos as { fileId: string; isPrimary: boolean; uploadedAt: string }[]) ?? [];
    if (photos.length >= 4) return ctx.reply("❌ Maximum 4 photos allowed.");

    ctx.session.step = "adding_photo";
    await ctx.reply("📸 Send your photo:");
  });

  // ─── Delete Photo ─────────────────────────────────────────────────────────
  bot.callbackQuery("photo_delete", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const photos = (user.photos as { fileId: string; isPrimary: boolean; uploadedAt: string }[]) ?? [];
    if (photos.length === 0) return ctx.reply("No photos to delete.");

    const kb = new InlineKeyboard();
    photos.forEach((_, i) => {
      kb.text(`Photo ${i + 1}`, `delete_photo:${i}`);
    });
    kb.row().text("« Cancel", "manage_photos");
    await ctx.reply("Which photo to delete?", { reply_markup: kb });
  });

  bot.callbackQuery(/^delete_photo:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery("🗑️ Deleted!");
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const idx = parseInt(ctx.match[1]);
    const photos = (user.photos as { fileId: string; isPrimary: boolean; uploadedAt: string }[]) ?? [];
    photos.splice(idx, 1);
    // Ensure primary
    if (photos.length > 0 && !photos.some((p) => p.isPrimary)) {
      photos[0].isPrimary = true;
    }
    await updateUser(user.id, { photos });
    await ctx.reply(`✅ Photo ${idx + 1} deleted!`, {
      reply_markup: photoManageKeyboard(photos.length),
    });
  });

  // ─── Set Primary Photo ────────────────────────────────────────────────────
  bot.callbackQuery("photo_primary", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const photos = (user.photos as { fileId: string; isPrimary: boolean; uploadedAt: string }[]) ?? [];

    const kb = new InlineKeyboard();
    photos.forEach((_, i) => {
      kb.text(`Photo ${i + 1}`, `set_primary:${i}`);
    });
    kb.row().text("« Cancel", "manage_photos");
    await ctx.reply("Which photo to set as primary?", { reply_markup: kb });
  });

  bot.callbackQuery(/^set_primary:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery("⭐ Set as primary!");
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const idx = parseInt(ctx.match[1]);
    const photos = (user.photos as { fileId: string; isPrimary: boolean; uploadedAt: string }[]) ?? [];
    photos.forEach((p, i) => { p.isPrimary = i === idx; });
    await updateUser(user.id, { photos });
    await ctx.reply(`✅ Photo ${idx + 1} is now your primary photo!`, {
      reply_markup: photoManageKeyboard(photos.length),
    });
  });

  // ─── Reorder Photos ───────────────────────────────────────────────────────
  bot.callbackQuery("photo_reorder", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const photos = (user.photos as { fileId: string; isPrimary: boolean; uploadedAt: string }[]) ?? [];
    if (photos.length < 2) return ctx.reply("Need at least 2 photos to reorder.");

    await ctx.reply(
      "🔄 To reorder, select the photo to move, then its new position.\n\nWhich photo to move?",
      {
        reply_markup: new InlineKeyboard()
          .text("Photo 1 → Front", "reorder:0:0")
          .text("Photo 2 → Front", "reorder:1:0")
          .row()
          .text("« Cancel", "manage_photos"),
      }
    );
  });

  bot.callbackQuery(/^reorder:(\d+):(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery("🔄 Reordered!");
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const from = parseInt(ctx.match[1]);
    const to = parseInt(ctx.match[2]);
    const photos = (user.photos as { fileId: string; isPrimary: boolean; uploadedAt: string }[]) ?? [];
    if (from < photos.length && to < photos.length) {
      const [moved] = photos.splice(from, 1);
      photos.splice(to, 0, moved);
      photos.forEach((p, i) => { p.isPrimary = i === 0; });
      await updateUser(user.id, { photos });
    }
    await ctx.reply("✅ Photos reordered!", { reply_markup: photoManageKeyboard(photos.length) });
  });

  // ─── Back to Profile ──────────────────────────────────────────────────────
  bot.callbackQuery("back_profile", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const photos = (user.photos as { fileId: string; isPrimary: boolean }[]) ?? [];
    const caption = profileCard(user, true);
    const primaryPhoto = getPrimaryPhoto(photos);
    if (primaryPhoto) {
      await ctx.replyWithPhoto(primaryPhoto, {
        caption,
        parse_mode: "HTML",
        reply_markup: myProfileKeyboard(),
      });
    } else {
      await ctx.reply(caption, { parse_mode: "HTML", reply_markup: myProfileKeyboard() });
    }
  });

  // ─── Toggle Hide Profile ──────────────────────────────────────────────────
  bot.callbackQuery("toggle_hide", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await findUserByTelegramId(ctx.from.id);
    if (!user) return;
    const newHidden = !user.isHidden;
    await updateUser(user.id, { isHidden: newHidden });
    await ctx.reply(
      newHidden
        ? "🙈 <b>Profile Hidden</b>\n\nYou won't appear in other people's feeds."
        : "👁️ <b>Profile Visible</b>\n\nYou're now visible to others.",
      { parse_mode: "HTML" }
    );
  });

  // ─── Voice & Video Intro ──────────────────────────────────────────────────
  bot.callbackQuery("edit_voice", async (ctx) => {
    await ctx.answerCallbackQuery();
    ctx.session.step = "add_voice";
    await ctx.reply("🎙️ Send your <b>voice intro</b> (20–30 seconds):", {
      parse_mode: "HTML",
    });
  });

  bot.callbackQuery("edit_video", async (ctx) => {
    await ctx.answerCallbackQuery();
    ctx.session.step = "add_video";
    await ctx.reply("🎥 Send your <b>video intro</b> (10–15 seconds):", {
      parse_mode: "HTML",
    });
  });

  // ─── Verification ─────────────────────────────────────────────────────────
  bot.callbackQuery("settings_verification", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("✅ <b>Verification</b>\n\nGet verified to increase trust and visibility:", {
      parse_mode: "HTML",
      reply_markup: verificationKeyboard(),
    });
  });

  bot.callbackQuery("verify_selfie", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.conversation.enter("verifySelfie");
  });

  bot.callbackQuery("verify_phone", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      "📱 <b>Phone Verification</b>\n\nPhone verification via OTP coming soon!\n\nFor now, get selfie verified ✅",
      { parse_mode: "HTML" }
    );
  });

  // ─── Handle incoming media for step-based flows ───────────────────────────
  bot.on("message:photo", async (ctx) => {
    const step = ctx.session.step;
    if (step === "adding_photo") {
      const user = await findUserByTelegramId(ctx.from.id);
      if (!user) return;
      const photos = (user.photos as { fileId: string; isPrimary: boolean; uploadedAt: string }[]) ?? [];
      if (photos.length >= 4) return ctx.reply("❌ Maximum 4 photos allowed.");
      const fileId = ctx.message.photo.at(-1)!.file_id;
      photos.push({ fileId, isPrimary: photos.length === 0, uploadedAt: new Date().toISOString() });
      await updateUser(user.id, { photos });
      ctx.session.step = undefined;
      await ctx.reply(`✅ Photo added! (${photos.length}/4)`, {
        reply_markup: photoManageKeyboard(photos.length),
      });
    }
  });

  bot.on("message:voice", async (ctx) => {
    const step = ctx.session.step;
    if (step === "add_voice") {
      const user = await findUserByTelegramId(ctx.from.id);
      if (!user) return;
      await updateUser(user.id, { voiceIntroFileId: ctx.message.voice.file_id });
      ctx.session.step = undefined;
      await ctx.reply("✅ Voice intro updated!", { reply_markup: myProfileKeyboard() });
    }
  });

  bot.on("message:video", async (ctx) => {
    const step = ctx.session.step;
    if (step === "add_video") {
      const user = await findUserByTelegramId(ctx.from.id);
      if (!user) return;
      await updateUser(user.id, { videoIntroFileId: ctx.message.video.file_id });
      ctx.session.step = undefined;
      await ctx.reply("✅ Video intro updated!", { reply_markup: myProfileKeyboard() });
    }
  });
}
