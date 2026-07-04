import {
  pgTable,
  serial,
  bigint,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
  pgEnum,
} from "drizzle-orm/pg-core";

// ─── Enums ────────────────────────────────────────────────────────────────────
export const genderEnum = pgEnum("gender", [
  "male",
  "female", 
  "non_binary",
  "gay",
  "lesbian",
  "couple"
]);

export const lookingForEnum = pgEnum("looking_for", [
  "male",
  "female",
  "both",
  "gay",
  "lesbian",
  "couple"
]);
export const userStatusEnum = pgEnum("user_status", [
  "online",
  "offline",
  "busy",
  "invisible",
]);
export const verificationStatusEnum = pgEnum("verification_status", [
  "none",
  "pending",
  "approved",
  "rejected",
]);
export const meetupTypeEnum = pgEnum("meetup_type", [
  "Coffee",
  "Bike Ride",
  "Car Meet",
  "Study",
  "Coding",
  "Gym",
  "Cricket",
  "Football",
  "Weekend",
]);
export const reportCategoryEnum = pgEnum("report_category", [
  "spam",
  "fake_profile",
  "harassment",
  "inappropriate_content",
  "scam",
  "other",
]);
export const relationshipStatusEnum = pgEnum("relationship_status", [
  "single",
  "in_relationship",
  "married",
  "divorced",
  "widowed",
  "complicated",
  "open",
]);

// ─── Users ────────────────────────────────────────────────────────────────────
export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    telegramId: bigint("telegram_id", { mode: "number" }).notNull().unique(),
    username: varchar("username", { length: 64 }),
    name: varchar("name", { length: 100 }),
    age: integer("age"),
    gender: genderEnum("gender"),
    state: varchar("state", { length: 100 }),
    city: varchar("city", { length: 100 }),
    bio: text("bio"),
    occupation: varchar("occupation", { length: 100 }),
    college: varchar("college", { length: 150 }),
    languages: jsonb("languages").$type<string[]>().default([]),
    height: integer("height"), // in cm
    relationshipStatus: relationshipStatusEnum("relationship_status"),
    interests: jsonb("interests").$type<string[]>().default([]),
    photos: jsonb("photos")
      .$type<
        { fileId: string; isPrimary: boolean; uploadedAt: string }[]
      >()
      .default([]),
    voiceIntroFileId: varchar("voice_intro_file_id", { length: 200 }),
    videoIntroFileId: varchar("video_intro_file_id", { length: 200 }),
    latitude: text("latitude"),
    longitude: text("longitude"),
    locationUpdatedAt: timestamp("location_updated_at"),
    status: userStatusEnum("status").default("offline"),
    lastSeen: timestamp("last_seen").defaultNow(),
    isIncognito: boolean("is_incognito").default(false),
    isHidden: boolean("is_hidden").default(false),
    isBanned: boolean("is_banned").default(false),
    isShadowBanned: boolean("is_shadow_banned").default(false),
    isPremium: boolean("is_premium").default(false),
    premiumExpiresAt: timestamp("premium_expires_at"),
    phoneVerified: boolean("phone_verified").default(false),
    photoVerified: boolean("photo_verified").default(false),
    selfieFileId: varchar("selfie_file_id", { length: 200 }),
    verificationStatus: verificationStatusEnum("verification_status").default(
      "none"
    ),
    trustScore: integer("trust_score").default(0),
    registrationStep: integer("registration_step").default(0),
    registrationFinished: boolean("registration_finished").default(false),
    // Filters stored per user
    filterMinAge: integer("filter_min_age").default(18),
    filterMaxAge: integer("filter_max_age").default(50),
    filterGender: genderEnum("filter_gender"),
    lookingFor: lookingForEnum("looking_for"),    filterDistance: integer("filter_distance").default(50),
    filterVerifiedOnly: boolean("filter_verified_only").default(false),
    filterOnlineOnly: boolean("filter_online_only").default(false),
    // Session state for conversations
    sessionData: jsonb("session_data").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => [
    index("users_telegram_id_idx").on(t.telegramId),
    index("users_city_idx").on(t.city),
    index("users_status_idx").on(t.status),
  ]
);

