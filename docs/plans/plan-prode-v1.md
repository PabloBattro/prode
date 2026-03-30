# Feature Implementation Plan — Prode 2026 V1
*Overall Progress:* 95%
*Spec:* docs/specs/spec-prode-v1.md

## TLDR
Full-stack World Cup 2026 prediction game. Core product is built and compiling. Remaining work: league creation UI, match schedule seed, and external config (Google OAuth + Vercel).

## Critical Decisions
- No automated payments — admin manually marks paid (simplifies V1)
- AI predictions seeded once per user on first /predictions open (not re-generated)
- Rankings computed via SQL view on read — fine for ≤20 users
- Knockout match predictions open round-by-round as admin confirms matchups
- Cron jobs via Vercel cron (vercel.json); guarded by CRON_SECRET

## Requirement Mapping
| Task | Spec Requirements |
|------|-------------------|
| Auth flow | R1, R2 |
| League creation | R3 |
| Invite + join flow | R4 |
| Payment management | R5, R6 |
| Match seed script | R7 |
| Admin match management | R8, R25 |
| Results sync cron | R9 |
| AI prediction seeding | R10 |
| Prediction editor + lock | R11, R12 |
| Scoring engine | R13, R14, R15 |
| Leaderboard + prize projection | R16, R17 |
| AI match take + climb explainer | R19, R20 |
| Admin batch AI generation | R18 |
| Matchday email cron | R21, R22 |
| Admin panel (members + results) | R23, R24, R26 |

## Tasks

### Infrastructure & Config
- [x] 🟩 *Step 1: Supabase schema*
  - [x] 🟩 All tables, RLS policies, rankings view deployed
- [x] 🟩 *Step 2: Next.js project scaffold*
  - [x] 🟩 App Router, Tailwind v4, shadcn/ui, TypeScript strict
- [x] 🟩 *Step 3: Supabase client helpers*
  - [x] 🟩 Browser client, server client, middleware session refresh
- [x] 🟩 *Step 4: Middleware + route protection*
  - [x] 🟩 Auth guard on all routes except /login, /join, /auth, /api
- [ ] 🟥 *Step 5: Google OAuth config*
  - [ ] 🟥 Enable Google provider in Supabase Auth dashboard
  - [ ] 🟥 Set redirect URL: `https://<domain>/auth/callback`
  - [ ] 🟥 Add `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` to Vercel env
- [ ] 🟥 *Step 6: Vercel deploy*
  - [ ] 🟥 Connect GitHub repo to Vercel
  - [ ] 🟥 Set all env vars: `RESEND_API_KEY`, `API_FOOTBALL_KEY`, `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`
  - [ ] 🟥 Verify cron jobs active in Vercel dashboard

### Auth
- [x] 🟩 *Step 7: Login page*
  - [x] 🟩 Google OAuth + email magic link
  - [x] 🟩 Auth callback route (/auth/callback)

### League
- [x] 🟩 *Step 8: League data model + RLS*
  - [x] 🟩 leagues, league_members tables with policies
- [x] 🟩 *Step 9: League creation UI (/admin/setup)*
  - [x] 🟩 Form: league name, entry_fee, prize_split (60/30/10 default)
  - [x] 🟩 POST /api/admin/create-league → insert league + add admin as member
  - [x] 🟩 Redirect to /admin on success
- [x] 🟩 *Step 10: Invite + join flow*
  - [x] 🟩 /join/[token] public page
  - [x] 🟩 Token validated, user added to league_members on join

### Matches
- [x] 🟩 *Step 11: Match data model*
  - [x] 🟩 matches, match_results tables
- [x] 🟩 *Step 12: Match schedule seed*
  - [x] 🟩 POST /api/admin/seed-matches — fetches WC 2026 fixtures from API-Football
  - [x] 🟩 Upserts all matches with kickoff_at, round, group_name, api_football_id

### Predictions
- [x] 🟩 *Step 13: AI prediction generation (batch)*
  - [x] 🟩 lib/ai/generate-predictions.ts (Claude Sonnet)
  - [x] 🟩 POST /api/admin/generate-predictions
- [x] 🟩 *Step 14: Prediction editor*
  - [x] 🟩 /predictions page — AI-seeded, grouped by round
  - [x] 🟩 Score inputs, lock enforcement (1h before kickoff)
  - [x] 🟩 AI confidence badges

### Scoring
- [x] 🟩 *Step 15: Scoring engine*
  - [x] 🟩 lib/scoring/calculate.ts — exact/result/zero with round multipliers
  - [x] 🟩 Plugged into cron/sync-results after result confirmed

### Leaderboard
- [x] 🟩 *Step 16: Rankings view + leaderboard UI*
  - [x] 🟩 SQL rankings view
  - [x] 🟩 /leaderboard — standings + prize projection

### AI Features
- [x] 🟩 *Step 17: Per-match analyst take*
  - [x] 🟩 POST /api/ai/match-take (Claude Haiku)
- [x] 🟩 *Step 18: Climb explainer*
  - [x] 🟩 GET /api/ai/standings (Claude Haiku)

### Email
- [x] 🟩 *Step 19: Matchday email cron*
  - [x] 🟩 POST /api/cron/matchday-emails — daily 23:00, dedup guarded
  - [x] 🟩 HTML templates (matchday summary)

### Admin Panel
- [x] 🟩 *Step 20: Admin panel*
  - [x] 🟩 Member list with paid toggle
  - [x] 🟩 Match result entry
  - [x] 🟩 Predictions open toggle
  - [x] 🟩 Fix predictionsCount (hardcoded 0 → real count)

### Results Sync
- [x] 🟩 *Step 21: API-Football sync cron*
  - [x] 🟩 GET /api/cron/sync-results — every 5min via Vercel cron

## Remaining Work Summary

| Item | Type | Owner |
|------|------|-------|
| Google OAuth config in Supabase dashboard | Config | Human |
| Vercel deploy + env vars | Deploy | Human |
| ~~League creation UI + API endpoint~~ | ~~Code~~ | ~~Done~~ |
| ~~Match schedule seed script~~ | ~~Code~~ | ~~Done~~ |
| ~~Fix predictionsCount in admin~~ | ~~Code~~ | ~~Done~~ |
