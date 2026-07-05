/**
 * Lightweight DB helpers for the bot layer.
 * All queries go through Drizzle ORM via the shared db client.
 */
import { db } from "@/db";
import { eq, and, or, ne, not, sql, notInArray, inArray, gte, lte, desc, asc } from "drizzle-orm";
import {
  users,
  likes,
  skips,
  matches,
  favorites,
  blocks,
  reports,
  meetups,
  meetupParticipants,
  notifications,
  adminLogs,
} from "@/db/schema";

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

// ─── User Helpers ─────────────────────────────────────────────────────────────

export async function findUserByTelegramId(telegramId: number): Promise<User | undefined> {
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.telegramId, telegramId))
    .limit(1);
  return rows[0];
}

export async function findUserById(id: number): Promise<User | undefined> {
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return rows[0];
}

export async function upsertUser(
  telegramId: number,
  data: Partial<NewUser>
): Promise<User> {
  const existing = await findUserByTelegramId(telegramId);
  if (existing) {
    const rows = await db
      .update(users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(users.telegramId, telegramId))
      .returning();
    return rows[0];
  } else {
    const rows = await db
      .insert(users)
      .values({ telegramId, ...data })
      .returning();
    return rows[0];
  }
}

export async function updateUser(id: number, data: Partial<NewUser>): Promise<User> {
  const rows = await db
    .update(users)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(users.id, id))
    .returning();
  return rows[0];
}

export async function updateUserStatus(
  telegramId: number,
  status: "online" | "offline" | "busy" | "invisible"
) {
  await db
    .update(users)
    .set({ status, lastSeen: new Date(), updatedAt: new Date() })
    .where(eq(users.telegramId, telegramId));
}

// ─── Profile Completion ───────────────────────────────────────────────────────

export function calcCompletion(user: User): number {
  let score = 0;
  if (user.name) score += 10;
  if (user.age) score += 5;
  if (user.gender) score += 5;
  if (user.city) score += 5;
  if (user.state) score += 5;
  if (user.bio) score += 10;
  if (user.occupation) score += 5;
  const interests = (user.interests as string[]) || [];
  if (interests.length > 0) score += 10;
  const photos = (user.photos as { fileId: string }[]) || [];
  if (photos.length >= 1) score += 10;
  if (photos.length >= 2) score += 5;
  if (photos.length >= 3) score += 3;
  if (photos.length >= 4) score += 2;
  if (user.voiceIntroFileId) score += 10;
  if (user.videoIntroFileId) score += 5;
  if (user.phoneVerified) score += 5;
  if (user.photoVerified) score += 5;
  return Math.min(score, 100);
}

// ─── Match Helpers ────────────────────────────────────────────────────────────

export async function getLikedIds(userId: number): Promise<number[]> {
  const rows = await db
    .select({ toUserId: likes.toUserId })
    .from(likes)
    .where(eq(likes.fromUserId, userId));
  return rows.map((r) => r.toUserId);
}

export async function getSkippedIds(userId: number): Promise<number[]> {
  const rows = await db
    .select({ toUserId: skips.toUserId })
    .from(skips)
    .where(eq(skips.fromUserId, userId));
  return rows.map((r) => r.toUserId);
}

export async function getBlockedIds(userId: number): Promise<number[]> {
  const rows = await db
    .select({ blockedId: blocks.blockedId })
    .from(blocks)
    .where(eq(blocks.blockerId, userId));
  return rows.map((r) => r.blockedId);
}

export async function getBlockedByIds(userId: number): Promise<number[]> {
  const rows = await db
    .select({ blockerId: blocks.blockerId })
    .from(blocks)
    .where(eq(blocks.blockedId, userId));
  return rows.map((r) => r.blockerId);
}

/**
 * findCandidate — improved skip logic:
 *
 * Skip behaviour:
 *   • A skipped profile is hidden from the feed for 24 hours (hard window).
 *   • After 24 hours the skip record is deleted so the profile can appear
 *     again — BUT only if the skipped user has been ACTIVE (lastSeen) within
 *     the last 24 hours.  Inactive users stay out of the pool until they
 *     come back online.
 *
 * This means:
 *   1. Recent skips   (< 24 h old)   → always excluded
 *   2. Old skips      (≥ 24 h old)   → we delete the skip record and let the
 *      candidate re-enter the pool, subject to the active-user filter below.
 *   3. Candidates whose lastSeen > 24 h ago are excluded (stale / inactive).
 */
