# 🤿 UWR Training Tracker

A personal, offline-first web app to log and guide **research-based training for
underwater rugby**. There's no fixed calendar: every day starts as a **rest
day**, and you log one or more workouts by **type**. Each type comes with a
research-based workout and swap options, and every day offers dry **CO₂ and O₂
breath tables** scaled to your breath-hold PB. Built toward **CMAS Worlds,
Spain, May 2027**.

Pure **static HTML + CSS + vanilla JS** (no framework, no build step). Opens by
double-clicking `index.html`, and deploys to **GitHub Pages** by just pushing the
folder. Live site: <https://reuhdz.github.io/UWR-Training/>

---

## Quick start

- **Run locally:** open `index.html` in any browser (works from `file://`).
- **First thing to do:** tap ⚙️ and set your current maxes + breath-hold PB so the
  workouts suggest the right working weights and the breath tables scale to you.

---

## Workout types

| Category | Types |
|----------|-------|
| 🏋️ **Strength** | Chest & Triceps · Legs · Back & Biceps |
| ⚡ **Power** | Upper Body · Lower Body · Full Body |
| 🫀 **Cardio** | UTL · Swimming · Running |
| 🔁 **Muscle Conditioning** | Circuit |
| 🤿 **UWR** | Practice / game |
| 🌊 **DEF** | Deep End Fitness (supervised breath-hold conditioning) |

Every **strength** workout opens with ⚡ **dynamic / rotational power sets for
the same body part**, done first while fresh:

- **Chest & Triceps:** med-ball chest pass + med-ball rotational shot-put throw
- **Legs:** box jump + 180° rotational jump
- **Back & Biceps:** med-ball overhead slam + fast cable woodchop

---

## The four tabs

### 🏋️ Workout
- **Day / Week / Month** views with ‹ Today › navigation.
- **Day view**
  - Shows what you logged that day — or **😴 Rest day** if nothing is logged.
  - **＋ Add a workout:** pick a type to see its workout (sets × reps, suggested
    load from your maxes, cues, why it's built that way). Tap any exercise name
    (dashed underline + ▾) to reveal **swap options**.
  - **＋ Log this workout** pre-fills the tracker. Log as many workouts per day as
    you did.
  - **🫁 Today's breath tables:** a **CO₂ table** (recovery breath) and an **O₂
    table** (calmness & capacity), both dry and scaled to your PB. Pick one per
    session and log it with your best hold. If you logged UWR or DEF that day you
    get a reminder that it's already a heavy apnea day.
- **Week view:** the 7 days with what you logged (empty = rest). Tap a day to open it.
- **Month view:** a calendar with an icon per logged workout. Tap a day to open it.
- **Tracker:** record weight / reps / RPE per set, plus duration, distance,
  rounds and best breath-hold. Edit or delete any entry.
  - Each exercise name is a **dropdown**: the planned movement (marked
    *planned*), its alternatives, and **Other (type it in)…** for anything else.
    Did a swap? Just pick it instead of typing. **＋ Add exercise** offers every
    movement in that workout type, grouped by the planned exercise.
  - **Weight = *added / external* load only** — not bodyweight. Leave it blank
    for bodyweight moves.
  - **RPE (1–10):** 10 = max effort / 0 reps left, 8 ≈ 2 reps in reserve.
    Stats use **e1RM** (Epley: `weight × (1 + reps/30)`).

### 🗂️ Library
Every workout template plus both breath tables and how to use them, in one place.

### 📊 Stats
- Summary cards: workouts logged, training days, rest days, best breath-hold, top
  squat e1RM.
- Charts (vendored **Chart.js**, offline): estimated-1RM trend per lift,
  breath-hold trend, workouts by type, weekly volume (sets), and training days
  per week. Filter by 30 / 90 / 180 days / all time.

### 📚 Research
The protocol and the “why,” key principles, why each workout is built the way it
is, how each goal is built, tournaments, testing & progression, injury
adjustments, fuel & recovery, breath-hold safety, and cited references.

---

## File structure

```
├── index.html            # app shell: header, 4 tabs, settings modal
├── README.md             # this file
├── css/styles.css        # all styling + light/dark (deep-water) themes
├── js/
│   ├── plan-data.js      # workout types + templates, alternatives, breath
│   │                     #   generators, tournaments, research copy, references
│   ├── plan.js           # engine: date utils, buildWorkout, load math, breath tables
│   ├── storage.js        # localStorage (settings + workout log) + import/export
│   └── app.js            # UI: tabs, day/week/month, tracker, library, charts, research
├── vendor/chart.umd.js   # Chart.js 4.x (vendored — no CDN, works offline)
└── docs/                 # user story, architecture, agent handoff
```

## Editing the workouts

The workouts are **data**, not user input — edit `js/plan-data.js`:
- `WORKOUT_CATEGORIES` / `WORKOUT_TYPES` — the types you can log and their
  templates. A template item is
  `{ name, sets?, reps?, scheme?, rest?, lift?, loadPct?, kind, note?, alts? }`.
  - `kind: "power"` marks a dynamic/rotational power set (⚡). `drill` /
    `conditioning` items are non-lift work.
  - `lift` (`squat` / `front_squat` / `deadlift` / `trap_bar` / `bench` / `ohp` /
    `row` / `pullup`) + `loadPct` suggests a weight from your maxes.
  - `alts` gives an item its own swap list; otherwise swaps come from
    `EXERCISE_ALTERNATIVES` by name match.
- Breath tables: `makeCO2Table` / `makeO2Table` and `BREATH_GUIDANCE`.
- Tournament dates: `TOURNAMENTS` (set the real Worlds date when known).
- Research-tab copy: `PRINCIPLES`, `TESTING`, `PROGRESSION`, `DELOAD`, `INJURY`,
  `NUTRITION`, `PROTOCOL_TEXT`, `REFERENCES`.

No rebuild needed — refresh the browser.

## Deploy to GitHub Pages

This repo is published from the root of `main`
(<https://reuhdz.github.io/UWR-Training/>). Because it's a zero-build static
site, pushing to `main` updates the site.

> Your logged data lives in the browser's `localStorage`, so it's per-device.
> Use ⚙️ → **Export JSON** to back up or move to another device (then Import).
> Workouts logged by older versions are kept and shown with their original type.

## Safety

This app programs breath-hold work. **Never breath-hold alone in water** —
shallow-water blackout gives no warning. The daily CO₂ / O₂ tables are **dry**
(seated or lying down); keep in-water apnea to supervised sessions like DEF, and
never hyperventilate before a hold. Do one table per session, not both
back-to-back. See the Research tab for the full safety list. This is a
research-informed template, not individualized medical/coaching advice.
