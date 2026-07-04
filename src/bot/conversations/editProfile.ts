import { Conversation } from "@grammyjs/conversations";
import { Keyboard } from "grammy";
import type { BotContext } from "../types";
import { findUserByTelegramId, updateUser } from "../db";
import { interestsKeyboard, mainMenuKeyboard } from "../keyboards";
import { INDIAN_STATES, LANGUAGES, INTERESTS } from "../constants";
import { isValidAge, isValidBio, isValidHeight } from "../utils";

export async function editProfile(
  conversation: Conversation<BotContext, BotContext>,
  ctx: BotContext
) {
  const telegramId = ctx.from!.id;
  const user = await conversation.external(() =>
    findUserByTelegramId(telegramId)
  );
  if (!user) return ctx.reply("❌ Profile not found. Use /start to register.");

  const field = ctx.session.editField ?? "bio";
  const keepKb = new Keyboard().text("⏭️ /keep").oneTime().resized();

  if (field === "name") {
    await ctx.reply(`Current name: <b>${user.name}</b>\nNew name? (or /keep)`, {
      parse_mode: "HTML",
      reply_markup: keepKb,
    });
    const nc = await conversation.waitFor("message:text");
    const val = nc.message.text.trim();
    if (val !== "/keep" && val !== "⏭️ /keep" && val.length >= 2 && val.length <= 50) {
      await conversation.external(() => updateUser(user.id, { name: val }));
      await ctx.reply("✅ Name updated!", { reply_markup: mainMenuKeyboard() });
    } else {
      await ctx.reply("✅ Kept unchanged.", { reply_markup: mainMenuKeyboard() });
    }
    return;
  }

  if (field === "age") {
    await ctx.reply(`Current age: <b>${user.age}</b>\nNew age? (or /keep)`, {
      parse_mode: "HTML",
      reply_markup: keepKb,
    });
    const ac = await conversation.waitFor("message:text");
    const val = ac.message.text.trim();
    const age = parseInt(val);
    if (val !== "/keep" && val !== "⏭️ /keep" && isValidAge(age)) {
      await conversation.external(() => updateUser(user.id, { age }));
      await ctx.reply("✅ Age updated!", { reply_markup: mainMenuKeyboard() });
    } else {
      await ctx.reply("✅ Kept unchanged.", { reply_markup: mainMenuKeyboard() });
    }
    return;
  }

  if (field === "bio") {
    await ctx.reply(
      `Current bio:\n"${user.bio}"\n\nNew bio (10–300 chars)? (or /keep)`,
      { reply_markup: keepKb }
    );
    const bc = await conversation.waitFor("message:text");
    const val = bc.message.text.trim();
    if (val !== "/keep" && val !== "⏭️ /keep" && isValidBio(val)) {
      await conversation.external(() => updateUser(user.id, { bio: val }));
      await ctx.reply("✅ Bio updated!", { reply_markup: mainMenuKeyboard() });
    } else {
      await ctx.reply("✅ Kept unchanged.", { reply_markup: mainMenuKeyboard() });
    }
    return;
  }

  if (field === "occupation") {
    await ctx.reply(
      `Current occupation: <b>${user.occupation}</b>\nNew occupation? (or /keep)`,
      { parse_mode: "HTML", reply_markup: keepKb }
    );
    const oc = await conversation.waitFor("message:text");
    const val = oc.message.text.trim();
    if (val !== "/keep" && val !== "⏭️ /keep" && val.length >= 2) {
      await conversation.external(() => updateUser(user.id, { occupation: val }));
      await ctx.reply("✅ Occupation updated!", { reply_markup: mainMenuKeyboard() });
    } else {
      await ctx.reply("✅ Kept unchanged.", { reply_markup: mainMenuKeyboard() });
    }
    return;
  }

  if (field === "college") {
    await ctx.reply(
      `Current college/company: <b>${user.college ?? "Not set"}</b>\nNew? (or /keep)`,
      { parse_mode: "HTML", reply_markup: keepKb }
    );
    const cc = await conversation.waitFor("message:text");
    const val = cc.message.text.trim();
    if (val !== "/keep" && val !== "⏭️ /keep") {
      await conversation.external(() => updateUser(user.id, { college: val }));
      await ctx.reply("✅ College/Company updated!", { reply_markup: mainMenuKeyboard() });
    } else {
      await ctx.reply("✅ Kept unchanged.", { reply_markup: mainMenuKeyboard() });
    }
    return;
  }

  if (field === "city") {
    await ctx.reply(
      `Current city: <b>${user.city}</b>\nNew city? (or /keep)`,
      { parse_mode: "HTML", reply_markup: keepKb }
    );
    const cc = await conversation.waitFor("message:text");
    const val = cc.message.text.trim();
    if (val !== "/keep" && val !== "⏭️ /keep" && val.length >= 2) {
      await conversation.external(() => updateUser(user.id, { city: val }));
      await ctx.reply("✅ City updated!", { reply_markup: mainMenuKeyboard() });
    } else {
      await ctx.reply("✅ Kept unchanged.", { reply_markup: mainMenuKeyboard() });
    }
    return;
  }

  if (field === "state") {
    const stateKb = new Keyboard();
    INDIAN_STATES.forEach((s, i) => {
      stateKb.text(s);
      if ((i + 1) % 3 === 0) stateKb.row();
    });
    stateKb.oneTime().resized();

    await ctx.reply(
      `Current state: <b>${user.state ?? "Not set"}</b>\nSelect new state:`,
      { parse_mode: "HTML", reply_markup: stateKb }
    );
    const sc = await conversation.waitFor("message:text");
    const val = sc.message.text.trim();
    if (INDIAN_STATES.includes(val)) {
      await conversation.external(() => updateUser(user.id, { state: val }));
      await ctx.reply("✅ State updated!", { reply_markup: mainMenuKeyboard() });
    } else {
      await ctx.reply("✅ Kept unchanged.", { reply_markup: mainMenuKeyboard() });
    }
    return;
  }

  if (field === "languages") {
    const langKb = new Keyboard();
    LANGUAGES.forEach((l, i) => {
      langKb.text(l);
      if ((i + 1) % 3 === 0) langKb.row();
    });
    langKb.row().text("✅ Done").oneTime().resized();

    const current = (user.languages as string[]) ?? [];
    await ctx.reply(
      `Current languages: ${current.join(", ") || "None"}\n\nSelect new languages (one by one), then Done:`,
      { reply_markup: langKb }
    );
    const newLangs: string[] = [];
    while (true) {
      const lc = await conversation.waitFor("message:text");
      const val = lc.message.text.trim();
      if (val === "✅ Done" || val === "Done") break;
      if (LANGUAGES.includes(val) && !newLangs.includes(val)) {
        newLangs.push(val);
        await ctx.reply(`✅ Added: ${val}`, { reply_markup: langKb });
      }
    }
    if (newLangs.length > 0) {
      await conversation.external(() => updateUser(user.id, { languages: newLangs }));
      await ctx.reply("✅ Languages updated!", { reply_markup: mainMenuKeyboard() });
    } else {
      await ctx.reply("✅ Kept unchanged.", { reply_markup: mainMenuKeyboard() });
    }
    return;
  }

  if (field === "height") {
    const skipKb = new Keyboard().text("⏭️ Skip").oneTime().resized();
    await ctx.reply(
      `Current height: <b>${user.height ? user.height + " cm" : "Not set"}</b>\nNew height in cm? (or skip)`,
      { parse_mode: "HTML", reply_markup: skipKb }
    );
    const hc = await conversation.waitFor("message:text");
    const val = hc.message.text.trim();
    const h = parseInt(val);
    if (isValidHeight(h)) {
      await conversation.external(() => updateUser(user.id, { height: h }));
      await ctx.reply("✅ Height updated!", { reply_markup: mainMenuKeyboard() });
    } else {
      await ctx.reply("✅ Kept unchanged.", { reply_markup: mainMenuKeyboard() });
    }
    return;
  }

  if (field === "rel_status") {
    const relKb = new Keyboard()
      .text("💚 Single").text("💑 In Relationship").row()
      .text("💍 Married").text("🔓 Open").row()
      .text("⏭️ Skip").oneTime().resized();

    await ctx.reply("💕 Relationship status?", { reply_markup: relKb });
    const rc = await conversation.waitFor("message:text");
    const val = rc.message.text.toLowerCase().replace(/[^a-z\s]/g, "").trim();
    const map: Record<string, "single" | "in_relationship" | "married" | "divorced" | "widowed" | "complicated" | "open"> = {
      "single": "single",
      "in relationship": "in_relationship",
      "married": "married",
      "open": "open",
    };
    const status = map[val];
    if (status) {
      await conversation.external(() => updateUser(user.id, { relationshipStatus: status }));
      await ctx.reply("✅ Relationship status updated!", { reply_markup: mainMenuKeyboard() });
    } else {
      await ctx.reply("✅ Kept unchanged.", { reply_markup: mainMenuKeyboard() });
    }
    return;
  }

  if (field === "interests") {
    const currentInterests = (user.interests as string[]) ?? [];
    const selectedInterests = [...currentInterests];
    const intMsg = await ctx.reply(
      "🎯 Update your <b>interests</b>:\n<i>Tap to select/deselect, then press Done</i>",
      { parse_mode: "HTML", reply_markup: interestsKeyboard(selectedInterests) }
    );

    while (true) {
      const ic = await conversation.waitFor("callback_query:data");
      const data = ic.callbackQuery.data;
      if (data === "interests_done") {
        await ic.answerCallbackQuery("✅ Interests saved!");
        break;
      }
      if (data.startsWith("interest:")) {
        const idx = parseInt(data.split(":")[1]);
        const interest = INTERESTS[idx];
        if (interest) {
          const pos = selectedInterests.indexOf(interest);
          if (pos >= 0) {
            selectedInterests.splice(pos, 1);
            await ic.answerCallbackQuery(`Removed: ${interest}`);
          } else {
            selectedInterests.push(interest);
            await ic.answerCallbackQuery(`Added: ${interest}`);
          }
          try {
            await ctx.api.editMessageReplyMarkup(
              ctx.chat!.id,
              intMsg.message_id,
              { reply_markup: interestsKeyboard(selectedInterests) }
            );
          } catch {}
        }
      }
    }
    await conversation.external(() => updateUser(user.id, { interests: selectedInterests }));
    await ctx.reply("✅ Interests updated!", { reply_markup: mainMenuKeyboard() });
    return;
  }

  // Default: done
  await ctx.reply("✅ Profile edit complete!", { reply_markup: mainMenuKeyboard() });
}