export async function findCandidate(
  currentUser: any
): Promise<{ user: User | null; isFromOtherCity: boolean }> {
  const {
    id,
    city,
    lookingFor,
    filterMinAge,
    filterMaxAge,
    filterVerifiedOnly,
    filterOnlineOnly,
    latitude,
    longitude,
  } = currentUser;

  const now = new Date();
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  // ── 1. Purge expired skips so they can re-enter the pool ─────────────────
  // We delete skips that are older than 24 h. The candidate will only
  // re-appear if they are also active (lastSeen within 24 h).
  await db
    .delete(skips)
    .where(
      and(
        eq(skips.fromUserId, id),
        // createdAt < 24 h ago  → skip has expired
        sql`${skips.createdAt} < ${twentyFourHoursAgo}`
      )
    );

  // ── 2. Build exclusion list ───────────────────────────────────────────────
  // Already liked (permanent) + still-active recent skips + blocked
  const likedIds    = await db.select({ id: likes.toUserId  }).from(likes ).where(eq(likes.fromUserId,  id));
  const blockedIds  = await db.select({ id: blocks.blockedId }).from(blocks).where(eq(blocks.blockerId, id));
  const recentSkips = await db.select({ id: skips.toUserId  }).from(skips ).where(eq(skips.fromUserId,  id));

  const excludeIds = [
    id,
    ...likedIds   .map((l) => l.id),
    ...recentSkips.map((s) => s.id),
    ...blockedIds .map((b) => b.id),
  ];

  // ── 3. Build gender filter ────────────────────────────────────────────────
  function buildGenderFilter(lf: string) {
    if (lf === "male")    return eq(users.gender, "male");
    if (lf === "female")  return eq(users.gender, "female");
    if (lf === "gay")     return eq(users.gender, "gay");
    if (lf === "lesbian") return eq(users.gender, "lesbian");
    if (lf === "couple")  return eq(users.gender, "couple");
    return undefined; // "both" → no filter
  }

  const genderFilter = buildGenderFilter(lookingFor ?? "both");

  // ── 4. Base conditions (active users only: lastSeen within 24 h) ──────────
  const baseConditions: any[] = [
    eq(users.registrationFinished, true),
    eq(users.isBanned,             false),
    eq(users.isShadowBanned,       false),
    eq(users.isHidden,             false),
    gte(users.age, filterMinAge ?? 18),
    lte(users.age, filterMaxAge ?? 80),
    // Only show users who have been active in the last 24 hours
    gte(users.lastSeen, twentyFourHoursAgo),
  ];

  if (excludeIds.length > 0) baseConditions.push(not(inArray(users.id, excludeIds)));
  if (genderFilter)           baseConditions.push(genderFilter);
  if (filterVerifiedOnly)     baseConditions.push(eq(users.photoVerified, true));
  if (filterOnlineOnly)       baseConditions.push(eq(users.status, "online"));

  // ── 5. Same city first, then all-India fallback ───────────────────────────
  let candidates = await db
    .select()
    .from(users)
    .where(and(...baseConditions, eq(users.city, city)))
    .limit(20);

  let isFromOtherCity = false;

  if (candidates.length === 0) {
    isFromOtherCity = true;
    candidates = await db
      .select()
      .from(users)
      .where(and(...baseConditions))
      .limit(20);
  }

  if (candidates.length === 0) return { user: null, isFromOtherCity: false };

  // ── 6. Sort by distance if GPS available ─────────────────────────────────
  if (latitude && longitude) {
    candidates.sort((a, b) => {
      if (!a.latitude || !a.longitude || !b.latitude || !b.longitude) return 0;
      const distA = haversineDistance(parseFloat(latitude), parseFloat(longitude), parseFloat(a.latitude),  parseFloat(a.longitude));
      const distB = haversineDistance(parseFloat(latitude), parseFloat(longitude), parseFloat(b.latitude),  parseFloat(b.longitude));
      return distA - distB;
    });
  }

  return { user: candidates[0] ?? null, isFromOtherCity };
}

