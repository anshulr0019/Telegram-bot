import { Conversation } from "@grammyjs/conversations";
import type { BotContext } from "../types";
import { findUserByTelegramId, updateUser } from "../db";
import { mainMenuKeyboard } from "../keyboards";
import { ADMIN_IDS } from "../constants";

export async function verifySelfie(
  conversation: Conversation<BotContext, BotContext>,
  ctx: BotContext
) {
  const telegramId = ctx.from!.id;
  const user = await conversation.external(() => findUserByTelegramId(telegramId));
  if (!user) return ctx.reply("❌ Not registered.");

  if (user.photoVerified) {
    return ctx.reply("✅ You are already photo verified!", { reply_markup: mainMenuKeyboard() });
  }

  await ctx.reply(
    "📸 <b>Selfie Verification</b>\n\nPlease send a selfie with:\n1. ✋ Hold up a peace sign\n2. 😊 Clear face visible\n3. 💡 Good lighting\n\nThis will be reviewed by our team.",
    { parse_mode: "HTML" }
  );

  let selfieFileId = "";
  while (!selfieFileId) {
    const sc = await conversation.wait();
    if (sc.message?.photo) {
      selfieFileId = sc.message.photo.at(-1)!.file_id;
    } else {
      await ctx.reply("❌ Please send a photo:");
    }
  }

  await conversation.external(async () => {
    await updateUser(user.id, {
      selfieFileId,
      verificationStatus: "pending",
    });

    // Notify admins
    for (const adminId of ADMIN_IDS) {
      try {
        await ctx.api.sendPhoto(adminId, selfieFileId, {
          caption: `🔍 <b>Selfie Verification Request</b>\n\n👤 ${user.name}, ${user.age}\n🆔 TG: ${user.telegramId}\n📊 User ID: ${user.id}`,
          parse_mode: "HTML",
        });
        await ctx.api.sendMessage(
          adminId,
          `Approve or reject:\n/approve_${user.id}\n/reject_${user.id}`
        );
      } catch {}
    }
  });

  await ctx.reply(
    "✅ <b>Selfie submitted!</b>\n\nOur team will review it within 24 hours.\nYou'll be notified once verified. ✅",
    { parse_mode: "HTML", reply_markup: mainMenuKeyboard() }
  );
}
