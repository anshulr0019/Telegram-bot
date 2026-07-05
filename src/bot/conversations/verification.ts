import { Conversation } from "@grammyjs/conversations";
import { InlineKeyboard } from "grammy";
import type { BotContext } from "../types";
import { findUserByTelegramId, updateUser } from "../db";
import { mainMenuKeyboard } from "../keyboards";
import { ADMIN_IDS } from "../constants";

/**
 * verifySelfie conversation
 *
 * What changed vs the old version:
 *   • Admin receives an INLINE KEYBOARD (✅ Approve / ❌ Reject) on the
 *     forwarded selfie — no need to type /approve_ID manually.
 *   • Both approve and reject buttons trigger a message back to the user.
 *   • The conversation correctly waits for a photo (not a text step).
 *   • The duplicate photo handler in commands.ts (verify_selfie step) is
 *     superseded by this conversation — make sure the step-based handler
 *     in commands.ts is removed or guarded so it doesn't intercept.
 */
export async function verifySelfie(
  conversation: Conversation<BotContext, BotContext>,
  ctx: BotContext
) {
  const telegramId = ctx.from!.id;
  const user = await conversation.external(() => findUserByTelegramId(telegramId));
  if (!user) return ctx.reply("❌ Not registered. Use /start to register.");

  if (user.photoVerified) {
    return ctx.reply(
      "✅ You are already photo-verified! Your verified badge is visible to others.",
      { reply_markup: mainMenuKeyboard() }
    );
  }

  if (user.verificationStatus === "pending") {
    return ctx.reply(
      "⏳ Your selfie is already under review.\n\nOur team will get back to you within 24 hours. Please wait!",
      { reply_markup: mainMenuKeyboard() }
    );
  }

  await ctx.reply(
    "📸 <b>Selfie Verification</b>\n\n" +
      "To verify your identity, send a selfie that shows:\n\n" +
      "  ✋ Hold up a <b>peace sign</b> (V with fingers)\n" +
      "  😊 Your <b>face clearly visible</b>\n" +
      "  💡 <b>Good lighting</b> — no dark or blurry photos\n\n" +
      "<i>Your selfie is only seen by our admins and is never shared publicly.</i>",
    { parse_mode: "HTML" }
  );

  // Wait for a photo (loop until we get one)
  let selfieFileId = "";
  while (!selfieFileId) {
    const sc = await conversation.wait();
    if (sc.message?.photo) {
      selfieFileId = sc.message.photo.at(-1)!.file_id;
    } else if (sc.message?.text === "❌ Cancel" || sc.message?.text === "/cancel") {
      await ctx.reply("❌ Verification cancelled.", { reply_markup: mainMenuKeyboard() });
      return;
    } else {
      await ctx.reply(
        "❌ Please send a <b>photo</b> (selfie), not text or other media.",
        { parse_mode: "HTML" }
      );
    }
  }

  // Save pending status
  await conversation.external(async () => {
    await updateUser(user.id, {
      selfieFileId,
      verificationStatus: "pending",
    });
  });

  // ── Notify every admin with an inline Approve / Reject keyboard ───────────
  const adminKb = new InlineKeyboard()
    .text("✅ Approve", `admin_approve:${user.id}`)
    .text("❌ Reject",  `admin_reject:${user.id}`);

  const adminCaption =
    `🔍 <b>Selfie Verification Request</b>\n\n` +
    `👤 <b>Name:</b> ${user.name}\n` +
    `🎂 <b>Age:</b> ${user.age}\n` +
    `⚧ <b>Gender:</b> ${user.gender ?? "—"}\n` +
    `📍 <b>City:</b> ${user.city ?? "—"}\n` +
    `🆔 <b>User ID:</b> ${user.id}\n` +
    `📲 <b>Telegram ID:</b> ${user.telegramId}\n` +
    (user.username ? `🔗 @${user.username}\n` : "") +
    `\n<i>Tap Approve or Reject below:</i>`;

  await conversation.external(async () => {
    for (const adminId of ADMIN_IDS) {
      try {
        await ctx.api.sendPhoto(adminId, selfieFileId, {
          caption: adminCaption,
          parse_mode: "HTML",
          reply_markup: adminKb,
        });
      } catch (err) {
        console.error(`Failed to notify admin ${adminId}:`, err);
      }
    }
  });

  await ctx.reply(
    "✅ <b>Selfie submitted!</b>\n\n" +
      "Our team will review it within <b>24 hours</b>.\n" +
      "You'll get a notification once it's approved or if we need a better photo. ✅",
    { parse_mode: "HTML", reply_markup: mainMenuKeyboard() }
  );
}
