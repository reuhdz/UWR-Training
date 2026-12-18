# UWR Training Tracker — Product Story & Requirements

> **Status:** v0.8 — the fixed 44-week calendar, Full Plan grid, and schedule
> adjustments (Stories 2 and 5) are **superseded by Story 6**: each day defaults
> to rest and the athlete logs one or more workouts by **type**, each type has a
> research-based template with alternatives, and dry CO₂ / O₂ breath tables are
> offered every day. Stories 1–5 below are kept as history.
> App: `../index.html` · Plan data: `../js/plan-data.js` · Build notes:
> `project-handoff.md`. This story stays the editable source of truth for future changes.
>
> **Project type:** Personal, static HTML/CSS/JS web app (same stack/conventions
> as `Plant_Care` — no framework, no build step, runs from `file://` or a tiny
> local server, mobile-first, data in `localStorage` + JSON import/export).
>
> **Location:** `c:\Users\szfy8z\Personal_POC\UWR\`
> **Workspace rule:** all files for this project — code, data, docs — stay under
> `c:\Users\szfy8z\Personal_POC\` only.

### Locked decisions (2026-07-17)
- **Stack:** Vanilla static HTML/CSS/JS (no framework, no build step) — chosen
  over Vite/React/Astro/Svelte for simplicity, offline `file://` use, and
  consistency with `Plant_Care`.
- **Charts:** OK to vendor a tiny lib (Chart.js, committed locally — no CDN so
  it still works offline).
- **Deployment:** Ship as a **GitHub Page** on the personal GitHub repo. With a
  zero-build static site this is just pushing the folder and enabling Pages
  (no GitHub Actions build needed).
- **Target tournament:** Worlds, **Spain, May 2027** (~10-month peak).
- **Intermediate tournaments:** **2026-08-13, 2026-10-10, 2026-12-12, 2027-04-15**.
- **Baseline:** **10 years playing UWR** (experienced — technique is not the
  limiter); **~2 years consistent lifting** (intermediate in the weight room).
  Squat 155×3, Deadlift 185×6, Bench 155×3, Pull-ups 6×BW / 3×+25lb; static
  breath-hold PB **2:30**.
- **Rest days:** **Monday is the one guaranteed full rest day** (fixed). Saturday
  is easy/rest by default **but available to train** — it's the primary slot the
  auto-rescheduler uses when a day is marked unavailable.
- **Source PDF protocol** (`UWR_10Month_Strength_Protocol.pdf`) is an
  **additional resource, not the gold source**. The plan is a holistic,
  research-based build for all four goals, not a copy of the PDF.
- **Push/pull is BALANCED** (~1:1), per athlete direction — no 2:1 pull bias and
  no mandatory shoulder circuit; the athlete self-manages any imbalance.
- **Conditioning & breath are first-class:** gym runs **Tue (balanced strength +
  CO₂ recovery-breath) / Thu (power + repeated-sprint/aerobic conditioning) /
  Fri (balanced strength + calmness breath)**; Phase 4 peak drops to Tue/Thu.
- **Full Plan tab** added so the whole 44-week macrocycle is viewable at a glance.
- Extra research sources: Woorons VHL and shallow-water-blackout safety
  authorities (RLSS UK, NCBI, American Red Cross).
- **Access:** Full gym + pool any day. **No injuries.**
- **Position:** Primarily **goalie**, potentially forward.
- **Stat priorities:** strength growth, breathwork growth, consistency.
- **Units:** lbs + yds.

---

## 1. Epic

**As** an underwater rugby (UWR) athlete prepping for a major tournament ~10
months out,
**I want** a single web app that gives me a research-backed periodized training
plan, lets me log the workouts I actually do (weights/reps/breath work), and
shows me analytics on my progress,
**so that** I can build functional strength, endurance, breath-hold capacity,
and in-water calmness — and arrive at the target tournament peaking, without
burning out at the smaller tournaments along the way.

### Primary training goals (priority order — edit as needed)
1. **Functional strength** — full-body, transferable to grappling for the ball,
   sprinting off the wall/bottom, and holding position against contact.
2. **Endurance** — repeatable high-intensity efforts with short recovery
   (interval / anaerobic-alactic + aerobic base).
3. **Recovery breath** — fast surface recovery between dives; CO₂ tolerance and
   efficient re-oxygenation.
4. **Calmness / breath-hold (apnea)** — lower resting HR, higher CO₂ tolerance,
   composure under contact and depth.

