# ShafinBD Jobs — PostgreSQL Self-Hosting & Server Migration Guide

> **Architecture:**
> - **Frontend:** Vercel (`https://www.jobs.shafinbd.com`)
> - **Authentication:** Firebase Authentication ONLY (Google / Email / Phone → JWT ID Token; **zero Firestore usage**)
> - **Backend API + Master Database:** Express 5 + PostgreSQL 16 (Runs on your **Local Windows PC** today, and migrates in 10 minutes to **Oracle Cloud Free ARM VM** or a **Mini PC**)
> - **Public HTTPS Bridge (No Static IP / Port Forwarding Needed):** Cloudflare Tunnel (`https://jobs-api.shafinbd.com` — **Important:** use a single-level subdomain like `jobs-api.shafinbd.com` or `api.shafinbd.com`, NOT a 2nd-level subdomain like `api.jobs.shafinbd.com`, because Cloudflare Free Universal SSL only covers `*.shafinbd.com`!)

---

## Step 1: Local Windows PC Setup (Choose Option A or Option B)

### Option A — Native PostgreSQL 16 (Fastest on Windows, No Reboot)
Open PowerShell as Administrator and run:
```powershell
winget install PostgreSQL.PostgreSQL.16
winget install Cloudflare.cloudflared
```
During install (or via pgAdmin / `psql`), create database `shafinbd_jobs` and user `shafinbd`.

### Option B — Docker Desktop (Recommended for Identical Local ↔ Server Parity)
```powershell
winget install Docker.DockerDesktop
```
Then inside `c:\shafinbdjobs`:
```powershell
docker compose up -d postgres
```

---

## Step 2: Configure `.env`

Copy `.env.example` to `.env` and fill in:
```env
DATABASE_URL=postgresql://shafinbd:your_strong_password@127.0.0.1:5432/shafinbd_jobs
ALLOWED_ORIGINS=https://www.jobs.shafinbd.com,https://jobs.shafinbd.com,http://localhost:3000,http://localhost:5173

# Firebase Auth ONLY (used to verify user JWTs via admin.auth().verifyIdToken)
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxx@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

---

## Step 3: Initialize Database Schema, Seed Taxonomy & Import Questions

Run these commands from `c:\shafinbdjobs`:
```powershell
# 1. Create all 11 tables + pg_trgm Bangla Smart Search indexes
npm run db:migrate

# 2. Seed all 19 Bangladesh Job Prep subjects/tracks + full Bangla recursive subtopic tree
npm run db:seed

# 3. Import category-wise .jsonl questions (deduplicated via SHA-256 duplicate_hash)
npm run db:import -- dataset/sample
```

Verify PostgreSQL API health:
```powershell
npm run dev
# Visit: http://localhost:3000/api/pg/health
# Visit: http://localhost:3000/api/pg/taxonomy
# Visit: http://localhost:3000/api/pg/questions?search=চর্যাপদ
```

---

## Step 4: Expose Local PC Safely to Vercel via Cloudflare Tunnel

1. Log in to Cloudflare Zero Trust Dashboard → **Networks → Tunnels → Create a Tunnel** (`shafinbd-api`).
2. Add a Public Hostname:
   - Subdomain: `jobs-api`, Domain: `shafinbd.com` → `https://jobs-api.shafinbd.com` (1st-level subdomain covered by Free Cloudflare Universal SSL; avoid 2nd-level `api.jobs.shafinbd.com` which requires paid Advanced Certificate Manager).
   - Service URL: `http://localhost:3000` (or `http://api:3000` if running inside Docker Compose).
3. Start the tunnel on your PC:
   - Native: `cloudflared service install <YOUR_TUNNEL_TOKEN>`
   - Docker: set `CLOUDFLARE_TUNNEL_TOKEN=...` in `.env` and run `docker compose --profile tunnel up -d`.
4. In **Vercel Dashboard → Project Settings → Environment Variables**, set:
   ```env
   VITE_API_BASE_URL=https://jobs-api.shafinbd.com
   ```
   Redeploy Vercel — now your Vercel frontend securely talks to your self-hosted PostgreSQL backend!

---

## Step 5: Daily Backups & 10-Minute Migration to Oracle Free VM / Mini PC

### Create a Backup Anytime
```powershell
npm run db:backup
```
Creates a timestamped `.sql` (via `pg_dump`) or portable `.jsonl` inside `backups/`. Sync `backups/` automatically to Google Drive or Cloudflare R2.

### Move to Oracle Cloud Always Free ARM VM (4 OCPU / 24GB RAM) or Mini PC
1. Install Docker + Docker Compose on the new Ubuntu server.
2. Clone your repo + copy `.env` + copy your latest backup file from `backups/`.
3. Start the stack:
   ```bash
   docker compose --profile tunnel up -d
   npm run db:migrate
   # Restore SQL backup:
   docker exec -i shafinbd-postgres psql -U shafinbd -d shafinbd_jobs < backups/shafinbd-YYYY-MM-DD.sql
   ```
4. Stop `cloudflared` on your old PC. Traffic for `https://api.jobs.shafinbd.com` switches seamlessly with **zero Vercel code changes**!