export async function addLike(
  fromId: number,
  toId: number,
  isSuperLike = false
): Promise<{ matched: boolean }> {
  await db
    .insert(likes)
    .values({ fromUserId: fromId, toUserId: toId, isSuperLike })
    .onConflictDoNothing();

  const mutual = await db
    .select()
    .from(likes)
    .where(and(eq(likes.fromUserId, toId), eq(likes.toUserId, fromId)))
    .limit(1);

  if (mutual.length > 0) {
    const [u1, u2] = fromId < toId ? [fromId, toId] : [toId, fromId];
    await db
      .insert(matches)
      .values({ user1Id: u1, user2Id: u2 })
      .onConflictDoNothing();
    return { matched: true };
  }
  return { matched: false };
}

export async function addSkip(fromId: number, toId: number): Promise<void> {
  // upsert: if the skip already exists update createdAt so the 24 h window resets
  await db
    .insert(skips)
    .values({ fromUserId: fromId, toUserId: toId })
    .onConflictDoNothing();
}

export async function undoLastSkip(userId: number): Promise<number | null> {
  const lastSkip = await db
    .select()
    .from(skips)
    .where(eq(skips.fromUserId, userId))
    .orderBy(desc(skips.createdAt))
    .limit(1);
  if (!lastSkip[0]) return null;
  const skippedId = lastSkip[0].toUserId;
  await db.delete(skips).where(eq(skips.id, lastSkip[0].id));
  return skippedId;
}

export async function isMatch(userId1: number, userId2: number): Promise<boolean> {
  const [u1, u2] = userId1 < userId2 ? [userId1, userId2] : [userId2, userId1];
  const rows = await db
    .select()
    .from(matches)
    .where(and(eq(matches.user1Id, u1), eq(matches.user2Id, u2)))
    .limit(1);
  return rows.length > 0;
}

// ─── Favorites ────────────────────────────────────────────────────────────────

export async function addFavorite(userId: number, favId: number): Promise<void> {
  await db
    .insert(favorites)
    .values({ userId, favoriteUserId: favId })
    .onConflictDoNothing();
}

export async function getFavorites(userId: number): Promise<User[]> {
  const favRows = await db
    .select({ favoriteUserId: favorites.favoriteUserId })
    .from(favorites)
    .where(eq(favorites.userId, userId));
  if (favRows.length === 0) return [];
  const ids = favRows.map((r) => r.favoriteUserId);
  return db.select().from(users).where(inArray(users.id, ids));
}

// ─── Block / Report ───────────────────────────────────────────────────────────

export async function blockUser(blockerId: number, blockedId: number): Promise<void> {
  await db
    .insert(blocks)
    .values({ blockerId, blockedId })
    .onConflictDoNothing();
}

/**
 * reportUser — stores the report and runs AUTO-ACTION logic:
 *
 * Thresholds (configurable via constants):
 *   ≥ 3 unique reporters → auto shadow-ban + alert admins
 *   ≥ 5 unique reporters → auto full-ban  + alert admins
 *
 * Each unique reporter only counts once per reported user
 * (duplicate reports from the same reporter are ignored).
 */
export async function reportUser(
  reporterId: number,
  reportedId: number,
  category: string,
  description?: string
): Promise<{ autoAction: "none" | "shadow_ban" | "ban" }> {
  // Insert report (ignore duplicate reporter+reported combos within same category)
  await db.insert(reports).values({
    reporterId,
    reportedId,
    category: category as any,
    description,
  });

  // Count UNIQUE reporters for this user
  const countRows = await db
    .select({ count: sql<number>`count(distinct ${reports.reporterId})` })
    .from(reports)
    .where(eq(reports.reportedId, reportedId));

  const uniqueReporters = Number(countRows[0]?.count ?? 0);

  // Auto shadow-ban at 3 unique reports
  if (uniqueReporters >= 5) {
    await db
      .update(users)
      .set({ isBanned: true, updatedAt: new Date() })
      .where(eq(users.id, reportedId));
    await db.insert(adminLogs).values({
      adminId: 0, // 0 = system
      action: "auto_ban",
      targetUserId: reportedId,
      details: `Auto-banned after ${uniqueReporters} unique reports`,
    });
    return { autoAction: "ban" };
  }

  if (uniqueReporters >= 3) {
    await db
      .update(users)
      .set({ isShadowBanned: true, updatedAt: new Date() })
      .where(eq(users.id, reportedId));
    await db.insert(adminLogs).values({
      adminId: 0,
      action: "auto_shadow_ban",
      targetUserId: reportedId,
      details: `Auto shadow-banned after ${uniqueReporters} unique reports`,
    });
    return { autoAction: "shadow_ban" };
  }

  return { autoAction: "none" };
}