// ─── Likes ────────────────────────────────────────────────────────────────────
export const likes = pgTable(
  "likes",
  {
    id: serial("id").primaryKey(),
    fromUserId: integer("from_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    toUserId: integer("to_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    isSuperLike: boolean("is_super_like").default(false),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("likes_from_idx").on(t.fromUserId),
    index("likes_to_idx").on(t.toUserId),
    uniqueIndex("likes_unique").on(t.fromUserId, t.toUserId),
  ]
);

// ─── Skips ────────────────────────────────────────────────────────────────────
export const skips = pgTable(
  "skips",
  {
    id: serial("id").primaryKey(),
    fromUserId: integer("from_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    toUserId: integer("to_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("skips_from_idx").on(t.fromUserId),
    uniqueIndex("skips_unique").on(t.fromUserId, t.toUserId),
  ]
);

// ─── Matches ──────────────────────────────────────────────────────────────────
export const matches = pgTable(
  "matches",
  {
    id: serial("id").primaryKey(),
    user1Id: integer("user1_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    user2Id: integer("user2_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("matches_u1_idx").on(t.user1Id),
    index("matches_u2_idx").on(t.user2Id),
    uniqueIndex("matches_unique").on(t.user1Id, t.user2Id),
  ]
);

// ─── Favorites ────────────────────────────────────────────────────────────────
export const favorites = pgTable(
  "favorites",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    favoriteUserId: integer("favorite_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("fav_user_idx").on(t.userId),
    uniqueIndex("fav_unique").on(t.userId, t.favoriteUserId),
  ]
);

// ─── Blocks ───────────────────────────────────────────────────────────────────
export const blocks = pgTable(
  "blocks",
  {
    id: serial("id").primaryKey(),
    blockerId: integer("blocker_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blockedId: integer("blocked_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("block_blocker_idx").on(t.blockerId),
    uniqueIndex("block_unique").on(t.blockerId, t.blockedId),
  ]
);

// ─── Reports ──────────────────────────────────────────────────────────────────
export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  reporterId: integer("reporter_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  reportedId: integer("reported_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  category: reportCategoryEnum("category").notNull(),
  description: text("description"),
  reviewed: boolean("reviewed").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// ─── Meetups ──────────────────────────────────────────────────────────────────
export const meetups = pgTable(
  "meetups",
  {
    id: serial("id").primaryKey(),
    creatorId: integer("creator_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: meetupTypeEnum("type").notNull(),
    title: varchar("title", { length: 200 }),
    description: text("description"),
    city: varchar("city", { length: 100 }),
    latitude: text("latitude"),
    longitude: text("longitude"),
    meetTime: timestamp("meet_time"),
    maxParticipants: integer("max_participants").default(10),
    expiresAt: timestamp("expires_at"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [index("meetup_city_idx").on(t.city)]
);

// ─── Meetup Participants ───────────────────────────────────────────────────────
export const meetupParticipants = pgTable(
  "meetup_participants",
  {
    id: serial("id").primaryKey(),
    meetupId: integer("meetup_id")
      .notNull()
      .references(() => meetups.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    joinedAt: timestamp("joined_at").defaultNow(),
  },
  (t) => [
    index("mp_meetup_idx").on(t.meetupId),
    uniqueIndex("mp_unique").on(t.meetupId, t.userId),
  ]
);

// ─── Notifications ────────────────────────────────────────────────────────────
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 50 }).notNull(),
  message: text("message").notNull(),
  sent: boolean("sent").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// ─── Admin Logs ───────────────────────────────────────────────────────────────
export const adminLogs = pgTable("admin_logs", {
  id: serial("id").primaryKey(),
  adminId: bigint("admin_id", { mode: "number" }).notNull(),
  action: varchar("action", { length: 100 }).notNull(),
  targetUserId: integer("target_user_id").references(() => users.id),
  details: text("details"),
  createdAt: timestamp("created_at").defaultNow(),
});
