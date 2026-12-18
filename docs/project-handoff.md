# UWR Training Tracker — Project Handoff

Self-contained context for any agent continuing this project. Paste this in and
you'll have everything needed to extend it without re-discovering the design.

## 1. What it is
A static, offline-first personal web app for logging and guiding research-based
UWR training. Since v0.5 there is **no fixed calendar**: every day defaults to
**rest**, and the athlete logs one or more workouts by **type** (Strength: Chest
& Triceps / Legs / Back & Biceps; Power: Upper / Lower / Full Body; Cardio: UTL /
Swimming / Running; Muscle Conditioning: Circuit; UWR; DEF). Each type has a
research-based template with swap options, every strength template opens with
dynamic/rotational power sets for that body part, and every day offers dry CO₂
and O₂ breath tables scaled to the athlete's static PB.

Stack mirrors the sibling `Plant_Care` project: **HTML + CSS + vanilla JS, no
framework, no build step**, data in `localStorage`, JSON import/export,
mobile-first, light/dark themes.

- **Repo:** `reuhdz/UWR-Training` (originally `c:\Users\szfy8z\Personal_POC\UWR\`).
- **Deploy:** GitHub Pages from the root of `main` → <https://reuhdz.github.io/UWR-Training/>.
- **Charts:** Chart.js 4.x vendored at `vendor/chart.umd.js` (no CDN, offline-safe).

## 2. Architecture (4 JS globals, no modules)
Load order in `index.html`: `chart.umd.js` → `plan-data.js` → `plan.js` →
`storage.js` → `app.js`. Each file guards a `module.exports` at the bottom only
so it can be unit-tested under node; in the browser everything is a global.

### `js/plan-data.js` — workouts AS DATA (primary edit target)
- `APP` — name/version.
- `ATHLETE_DEFAULTS` — seed maxes (estimated 1RM lbs), bodyweight, pull-up added
  load, `breathHoldPB` (seconds). Overridable in Settings.
- `TOURNAMENTS` — `{date,name,tier,note}`; `tier:"target"` drives the header countdown.
- `WORKOUT_CATEGORIES` — `{id,label,icon,focus,hidden?}`. `focus` picks the
  colour (`strength|power|endurance|conditioning|sport|breath|recovery`). The
  `breath` category is hidden from the picker; it holds the `breath_co2` /
  `breath_o2` types that the daily breath card logs.
- `WORKOUT_TYPES` — `{id,category,label,logAs,title,duration,why,safety?,items}`.
  `logAs` ∈ `lifts|session|breath` decides how the tracker is pre-filled. Items:
  `{name, sets?, reps?, scheme?, rest?, lift?, loadPct?, kind, note?, alts?}`;
  `kind:"power"` = ⚡ dynamic/rotational set; `drill`/`conditioning` = non-lift work.
- `LEGACY_TYPE_LABELS` — labels for log entries saved by older versions
  (`strength|conditioning|breath|inwater|recovery|other`).
- `EXERCISE_ALTERNATIVES` + `alternativesFor(name)` — swap groups matched by
  substring (first group wins, so specific groups come first). An item's own
  `alts` wins over the lookup.
- Breath: `makeCO2Table(pb, rounds)` (hold 50% PB, rest 2:00 → −15s/round),
  `makeO2Table(pb, rounds)` (2:00 rest, holds 40% → 80% PB), `BREATH_GUIDANCE`,
  `BREATH_SAFETY`, `fmtTime`.
- Research copy: `PRINCIPLES`, `REFERENCES`, `WARMUP`, `TESTING`, `PROGRESSION`,
  `DELOAD`, `INJURY`, `NUTRITION`, `PROTOCOL_TEXT`.

### `js/plan.js` — engine (pure, no DOM)
- Date utils on `YYYY-MM-DD` local strings (`parseISO`, `toISO`, `addDays`,
  `diffDays`, `mondayOf`, `todayISO`, `prettyDate`, `prettyShort`), `e1RM` (Epley).
- `suggestedLoad(lift, pct, maxes)` — front squat ≈ 85% of back squat; trap bar
  uses deadlift; pull-up uses added-load max.
- `workoutType(id)`, `workoutCategory(id)`, `typesInCategory(cat)`,
  `typeInfo(id)` (label/icon/focus for any logged type, incl. legacy ones).
- `buildWorkout(typeId, maxes)` — template → render-ready workout with load text.
- `breathTablesFor(pb)` — `{ co2, o2 }` for the day.
- `TRACKED_LIFTS` — exercise names that feed the Stats e1RM chart.

### `js/storage.js` — persistence
- `Settings` (`uwr_settings_v1`) — maxes, bodyweight, pull-up add, breath PB, theme.
- `WorkoutLog` (`uwr_workout_log_v1`) — `{id,date,type,title,status,exercises[],metrics,notes,createdAt}`.
  `type` is a `WORKOUT_TYPES` id (or a legacy coarse type). `metrics` keys:
  `breathHoldSec`, `distanceYds`, `intervals`, `durationMin`, `rounds`.
- `exportData()` / `importData()` — settings + workouts. Old exports that also
  contain `scheduleAdjust` / `availability` import fine; those keys are ignored.

### `js/app.js` — UI (single IIFE)
- Workout tab: Day (logged list or 😴 Rest day → type picker → template card →
  breath card), Week (Mon–Sun cards with type chips), Month (calendar grid).
  One document-level click delegate handles alternatives toggles, type picks,
  breath CO₂/O₂ tab, log buttons, day navigation, and edit/delete.
- Tracker form: type `<select>` grouped by category; changing type updates the
  title if it was still the default.
- Library tab: every template + both breath tables.
- Stats: cards (workouts, training days, rest days, best hold, top squat e1RM),
  e1RM per lift, breath-hold trend, workouts by type, weekly sets, training days/week.
- Research tab and Settings modal (maxes, PB, export/import/clear).

## 3. Conventions / rules
- No dependencies beyond the vendored Chart.js. No build step, no `file://` breakers.
- Mobile-first; keep tap targets large. Accessible tabs (`role=tab/tabpanel`).
- The **workout templates are authoritative data** (edit `plan-data.js`); **logs are user input**.
- Every strength template must keep at least one `kind:"power"` dynamic or
  rotational set for that body part.
- Breath-hold safety text must stay on every breath/in-water workout.

## 4. How this was validated
v0.5 was checked with a headless Chromium (Playwright) walkthrough against a
local `python3 -m http.server`: empty day shows Rest day; daily CO₂ table has 8
rounds; Legs template shows ⚡ power sets and swap options; logging Legs, UWR
and an O₂ table on one day yields 3 entries; week view shows 6 rest days; month
view marks the trained day; Library renders all templates; Stats counts 3
workouts / 1 training day; Research renders; no console errors.

## 5. Likely next tasks / roadmap
- Set the real Worlds date in `TOURNAMENTS` once announced.
- Live CO₂/O₂ table timer with audio cues.
- Weekly balance hint (e.g. "no Back & Biceps logged this week").
- Per-exercise history drill-down in Stats; PR badges.
- PWA manifest + service worker for installable offline phone use.

## 6. Fresh-agent prompt
> Static UWR training app (repo `reuhdz/UWR-Training`, GitHub Pages from `main`).
> Read `docs/project-handoff.md` first. Vanilla HTML/CSS/JS, no build step. The
> workout templates live in `js/plan-data.js` (edit that to change training);
> logs live in localStorage via `js/storage.js`. Please [task]. Keep the no-deps,
> no-build, mobile-first, offline `file://` constraints and the breath-hold safety copy.
