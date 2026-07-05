import { db } from "@/db";
import { users, likes, matches, reports, meetups, skips } from "@/db/schema";
import { desc, eq, sql, and } from "drizzle-orm";

export const revalidate = 30; // refresh every 30 seconds

async function getDashboardData() {
  const allUsers = await db
    .select()
    .from(users)
    .orderBy(desc(users.createdAt))
    .limit(100);

  const totalUsers = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(eq(users.registrationFinished, true))
    .then((r) => Number(r[0]?.count ?? 0));

  const totalLikes = await db
    .select({ count: sql<number>`count(*)` })
    .from(likes)
    .then((r) => Number(r[0]?.count ?? 0));

  const totalMatches = await db
    .select({ count: sql<number>`count(*)` })
    .from(matches)
    .then((r) => Number(r[0]?.count ?? 0));

  const totalMeetups = await db
    .select({ count: sql<number>`count(*)` })
    .from(meetups)
    .then((r) => Number(r[0]?.count ?? 0));

  const pendingReports = await db
    .select({ count: sql<number>`count(*)` })
    .from(reports)
    .where(eq(reports.reviewed, false))
    .then((r) => Number(r[0]?.count ?? 0));

  const onlineUsers = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(eq(users.status, "online"))
    .then((r) => Number(r[0]?.count ?? 0));

  const incompleteUsers = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(eq(users.registrationFinished, false))
    .then((r) => Number(r[0]?.count ?? 0));

  const recentReports = await db
    .select()
    .from(reports)
    .where(eq(reports.reviewed, false))
    .orderBy(desc(reports.createdAt))
    .limit(5);

  const recentMeetups = await db
    .select()
    .from(meetups)
    .orderBy(desc(meetups.createdAt))
    .limit(5);

  return {
    allUsers,
    totalUsers,
    totalLikes,
    totalMatches,
    totalMeetups,
    pendingReports,
    onlineUsers,
    incompleteUsers,
    recentReports,
    recentMeetups,
  };
}

