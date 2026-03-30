# Spec: Prode 2026 — V1
*Date*: 2026-03-29
*Status*: Confirmed

## Purpose
A closed-group World Cup 2026 prediction game for ~20 users with AI-assisted predictions, live leaderboard, and prize pool management.

## Background
World Cup 2026 runs June 11 – July 19, 2026. 48 teams, 110 matches. Users pay an entry fee (managed manually by admin), submit score predictions before kickoff, and earn points based on accuracy. Top 3 win a share of the prize pool (60/30/10).

## Requirements

### Auth
- *R1*: Users sign in via Google OAuth or email magic link (Supabase Auth)
- *R2*: Session persists via middleware; protected routes redirect to /login

### League
- *R3*: Admin creates one league with name, entry_fee, and prize_split
- *R4*: Admin shares an invite link; users join via token
- *R5*: Admin manually marks members as paid
- *R6*: Prize pool = entry_fee × paid member count

### Matches
- *R7*: All 110 WC 2026 matches are seeded into the DB with kickoff times and round metadata
- *R8*: Admin toggles predictions_open per match (or round)
- *R9*: Match results sync automatically from API-Football every 5 minutes once started

### Predictions
- *R10*: Each user gets one AI-generated prediction set (Claude Sonnet), seeded on first open of predictions page
- *R11*: Users can edit home/away score predictions until 1 hour before kickoff
- *R12*: Predictions lock automatically at kickoff − 1h (locked_at set in DB)

### Scoring
- *R13*: Exact score = full points; correct result = half points (rounded); wrong = 0
- *R14*: Points scale by round: Group 3/1, R32 4/2, R16 5/2, QF 6/3, SF 8/4, Final 10/5
- *R15*: ET goals count; penalty shootout winner = correct result (scores treated as 0–0 AET)

### Leaderboard
- *R16*: Rankings computed via SQL view (total_points, exact_scores, rank)
- *R17*: Prize projection shown: top 3 share pool at 60/30/10

### AI Features
- *R18*: Admin triggers batch prediction generation (Claude Sonnet) for all open matches
- *R19*: Per-match "analyst take" on user's prediction (Claude Haiku, ≤3 sentences)
- *R20*: "How do I climb?" explainer for user's leaderboard position (Claude Haiku)

### Email
- *R21*: Daily matchday summary email sent at 23:00 to all paid members
- *R22*: Dedup guard prevents duplicate sends (email_logs table)

### Admin Panel
- *R23*: Admin can view all members, payment status, and toggle paid flag
- *R24*: Admin can enter/edit match results manually
- *R25*: Admin can toggle predictions_open for matches
- *R26*: Admin sees paid count and member count at a glance

## Edge Cases
- *E1*: User visits /admin with no league → show setup prompt (not blank error)
- *E2*: Prediction submitted after lock time → rejected (predictions_open = false)
- *E3*: Match result ties in ranking → resolved by exact_scores count, then first_submitted_at
- *E4*: Prize pool = 0 if no paid members (no divide-by-zero)
- *E5*: AI batch generation called with no open matches → graceful no-op

## Acceptance Criteria
- *AC1* (R1): Given unauthenticated user, When visiting /home, Then redirected to /login
- *AC2* (R3): Given admin with no league, When visiting /admin, Then shown league creation form
- *AC3* (R7): Given seeded DB, When admin visits /admin, Then sees match list with kickoff times
- *AC4* (R10): Given user with no predictions, When visiting /predictions, Then AI predictions seeded and shown
- *AC5* (R11): Given match kicking off in 30min, When user tries to edit prediction, Then edit blocked
- *AC6* (R13-14): Given exact Group stage score, When result confirmed, Then user earns 3 pts
- *AC7* (R16): Given 5 users with points, When visiting /leaderboard, Then correct rank order shown
- *AC8* (R21): Given matchday at 23:00, When cron fires, Then each paid member receives one email

## Out of Scope
- Automated payments (Stripe etc.)
- Push/real-time notifications
- Multiple leagues per admin
- Knockout bracket prediction (separate from score predictions)
- Mobile app

## Open Questions
- ~~How are knockout matches seeded before matchups are known?~~ → Admin toggles predictions_open round-by-round as matchups confirm; team names updated after group stage
