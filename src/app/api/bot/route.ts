import { NextRequest, NextResponse } from "next/server";
import { webhookCallback } from "grammy";
import { createBot } from "@/bot";

// We create the bot instance once per process
let botInstance: ReturnType<typeof createBot> | null = null;

function getBot() {
  const token = process.env.BOT_TOKEN;
  if (!token) throw new Error("BOT_TOKEN environment variable is not set");
  if (!botInstance) {
    botInstance = createBot(token);
  }
  return botInstance;
}

const handler = async (req: NextRequest) => {
  try {
    const bot = getBot();
    const cb = webhookCallback(bot, "std/http");
    return cb(req);
  } catch (err) {
    console.error("Bot webhook error:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
};

export const POST = handler;

// Setup webhook endpoint (call this once to register the webhook)
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const secret = searchParams.get("setup");

    if (secret !== process.env.SETUP_SECRET) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = process.env.BOT_TOKEN;
    if (!token) {
      return NextResponse.json({ error: "BOT_TOKEN not set" }, { status: 500 });
    }

    const bot = getBot();
    const webhookUrl = `${process.env.WEBHOOK_URL}/api/bot`;

    await bot.api.setWebhook(webhookUrl, {
      allowed_updates: [
        "message",
        "callback_query",
        "my_chat_member",
        "chat_member",
      ],
    });

    const { setBotCommands } = await import("@/bot");
    await setBotCommands(bot);

    return NextResponse.json({
      ok: true,
      message: `Webhook set to ${webhookUrl}`,
    });
  } catch (err) {
    console.error("Setup error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}