function timeAgo(date: Date | null): string {
  if (!date) return "Never";
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

function getStepName(step: number | null, finished: boolean | null): string {
  if (finished) return "✅ Completed";
  const steps: Record<number, string> = {
    0: "🆕 Just Started",
    1: "📝 Entered Name",
    2: "🎂 Entered Age",
    3: "⚧ Selected Gender",
    4: "🗺️ Selected State",
    5: "🏙️ Entered City",
    6: "💼 Entered Occupation",
    7: "🎓 Entered College",
    8: "🗣️ Selected Languages",
    9: "📏 Entered Height",
    10: "📖 Wrote Bio",
    11: "🎯 Selected Interests",
    12: "📸 Uploaded Photos",
    13: "🎙️ Voice Intro",
    14: "🎥 Video Intro",
  };
  return steps[step ?? 0] ?? "🆕 Just Started";
}

function getStatusColor(status: string | null): string {
  switch (status) {
    case "online": return "bg-green-100 text-green-800";
    case "busy": return "bg-red-100 text-red-800";
    case "invisible": return "bg-gray-100 text-gray-800";
    default: return "bg-yellow-100 text-yellow-800";
  }
}

export default async function AdminDashboard() {
  const data = await getDashboardData();

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      {/* Header */}
      <div className="bg-gradient-to-r from-pink-500 to-purple-600 text-white p-6 shadow-lg">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold">💕 DateBuddy Admin Dashboard</h1>
          <p className="text-pink-100 mt-1">
            Live overview of your bot — refreshes every 30 seconds
          </p>
          <p className="text-pink-200 text-sm mt-1">
            Last updated: {new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6 space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard
            emoji="👥"
            label="Total Users"
            value={data.totalUsers}
            color="from-blue-400 to-blue-600"
          />
          <StatCard
            emoji="🟢"
            label="Online Now"
            value={data.onlineUsers}
            color="from-green-400 to-green-600"
          />
          <StatCard
            emoji="💕"
            label="Total Matches"
            value={data.totalMatches}
            color="from-pink-400 to-pink-600"
          />
          <StatCard
            emoji="❤️"
            label="Total Likes"
            value={data.totalLikes}
            color="from-red-400 to-red-600"
          />
          <StatCard
            emoji="🎉"
            label="Meetups"
            value={data.totalMeetups}
            color="from-purple-400 to-purple-600"
          />
          <StatCard
            emoji="🚩"
            label="Pending Reports"
            value={data.pendingReports}
            color="from-orange-400 to-orange-600"
          />
          <StatCard
            emoji="⏳"
            label="Incomplete Profiles"
            value={data.incompleteUsers}
            color="from-yellow-400 to-yellow-600"
          />
          <StatCard
            emoji="📊"
            label="Total Registered"
            value={data.totalUsers}
            color="from-teal-400 to-teal-600"
          />
        </div>

        {/* Pending Reports Alert */}
        {data.pendingReports > 0 && (
          <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg">
            <p className="text-red-800 font-semibold">
              🚨 {data.pendingReports} pending report{data.pendingReports > 1 ? "s" : ""} need your attention!
            </p>
            <p className="text-red-600 text-sm mt-1">
              Send /admin in your bot to review and take action.
            </p>
          </div>
        )}

        {/* All Users Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-800">
              👥 All Users ({data.allUsers.length})
            </h2>
            <span className="text-sm text-gray-500">
              Showing latest 100
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left p-3 text-gray-600 font-semibold">Person</th>
                  <th className="text-left p-3 text-gray-600 font-semibold">Age</th>
                  <th className="text-left p-3 text-gray-600 font-semibold">Gender</th>
                  <th className="text-left p-3 text-gray-600 font-semibold">Looking For</th>
                  <th className="text-left p-3 text-gray-600 font-semibold">City</th>
                  <th className="text-left p-3 text-gray-600 font-semibold">Status</th>
                  <th className="text-left p-3 text-gray-600 font-semibold">Profile</th>
                  <th className="text-left p-3 text-gray-600 font-semibold">Registration</th>
                  <th className="text-left p-3 text-gray-600 font-semibold">Joined</th>
                  <th className="text-left p-3 text-gray-600 font-semibold">Last Seen</th>
                  <th className="text-left p-3 text-gray-600 font-semibold">Flags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data.allUsers.map((user) => {
                  const photos = (user.photos as any[]) ?? [];
                  const interests = (user.interests as string[]) ?? [];
                  const langs = (user.languages as string[]) ?? [];

                  return (
                    <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                      {/* Person */}
                      <td className="p-3">
                        <div className="font-semibold text-gray-800">
                          {user.name ?? "—"}
                          {user.photoVerified && (
                            <span className="ml-1 text-blue-500" title="Verified">✅</span>
                          )}
                          {user.isPremium && (
                            <span className="ml-1 text-yellow-500" title="Premium">👑</span>
                          )}
                        </div>
                        <div className="text-xs text-gray-400">
                          ID: {user.telegramId}
                        </div>
                        {user.username && (
                          <div className="text-xs text-blue-400">
                            @{user.username}
                          </div>
                        )}
                      </td>

                      {/* Age */}
                      <td className="p-3 text-gray-700">
                        {user.age ?? "—"}
                      </td>

                      {/* Gender */}
                      <td className="p-3">
                        <span className="capitalize text-gray-700">
                          {user.gender ?? "—"}
                        </span>
                      </td>

                      {/* Looking For */}
                      <td className="p-3">
                        <span className="capitalize text-gray-700">
                          {(user as any).lookingFor ?? "—"}
                        </span>
                      </td>

                      {/* City */}
                      <td className="p-3">
                        <div className="text-gray-700">{user.city ?? "—"}</div>
                        <div className="text-xs text-gray-400">{user.state ?? ""}</div>
                      </td>

                      {/* Status */}
                      <td className="p-3">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium capitalize ${getStatusColor(user.status)}`}>
                          {user.status ?? "offline"}
                        </span>
                      </td>

                      {/* Profile Info */}
                      <td className="p-3">
                        <div className="text-xs space-y-1">
                          <div>📸 {photos.length} photo{photos.length !== 1 ? "s" : ""}</div>
                          <div>🎯 {interests.length} interests</div>
                          <div>🗣️ {langs.length} language{langs.length !== 1 ? "s" : ""}</div>
                          {user.bio && (
                            <div className="text-gray-400 truncate max-w-24" title={user.bio}>
                              📝 {user.bio.slice(0, 20)}...
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Registration Step */}
                      <td className="p-3">
                        <span className={`text-xs px-2 py-1 rounded-full ${user.registrationFinished ? "bg-green-100 text-green-700" : "bg-orange-100 text-orange-700"}`}>
                          {getStepName(user.registrationStep, user.registrationFinished)}
                        </span>
                      </td>

                      {/* Joined */}
                      <td className="p-3 text-xs text-gray-500">
                        {user.createdAt
                          ? new Date(user.createdAt).toLocaleDateString("en-IN")
                          : "—"}
                      </td>

                      {/* Last Seen */}
                      <td className="p-3 text-xs text-gray-500">
                        {timeAgo(user.lastSeen)}
                      </td>

                      {/* Flags */}
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          {user.isBanned && (
                            <span className="bg-red-100 text-red-700 text-xs px-1 rounded">🚫 Banned</span>
                          )}
                          {user.isShadowBanned && (
                            <span className="bg-gray-100 text-gray-700 text-xs px-1 rounded">👻 Shadow</span>
                          )}
                          {user.isHidden && (
                            <span className="bg-yellow-100 text-yellow-700 text-xs px-1 rounded">🙈 Hidden</span>
                          )}
                          {user.isIncognito && (
                            <span className="bg-purple-100 text-purple-700 text-xs px-1 rounded">🥷 Incognito</span>
                          )}
                          {user.verificationStatus === "pending" && (
                            <span className="bg-blue-100 text-blue-700 text-xs px-1 rounded">⏳ Verify</span>
                          )}
                          {!user.isBanned && !user.isShadowBanned && !user.isHidden && !user.isIncognito && user.verificationStatus !== "pending" && (
                            <span className="text-gray-300 text-xs">—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Two Column Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Pending Reports */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200">
            <div className="p-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-800">
                🚩 Pending Reports
              </h2>
            </div>
            <div className="p-4 space-y-3">
              {data.recentReports.length === 0 ? (
                <p className="text-gray-400 text-center py-4">
                  ✅ No pending reports!
                </p>
              ) : (
                data.recentReports.map((report) => (
                  <div key={report.id} className="bg-red-50 rounded-lg p-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="font-semibold text-red-800 capitalize">
                          {report.category.replace(/_/g, " ")}
                        </span>
                        <div className="text-xs text-red-600 mt-1">
                          Reporter ID: {report.reporterId} →
                          Reported ID: {report.reportedId}
                        </div>
                        {report.description && (
                          <div className="text-xs text-gray-500 mt-1">
                            {report.description}
                          </div>
                        )}
                      </div>
                      <span className="text-xs text-gray-400">
                        {timeAgo(report.createdAt)}
                      </span>
                    </div>
                    <div className="mt-2 text-xs text-gray-500 bg-white rounded p-2 font-mono">
                      /ban_{report.reportedId} reason
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Meetups */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200">
            <div className="p-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-800">
                🎉 Recent Meetups
              </h2>
            </div>
            <div className="p-4 space-y-3">
              {data.recentMeetups.length === 0 ? (
                <p className="text-gray-400 text-center py-4">
                  No meetups yet!
                </p>
              ) : (
                data.recentMeetups.map((meetup) => (
                  <div key={meetup.id} className="bg-purple-50 rounded-lg p-3">
                    <div className="font-semibold text-purple-800">
                      {meetup.title ?? meetup.type}
                    </div>
                    <div className="text-xs text-purple-600 mt-1">
                      📍 {meetup.city ?? "—"} •{" "}
                      {meetup.meetTime
                        ? new Date(meetup.meetTime).toLocaleDateString("en-IN")
                        : "No time set"}
                    </div>
                    <div className="text-xs text-gray-400 mt-1">
                      Created {timeAgo(meetup.createdAt)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Gender Breakdown */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <h2 className="text-lg font-bold text-gray-800 mb-4">
            📊 User Breakdown
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {["male", "female", "gay", "lesbian", "couple", "non_binary"].map((g) => {
              const count = data.allUsers.filter((u) => u.gender === (g as any)).length;
              return (
                <div key={g} className="bg-gray-50 rounded-lg p-3 text-center">
                  <div className="text-2xl font-bold text-gray-800">{count}</div>
                  <div className="text-sm text-gray-500 capitalize mt-1">
                    {g.replace(/_/g, " ")}
                  </div>
                </div>
              );
            })}
            <div className="bg-gray-50 rounded-lg p-3 text-center">
              <div className="text-2xl font-bold text-gray-800">
                {data.allUsers.filter((u) => u.photoVerified).length}
              </div>
              <div className="text-sm text-gray-500 mt-1">✅ Verified</div>
            </div>
            <div className="bg-gray-50 rounded-lg p-3 text-center">
              <div className="text-2xl font-bold text-gray-800">
                {data.allUsers.filter((u) => u.verificationStatus === "pending").length}
              </div>
              <div className="text-sm text-gray-500 mt-1">⏳ Pending Verify</div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center text-gray-400 text-sm pb-6">
          💕 DateBuddy Admin Dashboard • Refreshes every 30 seconds
        </div>
      </div>
    </div>
  );
}

function StatCard({
  emoji,
  label,
  value,
  color,
}: {
  emoji: string;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className={`bg-gradient-to-br ${color} text-white rounded-xl p-4 shadow-sm`}>
      <div className="text-3xl mb-1">{emoji}</div>
      <div className="text-2xl font-bold">{value.toLocaleString()}</div>
      <div className="text-sm opacity-90 mt-1">{label}</div>
    </div>
  );
}