### Success metric / definition of done for the *training* (not the app)
- Arrive at the target tournament in a peak block, measurably stronger and with
  improved breath-hold / recovery metrics vs. baseline.
- No major overtraining or injury; 2–3 rest days/week respected.

---

## 2. Context & constraints (from athlete)

### Current fixed weekly schedule
| Day | Committed sessions | Notes |
|-----|--------------------|-------|
| **Sunday** | Underwater Torpedo League (UTL) **1.5 hr** + Deep End Fitness **2 hr** | Big in-water day (~3.5 hr); primary endurance + breath-hold work |
| **Monday** | **Full rest** (fixed) | Recovers the heavy Sunday load |
| **Tuesday** | Gym — **full-body strength** (balanced push/pull) + CO₂ recovery-breath | — |
| **Wednesday** | **1 hr** UTL **or** UWR — alternates by week | In-water skill/conditioning |
| **Thursday** | Gym — **power + conditioning** (jumps/Olympic, repeated-sprint) | — |
| **Friday** | Gym — **full-body strength** (balanced) + calmness breath | Rest on peak/deload/taper/comp weeks |
| **Saturday** | **Rest** or light technique swim | 2nd rest day |

### Guardrails
- Balance for **2–3 rest days per week** (rest = full rest or active recovery).
- Sunday is a heavy in-water load → the plan must schedule recovery/lighter
  dryland around it (don't stack a heavy leg day the day before or after).
- Plan spans **~10 months** and must account for **intermediate tournaments**
  (mini taper/peak, then rebuild) — dates TBD, see Open Questions.

### Tech constraints (mirror `Plant_Care`)
- Static HTML + CSS + vanilla JS. **No** framework, bundler, or backend.
- Works offline from `index.html`; optional single-file `dist/` build later.
- Mobile-first (usable one-handed on a phone poolside, ≤380px wide).
- Data persists in `localStorage`; full JSON **import/export** for backup/portability.
- Accessible tabs (`role="tablist"`/`tabpanel"`), labeled inputs.
- Light/dark theme toggle (nice-to-have, matches `Plant_Care`).
- I want to ship it as a github page on my personal github repository as well (explore frameworks implementations if possible)

---

## 3. Stories

### STORY 1 — Research-backed 10-month periodized training plan
**As** an athlete, **I want** a structured, evidence-based training protocol for
the next ~10 months **so that** every open day has a purpose and I peak for the
target tournament.

**Scope / details**
- A **deep dive into published UWR research** and adjacent water/combat sports
  that transfer to UWR (apnea/freediving, water polo, swimming/sprint,
  underwater hockey, grappling/BJJ conditioning, and general S&C periodization).
- Produce a **periodized macrocycle** (~10 months) → mesocycles (blocks) →
  microcycles (weeks) → sessions (days), built *around* the fixed Sun/Wed
  in-water sessions and 2–3 rest days.
- Each block targets a blend of the four goals with shifting emphasis
  (e.g. base → build → strength/power → peak/taper), with mini-tapers before
  intermediate tournaments and a full taper before the target tournament.
- Breath training is programmed deliberately and **safely**: CO₂/O₂ tolerance
  tables, static/dynamic apnea, recovery-breathing drills — always **dry or
  supervised**, never solo in-water breath-hold.
- Every recommendation is **cited**. Deliver a **list of resources with links**
  used to build the protocol (surfaced later in the Research tab, Story 4).

**Acceptance criteria**
- [x] A written protocol exists covering all ~10 months (44 weeks), organized as
      macro → meso (4 phases) → micro (weeks) → day.
- [x] Weekly template respects the fixed Sunday + Wednesday sessions and keeps
      2–3 rest days (Mon + Sat baseline; a 3rd on peak/deload/taper weeks).
- [x] Each training block states its goal emphasis and key adaptations.
- [x] Intermediate tournaments trigger a mini taper + competition week + rebuild.
- [x] Breath-work progressions are included with explicit safety rules
      (no unsupervised in-water breath-holds; shallow-water blackout warning).
- [x] A **references list with working links** backs every major protocol choice.
- [x] Plan is data-driven so the app renders week/month/day views from it
      (structured data in `plan-data.js`, not prose).

---

### STORY 2 — "Workout" tab: plan viewer + workout tracker
**As** an athlete, **I want** to see my plan by day/week/month and log what I
actually did **so that** I always know today's session and keep an accurate record.

**2a. Plan viewer (read the plan)**
- [ ] Filterable views: **Day**, **Week**, **Month** (toggle/segmented control).
- [ ] Day view shows the prescribed session (exercises, target sets×reps,
      target load or RPE, breath drills, notes) plus fixed Sun/Wed sessions.
- [ ] Week view shows the 7-day layout with session type + rest days marked.
- [ ] Month view shows the block/mesocycle context and which week I'm in.
- [ ] Current day/week is highlighted; can navigate forward/back.

**2b. Workout tracker (log what I did)**
- [ ] Log a workout via **predefined** exercises (from the plan/library) **or**
      **manual free-text** entry.
- [ ] For strength: record **weight, reps, sets** per exercise (multiple sets,
      optional RPE/notes).
- [ ] For conditioning/breath: record relevant metrics (e.g. distance, time,
      interval count, breath-hold time, round count) — see Open Questions for
      exact fields.
- [ ] Mark a planned session **done / partial / skipped**; log actual vs. planned.
- [ ] Date defaults to today; can back-fill past dates.
- [ ] Entries persist in `localStorage` and are included in JSON export/import.
- [ ] Edit/delete a logged entry.

---

### STORY 3 — "Stats" tab: analytics from tracked data
**As** an athlete, **I want** analytics built from my logged workouts **so that**
I can see progress and adjust.

**Acceptance criteria (starter set — refine later)**
- [ ] Aggregates all tracked workouts/weights and renders charts/summaries.
- [ ] Strength trends: est. 1RM or top-set load over time per key lift; total
      volume (sets×reps×weight) per week/block.
- [ ] Breath trends: max/avg breath-hold time and CO₂-table progression over time.
- [ ] Conditioning trends: session count, in-water hours/week, adherence
      (planned vs. completed %).
- [ ] Consistency view: streaks, rest-day count/week (flag if <2 or >3).
- [ ] Filter analytics by date range / block / metric.
- [ ] Charts render with no external dependency (lightweight/canvas/SVG) to keep
      the no-dependency rule — or a single vetted vendored lib if we decide it's
      worth it (see Open Questions).

---

### STORY 4 — "Research" tab (working name — see alternatives)
**As** an athlete, **I want** the training rationale and sources in one place
**so that** I understand *why* the plan is built this way and can dig deeper.

> **Name candidates:** Research · Protocol · Playbook · Training Science ·
> The Why · Method. (Pick one — placeholder is "Research".)

**Acceptance criteria**
- [ ] Explains the overall training protocol and periodization philosophy.
- [ ] Maps each training goal (strength/endurance/breath/calm) to the science
      and the specific sessions that develop it.
- [ ] Lists all **resources used, with links**, grouped by topic
      (UWR-specific, apnea/freediving, water polo/swimming, S&C/periodization).
- [ ] Notes safety guidance prominently (breath-hold risks, overtraining signs).

---

### STORY 5 — Adjust the schedule when life happens
**As** an athlete with a real job and a sport calendar, **I want** to adjust
planned days when I work late, a practice gets cancelled, or I'm run-down
**so that** the plan reflects reality without me losing my logged history.

**Acceptance criteria**
- [x] From a day, I can **mark it as Rest** with a reason (Working late, Practice
      cancelled, Tired/recovery, Sick, Travel, Schedule conflict, Other) + a note.
- [x] I can **move** a day's workout to another day; the source shows "Moved to
      …" and the target shows the **rescheduled-in** session (still loggable).
- [x] I can **replace** a day's workout with another day's session, an easy
      conditioning / mobility+breath preset, or a custom one (⇄, still loggable).
- [x] I can input **unavailable days** — recurring weekdays and/or one-off dates
      (in ⚙️ Settings) — and the schedule **auto-adjusts**: the day becomes rest
      and its gym session auto-reschedules to the next open day (Saturday;
      **Monday stays the one guaranteed rest day**), rolling forward up to **2
      weeks** if the current week is full, else it's skipped. I can also mark a
      single day unavailable / available-again from the day itself.
- [x] **Manual** per-day changes always take precedence over the automatic
      unavailable-day handling.
- [x] Adjustments are visible in **Day, Week, and Full Plan** views (⏸ / → / ⇄ /
      🚫 / ＋).
- [x] I can **reset** a day back to the plan at any time.
- [x] Adjustments are **user data** — they never alter the plan template or my
      logged workouts, and they're included in **JSON export/import**.

---

### STORY 6 — Log workouts by type instead of following a strict schedule
**As** an athlete whose week changes constantly, **I want** to log whatever type
of workout I actually did on a day **so that** the tracker reflects my real
training instead of a calendar I can't follow.

**Acceptance criteria**
- [x] Workout types I can log: **Strength** (Chest & Triceps, Legs, Back &
      Biceps), **Power** (Upper Body, Lower Body, Full Body), **Cardio** (UTL,
      Swimming, Running), **Muscle Conditioning** (Circuit), **UWR**, **DEF**.
- [x] I can log **multiple workouts on a single day**.
- [x] A day with nothing logged **defaults to a rest day** (Day, Week, Month and
      Stats all treat it that way).
- [x] Every type has a **research-based workout** with **alternatives** for each
      exercise or drill (tap to reveal).
- [x] Every strength workout includes **at least one dynamic / rotational power
      set** for that body part (chest: med-ball chest pass + rotational shot-put;
      legs: box jump + 180° rotational jump; back: med-ball slam + fast woodchop).
- [x] **O₂ and CO₂ breath tables are shown for every day**, scaled to my static
      PB, and each can be logged.

---

## 4. Cross-cutting / non-functional requirements
- [ ] **Data model** for plan + logs is structured JSON (so viewer + stats read
      from the same source; editing the plan = editing data, per `Plant_Care`
      "research-based, not user input" pattern for the *plan*, while *logs* are
      user input).
- [ ] **Import/Export JSON** for all user data (logs, custom exercises, settings).
- [ ] **Mobile-first**, poolside-friendly, large tap targets.
- [ ] **Offline-first**, runs from `file://`.
- [ ] Optional **light/dark theme** toggle.
- [ ] A `docs/` handoff doc (like `Plant_Care`) once built, so any agent can pick
      it up.

---

## 5. Tab structure (as built)
1. **Workout** — Day / Week / Month views of what was logged (empty days = rest),
   a workout-type picker that opens the template for that type, the day's CO₂ /
   O₂ breath tables, and the workout tracker.
2. **Library** — every workout template plus both breath tables, with swap options.
3. **Stats** — analytics from tracked data (incl. workouts by type, training vs.
   rest days).
4. **Research** — protocol overview, principles, why each workout is built the
   way it is, testing/progression, injury, nutrition, safety + cited resources.

*(Optional future tabs: Breath Lab for CO₂/O₂ tables & timers; Tournament countdown.)*

---

## 6. Open questions to confirm (fill these in — they shape the plan & app)
1. **Target tournament date** (the ~10-month peak target)? Name/location? Worlds in Spain (May 2027)
2. **Intermediate tournament dates** between now and then? August 13, October 10, December 12, April 15 2027
3. **Training age / current level** — years lifting, current key lift numbers
   (squat/DL/bench/pull-ups), current static breath-hold PB? 2 years, 155 (3 reps)/185 (6 reps)/155 (3 reps)/6 body weight, 3 with 25lbs. Current PB 2min 30 sec
4. **Equipment access** on open days — full gym? home setup? pool access outside
   Sun/Wed? Full gym access, any day pool access
5. **Injuries / limitations** to program around? n/a
6. **Position** you play (forward/back/goalie) — affects strength vs. speed bias? primarily goalie potentially playing forward 
7. **Breath-work preference** — comfortable with dry CO₂/O₂ tables? Any coach
   supervising in-water apnea? comfortable with breath work training 
8. **Stats priorities** — which 3–4 metrics matter most to you day-to-day? tracking strenght growth, breathwork growth and consistency 
9. **Charts** — OK to vendor one tiny charting lib, or strictly zero-dependency
   (hand-rolled SVG/canvas)? ok to vendor
10. **Units** — lbs or kg? metric or imperial for pool distances? Lbs and yds

---

## 7. Out of scope (for now)
- Multi-user accounts / cloud sync / login.
- Native mobile app.
- Wearable/HR-strap live integration (could be a future import).
- Coaching/social features.

---

## 8. Suggested build phases (once story is approved)
- **Phase 0** — Research deep dive + draft the periodized protocol as data + refs.
- **Phase 1** — App shell: 3 tabs, theme, data model, import/export.
- **Phase 2** — Workout tab: plan viewer (day/week/month) + tracker.
- **Phase 3** — Stats tab: core analytics + charts.
- **Phase 4** — Research tab: protocol write-up + resource list.
- **Phase 5** — Polish, mobile pass, single-file build, handoff doc.
