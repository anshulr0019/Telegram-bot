# 💕 LinkUp Bot — Complete Setup Guide

> India's most feature-rich Telegram Dating & Social Meetup Bot built with **grammY**, **Next.js**, and **PostgreSQL**.

---

## 📋 Table of Contents

1. [Features Overview](#features)
2. [Architecture](#architecture)
3. [Prerequisites](#prerequisites)
4. [Local Development Setup](#local-setup)
5. [Deploying to Vercel](#vercel-deploy)
6. [Deploying to Railway / Render / VPS](#other-deploy)
7. [Setting up Telegram Webhook](#webhook-setup)
8. [Environment Variables Reference](#env-vars)
9. [Database Setup](#database)
10. [Admin Panel Usage](#admin)
11. [Bot Commands Reference](#commands)
12. [Troubleshooting](#troubleshooting)

---

## ✨ Features Overview {#features}

### 👤 User Profile
- Full step-by-step onboarding (14 steps)
- Name, Age, Gender, City, State, Bio, Occupation
- College/Company, Languages, Height, Relationship Status
- Interest selection (18 categories)
- Upload 1–4 profile photos
- Set primary photo, reorder, delete photos
- Voice introduction (20–30 sec)
- Video introduction (10–15 sec)
- Profile completion percentage tracker
- `/myprofile` command with preview card
- Full edit mode with `/keep` option

### ❤️ Matchmaking
- Smart candidate finding with filters
- Like, Super Like, Skip
- Favorite profiles
- Undo last skip
- Mutual match detection
- Instant match notification with Telegram link
- Instant "like" notification
- Ice breaker messages after match
- Daily active matching

### 📍 Location & Nearby
- Share GPS location
- Nearby users feed with distance display
- Distance filters: 5 / 10 / 25 / 50 / 100 km
- Haversine distance calculation
- City-based fallback search

### 🔍 Advanced Filters
- Age range (min–max)
- Gender preference
- Distance radius
- Verified users only
- Online users only

### 🎉 Meetups & Events
- Create meetups (9 types: Coffee, Bike Ride, Car Meet, Study, Coding, Gym, Cricket, Football, Weekend)
- Browse nearby meetups by city
- Join meetups
- Event expiry timer (24h after event time)
- Creator notifications when someone joins
- My meetups dashboard
- Cancel meetup

### 🟢 User Status
- Online / Offline / Busy / Invisible
- Incognito browsing mode
- Hide/show profile toggle
- Last seen tracking

### 🛡️ Safety & Moderation
- Block user
- Report user (6 categories: Spam, Fake Profile, Harassment, Inappropriate Content, Scam, Other)
- Delete account
- Admin ban / unban / shadow ban
- Rate limiting on all messages
- Community guidelines

### ✅ Verification
- Selfie verification (admin reviewed)
- Phone verification (ready for OTP integration)
- Verified badge display
- Trust score system

### 🔔 Notifications
- Like notification
- Match notification
- Super like notification
- Meetup join notification
- Verification status updates

### 🛡️ Admin Panel
- Live statistics (users, matches, likes, meetups)
- Pending reports queue
- Ban / Unban users
- Shadow ban
- Broadcast to all users

---

## 🏗️ Architecture {#architecture}

```
linkup-bot/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── bot/route.ts      ← Telegram Webhook Handler
│   │   │   └── health/route.ts   ← Health Check
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx              ← Admin Dashboard
│   ├── bot/
│   │   ├── index.ts              ← Bot Factory + Setup
│   │   ├── types.ts              ← TypeScript Types
│   │   ├── constants.ts          ← Interests, States, Languages, etc.
│   │   ├── db.ts                 ← DB Helper Functions
│   │   ├── keyboards.ts          ← All Inline & Reply Keyboards
│   │   ├── utils.ts              ← Profile Cards, Helpers
│   │   ├── conversations/
│   │   │   ├── registration.ts   ← Full 14-step onboarding
│   │   │   ├── editProfile.ts    ← Edit any profile field
│   │   │   ├── createMeetup.ts   ← Meetup creation flow
│   │   │   └── verification.ts   ← Selfie verification flow
│   │   └── handlers/
│   │       ├── commands.ts       ← /start, /find, /help, etc.
│   │       ├── find.ts           ← Like, Skip, Super Like, Match
│   │       ├── profile.ts        ← Photo management, profile editing
│   │       ├── settings.ts       ← Filters, location, status
│   │       ├── meetups.ts        ← Meetup CRUD
│   │       └── admin.ts          ← Admin commands
│   └── db/
│       ├── index.ts              ← Drizzle DB connection
│       └── schema.ts             ← Full DB schema (11 tables)
├── .env                          ← Environment variables
├── drizzle.config.json           ← Drizzle config
└── README.md                     ← This file
```

**Tech Stack:**
- **Runtime:** Next.js 16 (App Router) on Node.js
- **Bot Framework:** grammY v2 with webhook mode
- **Database:** PostgreSQL via Drizzle ORM
- **Hosting:** Vercel (recommended) or any Node.js host

---

## 📋 Prerequisites {#prerequisites}

1. **Node.js** v18 or higher
2. **PostgreSQL** database (local or cloud)
3. **Telegram Bot Token** from [@BotFather](https://t.me/BotFather)
4. **A public HTTPS URL** for webhook (Vercel/Render/ngrok for dev)

---

## 💻 Local Development Setup {#local-setup}

### Step 1: Clone & Install

```bash
git clone <your-repo-url>
cd linkup-bot
npm install
```

### Step 2: Set up PostgreSQL

**Option A — Local PostgreSQL:**
```bash
# Install PostgreSQL
sudo apt install postgresql  # Ubuntu/Debian
brew install postgresql      # macOS

# Create database
psql -U postgres
CREATE DATABASE linkup_db;
\q
```

**Option B — Use Neon (Free Cloud PostgreSQL):**
1. Go to [neon.tech](https://neon.tech) → Sign up free
2. Create a new project → Copy connection string
3. Set `DATABASE_URL` to that connection string

### Step 3: Configure Environment

```bash
cp .env.example .env
```

Edit `.env`:
```env
DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/linkup_db
BOT_TOKEN=1234567890:ABCDEF...
BOT_USERNAME=@YourLinkUpBot
WEBHOOK_URL=https://your-domain.com
SETUP_SECRET=myverysecretkey123
ADMIN_IDS=5453336688
```

### Step 4: Apply Database Schema

```bash
npx drizzle-kit push
```

You should see: `[✓] Changes applied`

### Step 5: Run Development Server

```bash
npm run dev
```

### Step 6: Expose Local Server for Webhook

Install [ngrok](https://ngrok.com):
```bash
npm install -g ngrok
ngrok http 3000
```

Copy the HTTPS URL (e.g., `https://abc123.ngrok.io`) and:
1. Set `WEBHOOK_URL=https://abc123.ngrok.io` in `.env`
2. Restart dev server: `npm run dev`

### Step 7: Register Webhook

```bash
curl "https://abc123.ngrok.io/api/bot?setup=myverysecretkey123"
```

Expected response: `{"ok":true,"message":"Webhook set to https://..."}`

### Step 8: Test the Bot

Open Telegram → Find your bot → Send `/start`

---

## 🚀 Deploying to Vercel {#vercel-deploy}

Vercel is the **recommended** hosting option (free tier works great!).

### Step 1: Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/yourusername/linkup-bot.git
git push -u origin main
```

### Step 2: Create Vercel Project

1. Go to [vercel.com](https://vercel.com) → Sign up / Login
2. Click **"New Project"**
3. Import your GitHub repository
4. Click **"Deploy"** (it auto-detects Next.js)

### Step 3: Set Environment Variables in Vercel

In your Vercel project → **Settings** → **Environment Variables**, add:

| Variable | Value |
|----------|-------|
| `DATABASE_URL` | Your PostgreSQL connection string |
| `BOT_TOKEN` | Your Telegram bot token |
| `BOT_USERNAME` | @YourBotUsername |
| `WEBHOOK_URL` | `https://your-project.vercel.app` |
| `SETUP_SECRET` | A random secret string |
| `ADMIN_IDS` | Your Telegram ID (comma-separated for multiple) |

### Step 4: Get Your PostgreSQL Database

**Recommended: Neon (free)**
1. [neon.tech](https://neon.tech) → Create account
2. New project → Copy connection string
3. Set as `DATABASE_URL` in Vercel

**Alternative: Supabase (free)**
1. [supabase.com](https://supabase.com) → New project
2. Settings → Database → Copy connection string
3. Replace `[YOUR-PASSWORD]` in the string

### Step 5: Apply DB Schema on Vercel

After deployment, run schema push from your local machine (pointing to cloud DB):

```bash
# Temporarily set DATABASE_URL to your cloud DB
DATABASE_URL="postgresql://..." npx drizzle-kit push
```

### Step 6: Register Webhook

```bash
curl "https://your-project.vercel.app/api/bot?setup=your_setup_secret"
```

### Step 7: Verify It Works

1. Open your bot in Telegram
2. Send `/start`
3. Complete registration!

---

## 🖥️ Deploying to Railway / Render / VPS {#other-deploy}

### Railway (Recommended alternative, has free tier)

1. Go to [railway.app](https://railway.app)
2. New Project → Deploy from GitHub
3. Add PostgreSQL plugin (Railway provides this)
4. Set environment variables (same as Vercel)
5. Railway auto-deploys on push

**Get PostgreSQL URL:** In Railway → PostgreSQL plugin → Variables tab → `DATABASE_URL`

### Render (Free tier available)

1. Go to [render.com](https://render.com)
2. New → Web Service → Connect GitHub
3. Build Command: `npm run build`
4. Start Command: `npm start`
5. Add environment variables
6. Create a PostgreSQL database in Render (free 90 days)

### VPS (DigitalOcean / Linode / AWS EC2)

```bash
# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install PostgreSQL
sudo apt install postgresql postgresql-contrib

# Clone and setup
git clone your-repo
cd linkup-bot
npm install
npm run build

# Install PM2 for process management
npm install -g pm2

# Start with PM2
pm2 start npm --name "linkup-bot" -- start
pm2 save
pm2 startup

# Setup Nginx reverse proxy
sudo apt install nginx
sudo nano /etc/nginx/sites-available/linkup-bot
```

**Nginx config:**
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
# Enable site and get SSL
sudo ln -s /etc/nginx/sites-available/linkup-bot /etc/nginx/sites-enabled/
sudo certbot --nginx -d your-domain.com
sudo systemctl restart nginx
```

---

## 🔗 Setting up Telegram Webhook {#webhook-setup}

### Step 1: Create Bot with BotFather

1. Open [@BotFather](https://t.me/BotFather) on Telegram
2. Send `/newbot`
3. Choose a name: `LinkUp Bot`
4. Choose username: `LinkUpIndiaBot` (must end in `bot`)
5. Copy the token: `1234567890:ABCDEF...`

### Step 2: Configure BotFather Settings

```
/setprivacy    → Disable (so bot can read all messages in groups if needed)
/setpicture    → Upload a nice bot avatar
/setdescription → "India's Social Dating & Meetup Bot 💕"
/setabouttext  → "Find matches, create meetups, make connections!"
```

### Step 3: Register Webhook via API

```bash
curl "https://YOUR_APP_URL/api/bot?setup=YOUR_SETUP_SECRET"
```

### Step 4: Verify Webhook Registration

```bash
curl "https://api.telegram.org/bot<YOUR_TOKEN>/getWebhookInfo"
```

Expected response:
```json
{
  "ok": true,
  "result": {
    "url": "https://your-app.vercel.app/api/bot",
    "has_custom_certificate": false,
    "pending_update_count": 0
  }
}
```

### Step 5: Delete Webhook (if needed)

```bash
curl "https://api.telegram.org/bot<YOUR_TOKEN>/deleteWebhook"
```

---

## 🌍 Environment Variables Reference {#env-vars}

Create a `.env` file in the root of the project:

```env
# ─── Database ─────────────────────────────────────────────────────────────────
DATABASE_URL=postgresql://user:password@host:5432/dbname

# ─── Telegram ─────────────────────────────────────────────────────────────────
BOT_TOKEN=1234567890:ABCDEF-ghijklmnop
BOT_USERNAME=@YourLinkUpBot

# ─── Webhook ──────────────────────────────────────────────────────────────────
WEBHOOK_URL=https://your-app.vercel.app
# This is appended with /api/bot automatically

# ─── Security ─────────────────────────────────────────────────────────────────
SETUP_SECRET=choose_a_random_string_here_nobody_can_guess

# ─── Admin ────────────────────────────────────────────────────────────────────
ADMIN_IDS=5453336688
# Multiple admins: ADMIN_IDS=111111111,222222222,333333333
```

### How to find your Telegram ID:
1. Message [@userinfobot](https://t.me/userinfobot) on Telegram
2. It will reply with your user ID

---

## 🗃️ Database Setup {#database}

### Schema Overview (11 Tables)

| Table | Purpose |
|-------|---------|
| `users` | All user profiles, settings, filters |
| `likes` | Who liked whom (+ super likes) |
| `skips` | Who skipped whom |
| `matches` | Mutual matches |
| `favorites` | Saved/favorited profiles |
| `blocks` | Blocked users |
| `reports` | User reports |
| `meetups` | Meetup events |
| `meetup_participants` | Who joined which meetup |
| `notifications` | Notification history |
| `admin_logs` | Admin action history |

### Apply Schema

```bash
npx drizzle-kit push
```

### View Schema

```bash
npx drizzle-kit studio
```
Opens at http://local.drizzle.studio

### Reset Database (⚠️ Deletes all data!)

```bash
psql postgresql://user:pass@host/db -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
npx drizzle-kit push
```

### Useful SQL Queries

```sql
-- Total users
SELECT count(*) FROM users WHERE registration_finished = true;

-- Active users today
SELECT count(*) FROM users WHERE last_seen > NOW() - INTERVAL '24 hours';

-- Top cities
SELECT city, count(*) FROM users GROUP BY city ORDER BY count DESC LIMIT 10;

-- Recent matches
SELECT * FROM matches ORDER BY created_at DESC LIMIT 10;

-- Pending reports
SELECT * FROM reports WHERE reviewed = false;

-- Ban a user
UPDATE users SET is_banned = true WHERE telegram_id = 123456789;
```

---

## 🛡️ Admin Panel Usage {#admin}

### Access Admin Panel

Send `/admin` from your Telegram account (only works if your ID is in `ADMIN_IDS`).

### Admin Commands

| Command | Description |
|---------|-------------|
| `/admin` | Open admin panel |
| `/approve_<userId>` | Approve selfie verification |
| `/reject_<userId>` | Reject selfie verification |
| `/ban_<userId> <reason>` | Ban a user |
| `/unban_<userId>` | Unban a user |
| `/shadow_<userId>` | Shadow ban (invisible to others) |
| `/broadcast <message>` | Send message to all users |

### Examples

```
/ban_42 Sending inappropriate content
/approve_157
/broadcast Hello everyone! New features are live! 🎉
```

### Verification Workflow

1. User sends selfie via **⚙️ Settings → ✅ Verification → 📸 Selfie Verify**
2. Admin receives selfie + review commands
3. Admin sends `/approve_<userId>` or `/reject_<userId>`
4. User receives notification automatically

---

## 📋 Bot Commands Reference {#commands}

### User Commands

| Command | Description |
|---------|-------------|
| `/start` | Register or return to main menu |
| `/find` | Start finding matches |
| `/myprofile` or `/me` | View and edit your profile |
| `/meetups` | Browse and create meetups |
| `/favorites` | View favorited profiles |
| `/nearby` | Find users near you (requires GPS) |
| `/settings` | Manage filters, location, status |
| `/help` | Help message |

### Main Menu Buttons

| Button | Action |
|--------|--------|
| 🔍 Find | Browse profiles |
| 👤 My Profile | Profile management |
| 🎉 Meetups | Meetup events |
| 🔔 Notifications | Recent activity |
| ⚙️ Settings | Preferences & filters |
| ❓ Help | Help info |

### Registration Flow (14 Steps)

1. 👤 Name
2. 🎂 Age
3. ⚧ Gender
4. 🗺️ State (Indian states)
5. 🏙️ City
6. 💼 Occupation
7. 🎓 College/Company *(optional)*
8. 🗣️ Languages spoken
9. 📏 Height *(optional)*
10. 📖 Bio (10–300 characters)
11. 🎯 Interests (select multiple)
12. 📸 Profile photos (1–4)
13. 🎙️ Voice introduction *(optional)*
14. 🎥 Video introduction *(optional)*

---

## 🔧 Troubleshooting {#troubleshooting}

### Bot not responding

1. Check webhook is set: `curl https://api.telegram.org/bot<TOKEN>/getWebhookInfo`
2. Check app is running: `curl https://your-app.com/api/health`
3. Check environment variables are set correctly
4. Look at Vercel/Railway logs for errors

### Database connection error

```bash
# Test connection
psql "postgresql://user:pass@host:5432/db" -c "SELECT 1"

# Check DATABASE_URL format
# Correct: postgresql://user:password@host:5432/dbname
# Wrong: postgres://...  (use postgresql://)
```

### "BOT_TOKEN environment variable is not set"

- In Vercel: Settings → Environment Variables → Add BOT_TOKEN
- In local: Check `.env` file exists and has BOT_TOKEN
- Restart the server after adding env vars

### Webhook 403 / 401 error

- Your `SETUP_SECRET` in the URL doesn't match the env variable
- Example: `curl "https://app.com/api/bot?setup=correct_secret"`

### Schema not applied

```bash
npx drizzle-kit push
# If error, check DATABASE_URL is correct
```

### Rate limit errors from Telegram

- The bot has built-in rate limiting via `@grammyjs/ratelimiter`
- If broadcasting, there's a 50ms delay between messages
- Telegram allows ~30 messages/second to different chats

### Conversations not working

- Make sure grammY and @grammyjs/conversations are installed:
  ```bash
  npm install grammy @grammyjs/conversations @grammyjs/ratelimiter
  ```
- Sessions must be initialized before conversations middleware

### "No one found" in /find

- Not enough registered users in your city
- User may have blocked/liked everyone
- Check filters aren't too restrictive (⚙️ Settings → Filters)
- Check gender filter matches available users

---

## 🚀 Going Live Checklist

- [ ] Bot token obtained from BotFather
- [ ] Database created and schema applied (`npx drizzle-kit push`)
- [ ] All environment variables set
- [ ] App deployed to Vercel/Railway/Render
- [ ] Webhook registered: `GET /api/bot?setup=<secret>`
- [ ] Webhook verified: `getWebhookInfo` returns your URL
- [ ] Admin ID configured in `ADMIN_IDS`
- [ ] Test registration flow with `/start`
- [ ] Test `/find` flow
- [ ] Test `/meetups` flow
- [ ] Test admin commands with `/admin`

---

## 📞 Support

If you encounter issues:
1. Check the Troubleshooting section above
2. Check Vercel/Railway deployment logs
3. Verify webhook with: `https://api.telegram.org/bot<TOKEN>/getWebhookInfo`
4. Test DB: `npx drizzle-kit studio` 

---

## 📄 License

MIT License — Free to use, modify, and distribute.

---

*Built with ❤️ using [grammY](https://grammy.dev), [Next.js](https://nextjs.org), [Drizzle ORM](https://orm.drizzle.team), and [PostgreSQL](https://postgresql.org)*
