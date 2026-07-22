# 🤿 UWR Training Tracker

A personal, offline-first web app to run and track a **holistic, research-based
10-month periodized training plan** for underwater rugby. It develops all four
goals from the brief — **functional strength, endurance, recovery breath, and
calmness** — with balanced strength (push ≈ pull), programmed power &
conditioning, and safe breath work. Drawn from UWR match physiology, water-polo
& swimming S&C, NSCA periodization/tapering, freediving CO₂/O₂ tables, and
Woorons' VHL research (the athlete's own strength protocol was one input among
many). Built around a real weekly schedule and a target of **CMAS Worlds, Spain,
May 2027**.

Pure **static HTML + CSS + vanilla JS** (no framework, no build step). Opens by
double-clicking `index.html`, and deploys to **GitHub Pages** by just pushing the
folder.

---

## Quick start

- **Run locally:** open `index.html` in any browser (works from `file://`).
- **Run on your phone / share:** deploy to GitHub Pages (see below).
- **First thing to do:** tap ⚙️ and set your current maxes + breath-hold PB so the
  plan suggests the right working weights.

---

## The four tabs

### 🏋️ Workout
- **Day / Week / Month** views (segmented toggle) with ‹ Today › navigation.
- A **block banner** shows the current phase, week number, block week, and week
  type (normal / deload / taper / competition).
- **Day view** shows the prescribed session (exercises, sets × reps, suggested
  load off your maxes, cues), plus a breath session on strength+breath days.
- **Exercise alternatives:** in Day view, **tap any exercise name** (they show a
  dashed underline + ▾) to reveal **3–5 swap options** for that movement pattern
  — pick by equipment, joint comfort, or preference and keep the same sets/reps/
  load. Alternatives live in `EXERCISE_ALTERNATIVES` in `js/plan-data.js`.
- **Week view** shows all 7 days; tap a day to open it.
- **Month view** shows each week's phase, week type, and goal emphasis; tap a
  week to open it.