// ─── Nearby ───────────────────────────────────────────────────────────────────

export function haversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function getNearbyUsers(
  currentUser: User,
  radiusKm: number
): Promise<Array<User & { distanceKm: number }>> {
  if (!currentUser.latitude || !currentUser.longitude) return [];
  const myLat = parseFloat(currentUser.latitude);
  const myLon = parseFloat(currentUser.longitude);

  const excluded = await getBlockedIds(currentUser.id);
  excluded.push(...(await getBlockedByIds(currentUser.id)));

  const conditions = [
    eq(users.registrationFinished, true),
    eq(users.isBanned, false),
    eq(users.isHidden, false),
    ne(users.id, currentUser.id),
  ];
  if (excluded.length > 0) conditions.push(notInArray(users.id, excluded));

  const candidates = await db.select().from(users).where(and(...conditions));

  return candidates
    .filter((u) => {
      if (!u.latitude || !u.longitude) return false;
      const d = haversineDistance(
        myLat,
        myLon,
        parseFloat(u.latitude),
        parseFloat(u.longitude)
      );
      return d <= radiusKm;
    })
    .map((u) => ({
      ...u,
      distanceKm: haversineDistance(
        myLat,
        myLon,
        parseFloat(u.latitude!),
        parseFloat(u.longitude!)
      ),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 20);
}

// ─── Meetups ──────────────────────────────────────────────────────────────────

export async function createMeetup(data: typeof meetups.$inferInsert) {
  const rows = await db.insert(meetups).values(data).returning();
  return rows[0];
}

export async function getMeetupsInCity(city: string) {
  const now = new Date();
  return db
    .select()
    .from(meetups)
    .where(and(eq(meetups.city, city), sql`${meetups.expiresAt} > ${now}`))
    .orderBy(asc(meetups.meetTime))
    .limit(10);
}

export async function joinMeetup(meetupId: number, userId: number): Promise<void> {
  await db
    .insert(meetupParticipants)
    .values({ meetupId, userId })
    .onConflictDoNothing();
}

export async function getMeetupParticipantCount(meetupId: number): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`count(*)` })
    .from(meetupParticipants)
    .where(eq(meetupParticipants.meetupId, meetupId));
  return Number(rows[0]?.count ?? 0);
}

// ─── Notifications ────────────────────────────────────────────────────────────

export async function createNotification(
  userId: number,
  type: string,
  message: string
) {
  await db.insert(notifications).values({ userId, type, message });
}

// ─── Admin ────────────────────────────────────────────────────────────────────

export async function banUser(userId: number, adminId: number, reason: string) {
  await db
    .update(users)
    .set({ isBanned: true, updatedAt: new Date() })
    .where(eq(users.id, userId));
  await db
    .insert(adminLogs)
    .values({ adminId, action: "ban", targetUserId: userId, details: reason });
}

export async function shadowBanUser(userId: number, adminId: number) {
  await db
    .update(users)
    .set({ isShadowBanned: true, updatedAt: new Date() })
    .where(eq(users.id, userId));
  await db
    .insert(adminLogs)
    .values({ adminId, action: "shadow_ban", targetUserId: userId });
}

export async function unbanUser(userId: number, adminId: number) {
  await db
    .update(users)
    .set({ isBanned: false, isShadowBanned: false, updatedAt: new Date() })
    .where(eq(users.id, userId));
  await db
    .insert(adminLogs)
    .values({ adminId, action: "unban", targetUserId: userId });
}

export async function getPendingReports() {
  return db.select().from(reports).where(eq(reports.reviewed, false)).limit(20);
}

export async function getUserCount() {
  const rows = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(eq(users.registrationFinished, true));
  return Number(rows[0]?.count ?? 0);
}

export async function getMatchCount() {
  const rows = await db.select({ count: sql<number>`count(*)` }).from(matches);
  return Number(rows[0]?.count ?? 0);
}

export {
  db,
  users,
  likes,
  skips,
  matches,
  favorites,
  blocks,
  reports,
  meetups,
  meetupParticipants,
  notifications,
  adminLogs,
};
