import { Context, SessionFlavor } from "grammy";
import { ConversationFlavor } from "@grammyjs/conversations";

export interface SessionData {
  step?: string;
  tempData?: Record<string, unknown>;
  meetupCreation?: {
    type?: string;
    title?: string;
    description?: string;
    city?: string;
    time?: string;
  };
  editField?: string;
  pendingAction?: string;
}

export type BotContext = Context & SessionFlavor<SessionData> & ConversationFlavor<Context>;