- **Adjust day (life happens):** in Day view, tap **🗓 Adjust day** to **mark a
  day as Rest**, **Move its workout to another day**, **Replace it** (do another
  day's session, an easy conditioning/mobility+breath preset, or a custom one),
  or **Mark it unavailable**. Adjustments show up across Day / Week / Full Plan
  (⏸ rest, → moved, ⇄ replaced, 🚫 unavailable, ＋ rescheduled-in), never touch
  your logged history, and are included in export/import. Tap **↩ Reset to plan**
  to undo.
- **Unavailable days (auto-adjust):** in ⚙️ Settings → **Unavailable days**, mark
  **recurring weekdays** (e.g. can't train Fridays) or **one-off dates** you can't
  train. Each unavailable day is auto-set to rest and its gym session is
  **automatically rescheduled to the next open day** — Saturday is the usual slot
  (**Monday stays your one guaranteed rest day**), and the search rolls forward up
  to **2 weeks** if the current week is full. Only if nothing opens up in that
  window is the session skipped. Manual per-day changes always win over the
  automatic ones.
- **Tracker:** tap **“＋ Log this session”** to pre-fill a log from the plan, or
  **“＋ Add a manual workout.”** Record weight / reps / RPE per set, plus metrics
  (breath-hold mm:ss, distance, intervals, duration). Edit or delete any entry.
  - **Weight = *added / external* load only** (barbell/DB/vest load) — **not**
    bodyweight. For pure bodyweight moves (e.g. box jumps) leave weight blank and
    log reps; note added load or box height in Notes. This matches how the plan
    prescribes loads (e.g. weighted pull-up shows `+~25 lb`).
  - **RPE = Rate of Perceived Exertion (1–10):** 10 = max effort / 0 reps left,
    8 ≈ 2 reps in reserve, ≤6 = light/technique. Optional; the plan's early phase
    targets RPE 6–7. Stats use **e1RM** (Epley: `weight × (1 + reps/30)`), so the
    weight number must be the load actually moved.

### 🗓️ Full Plan
- The **whole 44-week macrocycle at a glance** — every phase, week, and day in a
  compact colour-coded grid (focus per day, week-type badges D/T/C, tournament
  🏆 flags, breath-work 🫁 markers, today highlighted).
- Tap any **day** to open it in Workout, or a **week label** for the week view.

### 📊 Stats
- Summary cards: sessions logged, avg/week, best breath-hold, top squat e1RM.
- Charts (vendored **Chart.js**, offline): estimated-1RM trend per lift,
  breath-hold trend, weekly training volume (sets), and consistency
  (sessions/week). Filter by 30 / 90 / 180 days / all time.

### 📚 Research
- The training protocol and the “why,” the **key training principles**, how each
  goal (strength / endurance / recovery breath / calmness) is built, the full
  10-month macrocycle timeline, the tournament schedule, **testing & progression**,
  **injury adjustments**, **fuel & recovery**, **breath-hold safety**, and the
  grouped, **cited references** (UWR physiology, water-polo S&C, NSCA
  periodization, freediving CO₂/O₂, Woorons VHL, shallow-water-blackout safety).

---

## Your committed weekly schedule (baked into the plan)

| Day | What |
|-----|------|
| **Sun** | In-water — UTL 1.5 hr + Deep End Fitness 2 hr (~3.5 hr; primary endurance + breath-hold work) |
| **Mon** | Full rest (fixed — recovers the Sunday load) |
| **Tue** | Gym — **full-body strength** (balanced push/pull) + dry **CO₂** recovery-breath |
| **Wed** | In-water — UTL or UWR (alternates weekly) |
| **Thu** | Gym — **power + conditioning** (jumps/Olympic-from-hang, then repeated-sprint/intervals) |
| **Fri** | Gym — **full-body strength** (balanced) + **calmness** breath (box/O₂) |
| **Sat** | Rest or light technique swim |

Pushing and pulling are programmed roughly **1:1** across the week. In the
**Phase 4 peak** and on **deload / taper / competition** weeks, Friday becomes a
rest day (2 gym days), giving a 3rd recovery day. Targets **2–3 rest days per
week** (Mon + Sat baseline).

---

## File structure

```
UWR/
├── index.html            # app shell: header, 3 tabs, settings modal
├── README.md             # this file
├── css/styles.css        # all styling + light/dark (deep-water) themes
├── js/
│   ├── plan-data.js      # THE PLAN as data: phases, blocks, exercises,
│   │                     #   breath protocols, tournaments, references, copy
│   ├── plan.js           # engine: calendar, week/day sessions, load math
│   ├── storage.js        # localStorage (settings + workout log) + import/export
│   └── app.js            # UI: tabs, views, tracker, full-plan grid, charts, research, settings
├── vendor/chart.umd.js   # Chart.js 4.x (vendored — no CDN, works offline)
└── docs/
    ├── user-story.md     # the product story / requirements (editable)
    └── project-handoff.md# how the app is built (agent handoff)
```

## Editing the plan

The plan is **data**, not user input — edit `js/plan-data.js`:
- Change tournament dates in `TOURNAMENTS` (set the real Worlds date when known).
- Edit the exercises/sets/reps/load for any day in `PHASES` — each phase has a
  `days` map with `tue` / `thu` / `fri` sessions (Phase 4 uses `tue` / `thu`).
  A session item is `{ name, sets, reps, rest, lift?, loadPct?, quality?, note? }`;
  `lift` (`squat` / `front_squat` / `deadlift` / `trap_bar` / `bench` / `ohp` /
  `row` / `pullup`) + `loadPct` auto-suggest a weight from your maxes.
  `quality:"conditioning"` marks metabolic work (kept out of load prefill).
- Reorder / resize blocks in `BLOCKS` (weeks per mesocycle).
- Tune the breath progression per phase via `breathKind`, or the tables in
  `makeCO2Table` / `makeO2Table`.
- Change the fixed Sunday/Wednesday sessions in `FIXED_SESSIONS`.
- Edit the Research-tab copy in `PRINCIPLES`, `TESTING`, `PROGRESSION`,
  `INJURY`, `NUTRITION`, `PROTOCOL_TEXT`, and `REFERENCES`.

No rebuild needed — refresh the browser.

## Deploy to GitHub Pages

1. Put this `UWR/` folder in a GitHub repo (e.g. as the repo root, or under a
   subfolder).
2. GitHub → **Settings → Pages** → Source: *Deploy from a branch* → pick your
   branch and folder (root or `/UWR`).
3. Open the published URL. Because it's a zero-build static site, no GitHub
   Actions workflow is required — pushing updates the site.

> Your logged data lives in the browser's `localStorage`, so it's per-device.
> Use ⚙️ → **Export JSON** to back up or move to another device (then Import).

## Safety

This app programs breath-hold work. **Never breath-hold alone in water** —
shallow-water blackout gives no warning. Keep CO₂ tables dry, keep O₂/in-water
work supervised (that's what Sunday's Deep End session is for), and never
hyperventilate before a hold. See the Research tab for the full safety list.
This is a research-informed template, not individualized medical/coaching advice.
