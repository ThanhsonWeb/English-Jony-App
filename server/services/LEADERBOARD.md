# Leaderboard API

`GET /api/v1/leaderboard` uses the existing authentication middleware.

Query parameters match the current rank UI:

- `period=week|month` (default `month`)
- `timeframe=current|previous` (default `current`)
- `limit=1..100` (default `10`)

The response is `{ status: "success", data: { ... } }`:

```json
{
  "period": "week",
  "timeframe": "current",
  "timeZone": "Asia/Ho_Chi_Minh",
  "start": "2026-09-13T17:00:00.000Z",
  "end": "2026-09-20T17:00:00.000Z",
  "limit": 10,
  "totalRanked": 1,
  "leaderboard": [
    {
      "id": "user-id",
      "rank": 1,
      "name": "Learner",
      "avatar": "/avatars/learner.png",
      "periodXp": 50,
      "lifetimeXp": 1200,
      "isCurrentUser": true
    }
  ],
  "currentUser": {
    "id": "user-id",
    "rank": 1,
    "name": "Learner",
    "avatar": "/avatars/learner.png",
    "periodXp": 50,
    "lifetimeXp": 1200,
    "isCurrentUser": true
  }
}
```

The signed-in user is always returned separately, including outside `limit`.
Without period XP they have `rank: null` and `periodXp: 0`; they are not inserted
into the ranked list. Lifetime XP comes from `User.totalXp`, defaulting to zero
for legacy records. Avatar comes from `User.avatar`, then falls back to the
Google photo in `User.photo`; missing photos return `""`.

XP is summed from `XPEvent.earnedAt >= start && earnedAt < end`, not `dayKey`,
activity counts, or the user's lifetime total. Weeks begin Monday at midnight
in Vietnam. Months begin on the first day. UTC boundaries are returned above.
Period boundaries and the clock are server-controlled; client-supplied dates are not used.

Positions are sequential, ordered by period XP descending, then ObjectId
ascending for stable ties. Deleted users are removed before assigning positions.
A single aggregation produces the list, current user's position, and count.
Only public identity and XP fields are returned; no email or authentication data.
Responses are private and not cacheable by shared caches.

The pipeline uses the existing `earnedAt` XPEvent index and MongoDB 5.0+
window functions. It aggregates all qualifying users before taking the top list;
materialized rankings/caching can be considered later if volume requires it.

Every leaderboard entry and `currentUser` also includes level fields, calculated
by `utils/learnerLevel.js` from `User.totalXp` alone. Period filters do not affect level.

- Level starts: thresholds for levels 1–20 are defined in `utils/learnerLevel.js`.
- `currentLevelXp`: lifetime XP minus the current level's starting threshold.
- `nextLevelXp`: XP required to complete this level, or `null` at level 20.
- `nextLevelTotalXp`: lifetime XP target for the next level, or `null` at level 20.
- `xpToNextLevel`: XP remaining until the next level, or `null` at level 20.
- `progressPercent`: progress within the level (0–100); level 20 is always 100.

For example, 1422 lifetime XP returns `level: 5`, `currentLevelXp: 22`,
`nextLevelXp: 600`, `nextLevelTotalXp: 2000`, `xpToNextLevel: 578`,
and `progressPercent: 22 / 600 * 100`. At 27500 XP it returns level 20,
0 current-level XP, no next level, and 100% progress. Further XP is retained.
No separate level field is stored in MongoDB and no migration is needed.

The rank frontend consumes these fields directly.

Every returned user also has `streakDays` and `completedWeekdays` (seven booleans,
Monday through Sunday for the current Vietnam week). These describe current
study activity, independent of the selected XP ranking period.

Only StudyActivity records with `hasQualifiedStudy: true` count. The streak
counts backward from today if qualified, otherwise from yesterday, stopping at
the first missing day. Future days are excluded. Dates use Asia/Ho_Chi_Minh.

Successful dialogue completion, including a replay awarding zero XP, marks the
day inside the completion transaction. `firstStudyAt` and `lastStudyAt` retain
the earliest and latest completion timestamps. Qualification never increments
`count`: existing values remain intact and new qualification-only rows start at
zero. The legacy activity endpoint still increments count without qualifying
the day. Old activity records are not backfilled into streaks. No vocabulary
XP changes are included.

## Daily quests and badges

`GET /api/v1/leaderboard/goals` (login required) returns the signed-in learner's counts only:
`today` (`dialogue`, `vocabulary`, `speaking`, `bonus`; Vietnam day) and `badges`
(`longestStreak`, `masteredWords`, `spokenSentences`, `toppedAWeek`) and `tree`.

The tree: each finished quest gives 1 drop of water, and all three give 1 more (once a day, kept until used), and
`POST /api/v1/leaderboard/tree/water` turns 1 drop into 1 growth (409 when there is none). Stages
start at 0, 3, 10, 25 and 50 growth. Water is granted after each learning action; reading the goals
also adds any drop that was missed. The tree never shrinks and gives no XP.

At 50 growth the tree is full-grown and takes no more water. `POST /api/v1/leaderboard/tree/plant` with a
`kind` (`peach`, `orange`, `sunflower` or `cactus`) moves it to the learner's garden and starts a new seed;
spare water stays. It returns 409 before the tree is full-grown. `GET /api/v1/leaderboard/tree` returns the
growing tree and the garden, newest first.

The public profile with `?period=all` also returns `badges`, the growing `tree` (no water or dates) and `treesGrown`.

Each Vietnam day everyone gets the same three quests, one per group (`questsForDay`): dialogue
(1 exercise, 3 exercises, or 1 fill-in / word-order exercise), vocabulary (10 rewarded reviews,
5 right Quiz answers, 3 words written right, or 3 new words) and speaking (3 or 5 passed
sentences). Groups take turns, so no quest repeats on the next day. `today.quests` lists
`{ id, goal, value }`.
Replayed exercises, sentences, Quiz and Writing words count too (once each per day, kept in
`StudyActivity.quest*` fields) but earn no XP of their own.
Finishing all three pays +50 XP once per day (`sourceType: "daily_quest"`), right after the
learning action that completes the last one.

Entries, `currentUser` and public profiles include `isPro` (Pro active now). The end date is never returned here.
