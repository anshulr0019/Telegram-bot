import { Conversation } from "@grammyjs/conversations";
import { Keyboard } from "grammy";
import type { BotContext } from "../types";
import { upsertUser } from "../db";
import { genderKeyboard, interestsKeyboard, mainMenuKeyboard } from "../keyboards";
import { INDIAN_STATES, LANGUAGES, INTERESTS } from "../constants";
import { isValidAge, isValidBio, isValidHeight } from "../utils";

export async function registration(
  conversation: Conversation<BotContext, BotContext>,
  ctx: BotContext
) {
  const telegramId = ctx.from!.id;
  const skipKb = new Keyboard().text("⏭️ Skip").oneTime().resized();

  await ctx.reply(
    "🚀 <b>Welcome to LinkUp!</b>\n\nLet's build your profile step by step.",
    { parse_mode: "HTML" }
  );

  // ── Step 1: Name ──────────────────────────────────────────────────────────
  await ctx.reply("👤 What is your <b>name</b>?", { parse_mode: "HTML", reply_markup: { remove_keyboard: true } });
  let name = "";
  while (!name || name.length < 2 || name.length > 50) {
    const nc = await conversation.waitFor("message:text");
    name = nc.message.text.trim();
    if (!name || name.length < 2 || name.length > 50)
      await ctx.reply("❌ Name must be 2–50 characters. Try again:");
  }

  // ── Step 2: Age ───────────────────────────────────────────────────────────
  await ctx.reply("🎂 How old are you? <i>(18–80)</i>", { parse_mode: "HTML" });
  let age = 0;
  while (!isValidAge(age)) {
    const ac = await conversation.waitFor("message:text");
    age = parseInt(ac.message.text.trim());
    if (!isValidAge(age)) await ctx.reply("❌ Please enter a valid age (18–80):");
  }

  // ── Step 3: Gender ────────────────────────────────────────────────────────
  const genderKb = new Keyboard()
    .text("👨 Male").text("👩 Female").row()
    .text("🏳️‍🌈 Gay").text("🏳️‍🌈 Lesbian").row()
    .text("👫 Couple").text("⚧ Non-Binary").row()
    .oneTime().resized();

  await ctx.reply("⚧ What is your <b>gender / identity</b>?", {
    parse_mode: "HTML",
    reply_markup: genderKb,
  });

  let gender: "male" | "female" | "non_binary" | "gay" | "lesbian" | "couple" = "male";
  while (true) {
    const gc = await conversation.waitFor("message:text");
    const t = gc.message.text.toLowerCase().replace(/[^a-z]/g, "");
    if (t.includes("male") && !t.includes("female") && !t.includes("non")) { 
      gender = "male"; break; 
    }
    else if (t.includes("female")) { gender = "female"; break; }
    else if (t.includes("gay")) { gender = "gay"; break; }
    else if (t.includes("lesbian")) { gender = "lesbian"; break; }
    else if (t.includes("couple")) { gender = "couple"; break; }
    else if (t.includes("non") || t.includes("binary")) { gender = "non_binary"; break; }
    else await ctx.reply("❌ Please choose from the options:", { reply_markup: genderKb });
  }

  // ── Step 3b: Looking For ──────────────────────────────────────────────────
  const lookingForKb = new Keyboard()
    .text("👨 Male").text("👩 Female").row()
    .text("💑 Both").text("🏳️‍🌈 Gay").row()
    .text("🏳️‍🌈 Lesbian").text("👫 Couple").row()
    .oneTime().resized();

  await ctx.reply(
    "💝 What are you <b>looking for</b>?",
    { parse_mode: "HTML", reply_markup: lookingForKb }
  );

  let lookingFor: "male" | "female" | "both" | "gay" | "lesbian" | "couple" = "both";
  while (true) {
    const lc = await conversation.waitFor("message:text");
    const t = lc.message.text.toLowerCase().replace(/[^a-z]/g, "");
    if (t.includes("male") && !t.includes("female")) { lookingFor = "male"; break; }
    else if (t.includes("female") && !t.includes("male")) { lookingFor = "female"; break; }
    else if (t.includes("both")) { lookingFor = "both"; break; }
    else if (t.includes("gay")) { lookingFor = "gay"; break; }
    else if (t.includes("lesbian")) { lookingFor = "lesbian"; break; }
    else if (t.includes("couple")) { lookingFor = "couple"; break; }
    else await ctx.reply("❌ Please choose from the options:", { reply_markup: lookingForKb });
  }
  // ── Step 4: State ─────────────────────────────────────────────────────────
  const stateKb = new Keyboard();
  INDIAN_STATES.forEach((s, i) => {
    stateKb.text(s);
    if ((i + 1) % 3 === 0) stateKb.row();
  });
  stateKb.oneTime().resized();

  await ctx.reply("🗺️ Select your <b>State</b>:", {
    parse_mode: "HTML",
    reply_markup: stateKb,
  });
  let state = "";
  while (!state) {
    const sc = await conversation.waitFor("message:text");
    const val = sc.message.text.trim();
    if (INDIAN_STATES.includes(val)) state = val;
    else await ctx.reply("❌ Please select from the list:", { reply_markup: stateKb });
  }

  // ── Step 5: City ──────────────────────────────────────────────────────────
  await ctx.reply("🏙️ What is your <b>city</b>?", {
    parse_mode: "HTML",
    reply_markup: { remove_keyboard: true },
  });
  let city = "";
  while (!city || city.length < 2) {
    const cc = await conversation.waitFor("message:text");
    city = cc.message.text.trim();
    if (!city || city.length < 2) await ctx.reply("❌ Please enter a valid city:");
  }

  // ── Step 6: Occupation ────────────────────────────────────────────────────
  await ctx.reply("💼 What is your <b>occupation</b>?", { parse_mode: "HTML" });
  let occupation = "";
  while (!occupation || occupation.length < 2) {
    const oc = await conversation.waitFor("message:text");
    occupation = oc.message.text.trim();
  }

  // ── Step 7: College/Company (optional) ───────────────────────────────────
  await ctx.reply("🎓 College or Company? <i>(or skip)</i>", {
    parse_mode: "HTML",
    reply_markup: skipKb,
  });
  let college: string | undefined;
  {
    const colc = await conversation.waitFor("message:text");
    const val = colc.message.text.trim();
    if (val !== "⏭️ Skip" && val !== "Skip") college = val;
  }

  // ── Step 8: Languages ─────────────────────────────────────────────────────
  const langKb = new Keyboard();
  LANGUAGES.forEach((l, i) => {
    langKb.text(l);
    if ((i + 1) % 3 === 0) langKb.row();
  });
  langKb.row().text("✅ Done").oneTime().resized();

  await ctx.reply(
    "🗣️ Which <b>languages</b> do you speak?\nSelect one by one, then press Done:",
    { parse_mode: "HTML", reply_markup: langKb }
  );
  const selectedLangs: string[] = [];
  while (true) {
    const lc = await conversation.waitFor("message:text");
    const val = lc.message.text.trim();
    if (val === "✅ Done" || val === "Done") break;
    if (LANGUAGES.includes(val) && !selectedLangs.includes(val)) {
      selectedLangs.push(val);
      await ctx.reply(`✅ Added: ${val}\n\nContinue selecting or press Done:`, { reply_markup: langKb });
    } else if (LANGUAGES.includes(val) && selectedLangs.includes(val)) {
      await ctx.reply(`Already added. Press Done or select another:`, { reply_markup: langKb });
    }
  }

  // ── Step 9: Height (optional) ─────────────────────────────────────────────
  await ctx.reply("📏 Your <b>height</b> in cm? <i>(100–250 or skip)</i>", {
    parse_mode: "HTML",
    reply_markup: skipKb,
  });
  let height: number | undefined;
  {
    const hc = await conversation.waitFor("message:text");
    const val = hc.message.text.trim();
    const h = parseInt(val);
    if (isValidHeight(h)) height = h;
  }

  // ── Step 10: Bio ──────────────────────────────────────────────────────────
  await ctx.reply(
    "📖 Write your <b>bio</b> <i>(10–300 characters)</i>:\nTell others what makes you unique!",
    { parse_mode: "HTML", reply_markup: { remove_keyboard: true } }
  );
  let bio = "";
  while (!isValidBio(bio)) {
    const bc = await conversation.waitFor("message:text");
    bio = bc.message.text.trim();
    if (!isValidBio(bio))
      await ctx.reply(`❌ Bio must be 10–300 characters (current: ${bio.length}). Try again:`);
  }

  // ── Step 11: Interests ────────────────────────────────────────────────────
  const selectedInterests: string[] = [];
  const intMsg = await ctx.reply(
    "🎯 Select your <b>interests</b>:\n<i>Tap to select/deselect, then press Done</i>",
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

  // ── Step 12: Photos (1–4) ─────────────────────────────────────────────────
  await ctx.reply(
    "📸 Upload your <b>profile photos</b> (1–4).\n\nFirst photo = primary. Send photos one by one, then press Done.",
    {
      parse_mode: "HTML",
      reply_markup: new Keyboard().text("✅ Done").oneTime().resized(),
    }
  );

  const photos: { fileId: string; isPrimary: boolean; uploadedAt: string }[] = [];
  while (true) {
    if (photos.length >= 4) break;
    const pc = await conversation.wait();
    const msg = pc.message;
    if (!msg) continue;
    if (msg.text === "✅ Done") {
      if (photos.length === 0) { await ctx.reply("❌ Upload at least 1 photo:"); continue; }
      break;
    }
    if (msg.photo) {
      const fileId = msg.photo.at(-1)!.file_id;
      photos.push({ fileId, isPrimary: photos.length === 0, uploadedAt: new Date().toISOString() });
      await ctx.reply(
        `✅ Photo ${photos.length}/4 added!${photos.length < 4 ? " Send more or press Done." : " Maximum reached, continuing..."}`
      );
    }
  }

  // ── Step 13: Voice Intro (optional) ──────────────────────────────────────
  await ctx.reply("🎙️ Send a <b>voice intro</b> (20–30 sec) or skip:", {
    parse_mode: "HTML",
    reply_markup: skipKb,
  });
  let voiceFileId: string | undefined;
  {
    const vc = await conversation.wait();
    if (vc.message?.voice) {
      voiceFileId = vc.message.voice.file_id;
      await ctx.reply("✅ Voice intro saved!");
    }
  }

  // ── Step 14: Video Intro (optional) ──────────────────────────────────────
  await ctx.reply("🎥 Send a <b>video intro</b> (10–15 sec) or skip:", {
    parse_mode: "HTML",
    reply_markup: skipKb,
  });
  let videoFileId: string | undefined;
  {
    const vc2 = await conversation.wait();
    if (vc2.message?.video) {
      videoFileId = vc2.message.video.file_id;
      await ctx.reply("✅ Video intro saved!");
    }
  }

  // ── Save ──────────────────────────────────────────────────────────────────
  await conversation.external(async () => {
    await upsertUser(telegramId, {
      telegramId,
      username: ctx.from?.username,
      name,
      age,
      gender,
      state,
      city,
      occupation,
      college,
      languages: selectedLangs,
      height,
      bio,
      interests: selectedInterests,
      photos,
      voiceIntroFileId: voiceFileId,
      videoIntroFileId: videoFileId,
      registrationFinished: true,
      registrationStep: 14,
      status: "online",
      lastSeen: new Date(),
    });
  });

  await ctx.reply(
    `🎉 <b>Registration Complete!</b>\n\nWelcome, <b>${name}</b>! 🙌\n\nUse the buttons below to explore LinkUp.`,
    { parse_mode: "HTML", reply_markup: mainMenuKeyboard() }
  );
}
