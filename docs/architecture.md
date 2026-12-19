*uwr-training-tracker-architecture*

# UWR Training Tracker — architecture and features

| Attribute | Details |
|-----------|---------|
| Audience | Developers |
| Scope | Static webapp structure (files, modules, data flow), key logic, and implemented features as of app version **0.5** |
| Last updated | 2026-12-18 — fixed calendar replaced by per-day logging of workout types |
| Source repo | `reuhdz/UWR-Training` (GitHub Pages from the root of `main`) |

## Purpose

The **UWR Training Tracker** is a personal, offline-first static web app for logging and guiding research-based underwater rugby training toward **CMAS Worlds, Spain, May 2027**. Each day defaults to rest; the athlete logs one or more workouts by type. Workout templates, alternatives, breath-table generators and research copy are authoritative static data; workout logs and settings are user-owned data in `localStorage` with JSON export/import.

## Tech stack

| Layer | Choice | Notes |
|-------|--------|-------|
| Runtime | Browser (no server) | Works from `file://` and GitHub Pages |
| UI | Vanilla HTML + CSS + JS | No framework, no build step |
| Charts | Chart.js (vendored) | 4.x at `vendor/chart.umd.js` |
| Persistence | `localStorage` | `uwr_settings_v1`, `uwr_workout_log_v1` |
| App version | `APP.version` | `"0.5"` in `js/plan-data.js` |
| Module system | None (browser globals) | Optional `module.exports` guards for Node tests |

## High-level architecture

Four JavaScript files plus vendored Chart.js load in a fixed order: `chart.umd.js` → `plan-data.js` → `plan.js` → `storage.js` → `app.js`.

| File | Role |
|------|------|
| `js/plan-data.js` | Workout categories and types with templates, exercise alternatives, breath-table generators, tournaments, research copy, references |
| `js/plan.js` | Pure engine: date utils, `buildWorkout`, `suggestedLoad`, `typeInfo`, `breathTablesFor`, `TRACKED_LIFTS` |
| `js/storage.js` | `Settings`, `WorkoutLog`, `exportData` / `importData` |
| `js/app.js` | Single IIFE: tabs, Day/Week/Month views, type picker, workout cards, breath card, tracker form, library, stats charts, research, settings |

## Data model

### Workout templates (static — `plan-data.js`)

- `WORKOUT_CATEGORIES`: `{ id, label, icon, focus, hidden? }`. Categories: `strength`, `power`, `cardio`, `conditioning`, `uwr`, `def`, plus hidden `breath`.
- `WORKOUT_TYPES`: `{ id, category, label, logAs, title, duration, why, safety?, items[] }`.
  - `logAs`: `lifts` (pre-fills exercises with sets/reps/load), `session` (duration only), `breath` (best hold + rounds + table summary).
  - Item: `{ name, sets?, reps?, scheme?, rest?, lift?, loadPct?, kind, note?, alts? }`. `kind:"power"` marks a dynamic/rotational power set; every strength type has at least one, placed first.
- `EXERCISE_ALTERNATIVES` + `alternativesFor(name)`: substring-matched swap groups, ordered specific → general. Item-level `alts` take priority.
- `makeCO2Table(pb, rounds)` / `makeO2Table(pb, rounds)`: PB-scaled dry tables; `BREATH_GUIDANCE` explains how to use them.

### User data (`localStorage` — `storage.js`)

| Key | Shape |
|-----|-------|
| `uwr_settings_v1` | `{ units, position, maxes{squat,deadlift,bench,ohp,row}, bodyweight, pullupAddedMax, breathHoldPB, theme }` |
| `uwr_workout_log_v1` | `[{ id, date, type, title, status, exercises[{name, planned?, sets[{weight,reps,rpe}]}], metrics{breathHoldSec,distanceYds,intervals,durationMin,rounds}, notes, createdAt }]` |

`type` is a `WORKOUT_TYPES` id. `name` is the movement actually done for every set of that exercise; `planned` is stored only when it differs (you swapped the whole block). Older logs may still have a per-set `name`. Entries saved by older versions use coarse types (`strength`, `inwater`, …) and are labelled through `LEGACY_TYPE_LABELS`. A date with no entries is a rest day — rest is never stored.

## Key logic

- **`buildWorkout(typeId, maxes)`** maps template items to render blocks, formatting `scheme` (`sets × reps` or the item's own `scheme`) and load text via `suggestedLoad`.
- **`suggestedLoad(lift, pct, maxes)`**: front squat ≈ 85% of back-squat max; trap bar uses deadlift max; pull-up uses the added-load max.
- **`typeInfo(id)`** returns label, short label, icon and colour focus for any logged type, including legacy ones.
- **Breath tables**: CO₂ holds 50% of PB with rest starting at 2:00 and dropping 15 s per round; O₂ holds climb from 40% to 80% of PB with a fixed 2:00 rest. Both 8 rounds.
- **Stats**: rest days in range = days from the later of the range start and the first logged date, through today, minus distinct training days (skipped entries don't count as training).
- **e1RM** (Epley): `weight × (1 + reps/30)`; weight is added/external load only.

## Implemented features

1. **Workout tab**
   - Day view: logged workouts or a default *Rest day* card; type picker grouped by category; the chosen type's workout card (why, warm-up, ⚡ power sets, load suggestions, tap-to-reveal alternatives, safety); *Log this workout*.
   - Daily breath card with a CO₂ / O₂ switch, PB-scaled table, guidance, safety copy, and a log button. Shows an apnea-load reminder when UWR or DEF is logged that day.
   - Week view (Mon–Sun cards with type chips; empty = rest) and Month view (calendar grid with an icon per workout). Both navigate to a day on tap.
   - Tracker form: grouped type select, multiple exercises/sets, duration, distance, rounds, best breath-hold, notes; recent-workouts list with edit/delete.
2. **Library tab**: every workout template and both breath tables.
3. **Stats tab**: summary cards, e1RM per lift, breath-hold trend, workouts by type, weekly sets, training days per week.
4. **Research tab**: protocol overview, principles, why each workout is built that way, goal mapping, tournaments, testing/progression/deloads, injury adjustments, nutrition, safety, references.
5. **Settings**: maxes, bodyweight, pull-up added max, breath-hold PB (rescales tables), export/import/clear.

## Related documentation in repo

| Document | Use when |
|----------|----------|
| `README.md` | End-user quick start and tab overview |
| `docs/user-story.md` | Product requirements, stories, acceptance criteria (Story 6 = current model) |
| `docs/project-handoff.md` | Agent handoff, validation notes, roadmap |

## Items to review

| Item | Note |
|------|------|
| Worlds date | `TOURNAMENTS` target is `2027-05-16` with "Exact date TBD — edit me" note |
| `.nojekyll` | Not present; add at repo root if GitHub Pages Jekyll processing causes issues |
