import { db } from "@/db";
import { users, matches, likes, meetups } from "@/db/schema";
import { sql, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

async function getStats() {
  try {
    const [userCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(eq(users.registrationFinished, true));

    const [matchCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(matches);

    const [likeCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(likes);

    const [meetupCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(meetups);

    const [verifiedCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(eq(users.photoVerified, true));

    const [onlineCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(eq(users.status, "online"));

    return {
      users: Number(userCount?.count ?? 0),
      matches: Number(matchCount?.count ?? 0),
      likes: Number(likeCount?.count ?? 0),
      meetups: Number(meetupCount?.count ?? 0),
      verified: Number(verifiedCount?.count ?? 0),
      online: Number(onlineCount?.count ?? 0),
    };
  } catch {
    return { users: 0, matches: 0, likes: 0, meetups: 0, verified: 0, online: 0 };
  }
}

export default async function DashboardPage() {
  const stats = await getStats();
  const botUsername = process.env.BOT_USERNAME ?? "@YourBot";
  const webhookUrl = process.env.WEBHOOK_URL ?? "https://your-app.vercel.app";

  return (
    <main className="min-h-screen bg-gradient-to-br from-rose-50 via-pink-50 to-purple-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-rose-500 via-pink-500 to-purple-600 text-white">
        <div className="max-w-6xl mx-auto px-6 py-8">
          <div className="flex items-center gap-4">
            <div className="text-5xl">💕</div>
            <div>
              <h1 className="text-3xl font-bold">LinkUp Bot Dashboard</h1>
              <p className="text-pink-100 mt-1">India's Social Meetup & Dating Bot 🇮🇳</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
          {[
            { label: "Users", value: stats.users, emoji: "👥", color: "bg-blue-500" },
            { label: "Matches", value: stats.matches, emoji: "💕", color: "bg-pink-500" },
            { label: "Likes", value: stats.likes, emoji: "❤️", color: "bg-red-500" },
            { label: "Meetups", value: stats.meetups, emoji: "🎉", color: "bg-yellow-500" },
            { label: "Verified", value: stats.verified, emoji: "✅", color: "bg-green-500" },
            { label: "Online", value: stats.online, emoji: "🟢", color: "bg-emerald-500" },
          ].map((stat) => (
            <div key={stat.label} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
              <div className="text-3xl mb-1">{stat.emoji}</div>
              <div className="text-2xl font-bold text-gray-800">{stat.value.toLocaleString()}</div>
              <div className="text-xs text-gray-500 mt-1">{stat.label}</div>
            </div>
          ))}
        </div>

        {/* Two Column Layout */}
        <div className="grid md:grid-cols-2 gap-6 mb-6">
          {/* Bot Info */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-800 mb-4">🤖 Bot Information</h2>
            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-gray-50">
                <span className="text-gray-600">Bot Username</span>
                <span className="font-mono text-sm bg-gray-100 px-3 py-1 rounded-lg">{botUsername}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-gray-50">
                <span className="text-gray-600">Webhook URL</span>
                <span className="font-mono text-xs bg-gray-100 px-3 py-1 rounded-lg truncate max-w-[200px]">{webhookUrl}/api/bot</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-gray-50">
                <span className="text-gray-600">Status</span>
                <span className="text-green-600 font-semibold flex items-center gap-1">
                  <span className="w-2 h-2 bg-green-500 rounded-full inline-block"></span>
                  Running
                </span>
              </div>
            </div>
          </div>

          {/* Features */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-800 mb-4">✨ Active Features</h2>
            <div className="grid grid-cols-2 gap-2">
              {[
                "👤 Registration", "❤️ Matchmaking", "⭐ Super Like",
                "📍 Geolocation", "🎉 Meetups", "✅ Verification",
                "🔍 Filters", "🥷 Incognito", "🚫 Block/Report",
                "🎙️ Voice Intro", "🎥 Video Intro", "📸 4 Photos",
                "🏆 Trust Score", "👑 Premium", "🔔 Notifications",
                "🛡️ Admin Panel",
              ].map((f) => (
                <div key={f} className="text-sm bg-pink-50 text-pink-700 px-3 py-1.5 rounded-lg">
                  {f}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Setup Instructions */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4">🚀 Quick Setup</h2>
          <div className="space-y-3">
            <div className="bg-gray-50 rounded-xl p-4">
              <p className="text-sm font-semibold text-gray-700 mb-2">1. Set Environment Variables</p>
              <pre className="text-xs text-gray-600 overflow-x-auto">
{`BOT_TOKEN=your_telegram_bot_token
WEBHOOK_URL=https://your-domain.com
SETUP_SECRET=your_random_secret
ADMIN_IDS=your_telegram_id`}
              </pre>
            </div>
            <div className="bg-gray-50 rounded-xl p-4">
              <p className="text-sm font-semibold text-gray-700 mb-2">2. Register Webhook</p>
              <code className="text-xs text-blue-600">
                GET /api/bot?setup=your_random_secret
              </code>
            </div>
            <div className="bg-gray-50 rounded-xl p-4">
              <p className="text-sm font-semibold text-gray-700 mb-2">3. Apply DB Schema</p>
              <code className="text-xs text-blue-600">npx drizzle-kit push</code>
            </div>
          </div>
        </div>

        {/* Commands Reference */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <h2 className="text-xl font-bold text-gray-800 mb-4">📋 Bot Commands</h2>
          <div className="grid md:grid-cols-2 gap-3">
            {[
              { cmd: "/start", desc: "Register / Main Menu" },
              { cmd: "/find", desc: "Find matches" },
              { cmd: "/myprofile", desc: "View & edit profile" },
              { cmd: "/meetups", desc: "Browse & create meetups" },
              { cmd: "/favorites", desc: "Saved profiles" },
              { cmd: "/nearby", desc: "Nearby users (GPS)" },
              { cmd: "/settings", desc: "Filters & preferences" },
              { cmd: "/help", desc: "Help & information" },
              { cmd: "/admin", desc: "Admin panel (admin only)" },
            ].map((c) => (
              <div key={c.cmd} className="flex items-start gap-3 py-2 border-b border-gray-50">
                <code className="text-sm font-mono bg-purple-100 text-purple-700 px-2 py-0.5 rounded shrink-0">
                  {c.cmd}
                </code>
                <span className="text-sm text-gray-600">{c.desc}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-center mt-8 text-gray-400 text-sm">
          <p>LinkUp Bot • Built with Next.js + grammY + PostgreSQL</p>
          <p className="mt-1">See README.md for full setup guide</p>
        </div>
      </div>
    </main>
  );
}
