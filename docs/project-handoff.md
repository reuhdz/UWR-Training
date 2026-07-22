# UWR Training Tracker — Project Handoff

Self-contained context for any agent continuing this project. Paste this in and
you'll have everything needed to extend it without re-discovering the design.

## 1. What it is
A static, offline-first personal web app that runs and tracks a holistic,
research-based, block-periodized 10-month UWR training plan. It develops all
four brief goals — functional strength, endurance, recovery breath, calmness —
with **balanced strength (push ≈ pull)**, programmed **power + conditioning**
(repeated-sprint / aerobic base), and safe **breath work** (dry CO₂ for recovery
breath on Tue, box/diaphragmatic → O₂/VHL for calmness on Fri). Sources: UWR
match physiology, water-polo & swimming S&C, NSCA periodization/tapering,
freediving CO₂/O₂, Woorons VHL. The athlete's own strength PDF was one input, not
the sole source of truth (no 2:1 pull:push, no mandatory shoulder circuit — the
athlete self-manages balance). Stack mirrors the sibling
`Plant_Care` project: **HTML + CSS + vanilla JS, no framework, no build step**,
data in `localStorage`, JSON import/export, mobile-first, light/dark themes.

- **Location:** `c:\Users\szfy8z\Personal_POC\UWR\` (all files stay under `Personal_POC\`).
- **Deploy target:** GitHub Pages (zero-build; push the folder).
- **Charts:** Chart.js 4.x vendored at `vendor/chart.umd.js` (no CDN, offline-safe).

## 2. Architecture (4 JS globals, no modules)
Load order in `index.html`: `chart.umd.js` → `plan-data.js` → `plan.js` →
`storage.js` → `app.js`. Each file guards a `module.exports` at the bottom only
so it can be unit-tested under node; in the browser everything is a global.

### `js/plan-data.js` — the plan AS DATA (primary edit target)
- `APP` — name/version, `planStartMonday` (must be a Monday; currently 2026-07-20).
- `ATHLETE_DEFAULTS` — seed maxes (estimated 1RM lbs), bodyweight, pull-up added
  load, `breathHoldPB` (seconds), units, position. Overridable in Settings.
- `TOURNAMENTS` — `{date,name,tier,note}`. `tier:"target"` is the peak (Worlds).
  The engine auto-inserts a **taper** week before and a **competition** week over
  any week containing a tournament, regardless of block.
- `PRINCIPLES` — the 7 merged training principles (rendered in Research tab).
- `REFERENCES` — grouped cited sources (UWR physiology / VHL & conditioning /
  water-polo S&C / periodization / breath-hold safety / source protocol).
- `PHASES` — the 4 phases: `p1` Anatomical Adaptation, `p2` Maximal Strength,
  `p3` Power & Speed-Strength, `p4` Competition Peak (`peak:true`). Each has
  `label,months,color,loadNote,goal` and a **`days`** map of explicit sessions
  keyed by slot: `tue` / `thu` / `fri` (p4 only `tue`/`thu`). Weekly theme:
  Tue = balanced strength, Thu = power + conditioning, Fri = balanced strength.
  A session = `{title,focus:(strength|power),duration,items:[…]}`; each item is
  `{name,sets,reps,rest,lift?,loadPct?,quality?,note?}`. `lift` ∈
  squat|front_squat|deadlift|trap_bar|**bench|ohp|row**|pullup links to a max;
  front_squat derives from ~85% of the back-squat max; pullup uses
  `pullupAddedMax`. `quality:"conditioning"` marks metabolic items (excluded from
  log prefill). No breath field on the phase anymore — breath is slot-driven in
  the engine (see below).
- `BLOCKS` — ordered mesocycles `{id,phase,weeks,goals,summary}`. 8+8+12+16 = 44
  weeks from `planStartMonday`, covering Jul 2026 → late May 2027. `goals` are
  0–3 emphasis per strength/endurance/breath/power/recovery (Full-Plan/Month dots).
- `FIXED_SESSIONS` — Sunday (UTL+Deep End, primary apnea/endurance) and Wednesday.
- `WARMUP` — standard warm-up (referenced in gym-session notes + Research).
- `EXERCISE_ALTERNATIVES` + `alternativesFor(name)` — 3–5 swap options per movement
  pattern, matched by name substring (first group wins, so ordered specific →
  general; `Conditioning` is first so its `"conditioning"` key beats the row group).
  `alternativesFor` returns the matched group `{label,match,alts:[{name,cue}]}` or
  `null`. Surfaced by `sessionCard()` — tap an exercise to reveal its alternatives.
- `TESTING`, `PROGRESSION`, `DELOAD`, `INJURY`, `NUTRITION` — Research-tab content.
- `makeCO2Table(pb,rounds)` / `makeO2Table(pb,rounds)` — generate breath tables
  scaled to the athlete's PB, with embedded safety strings (`BREATH_SAFETY`).
- `PROTOCOL_TEXT` — narrative for the Research tab (overview, goal→science map,
  safety list; now covers VHL and shallow-water-blackout guidance).

### `js/plan.js` — engine (pure, no DOM)
- Date utils (`parseISO,toISO,addDays,diffDays,mondayOf,todayISO,prettyDate…`).
- `e1RM(w,reps)` Epley; `round5`.
- `buildCalendar()` (cached) → `{start, weeks[], endDate}`. Each week:
  `{weekIndex,weekInBlock,blockId,phase,startDate,endDate,weekType,tournaments,wednesdayMode}`.
  `weekType` ∈ normal|deload|taper|competition. Deloads = every 4th block week.
  Wednesday alternates UTL/UWR by week parity.
- `sessionsForWeek(week, maxes)` → object keyed by weekday (`monday`…`sunday`)
  plus `tuesdayBreath`, `fridayBreath`, and `_tournament_<dow>` markers.
  **Weekly shape:** Mon = full rest, Tue/Thu/Fri = gym (from `PHASES[phase].days`),
  Wed/Sun = fixed in-water, Sat = rest/light swim. Tue carries a recovery-breath
  add-on (CO₂), Fri a calmness add-on (box/diaphragmatic → O₂/VHL in p3). Builders:
  `buildGymSession(slot,week,maxes)`, `buildBreathExtra(week,pb,slot)` (slot
  `"tue"`|`"fri"`), `buildRest`, `buildPreComp`, `buildFixedSunday/Wednesday`.
  Week-type handling
  is inlined in `buildGymSession`: **deload** = −1 set & ×0.8 load;
  **taper** = ~half sets, intensity held; **competition** = no gym (Tue
  activation, Thu/Fri/Sat rest). On **peak (p4)**, **deload**, **taper**, and
  **competition** weeks, Friday becomes rest (banks a 3rd recovery day / peak
  runs 2 gym days). A gentle weekly `loadPct` bump (`weekPctBump`) adds
  progressive overload within a block on normal weeks.
  NOTE: **Monday is the one guaranteed full rest day** (athlete preference);
  Saturday is easy/rest by default but available to train (used by the
  auto-rescheduler for unavailable days).
  Athlete: **10 yrs UWR** (experienced), **~2 yrs consistent lifting**.
- `daySession(dateISO, maxes)` → `{week,dow,date,primary,extra,tournament}`
  (`extra` = the Tuesday **or** Friday breath session for that day).
- `TRACKED_LIFTS` — maps logged exercise names → chartable lift keys
  (Bench Press / Overhead Press / Front Squat / Deadlift / Weighted Pull-Up).

Strength blocks carry `{name,cues,scheme,rest,load,quality}`. `quality` is the
session focus (strength|power) or `conditioning` for metabolic items (the latter
is excluded from log prefill). `load` is a string like `~145 lb (85%)` /
`+~20 lb (82%)` for lifts with a max, else empty. No shoulder-circuit is
auto-appended anymore (balance is programmed into the sessions).

### `js/storage.js` — persistence
- Keys: `uwr_settings_v1`, `uwr_workout_log_v1`, `uwr_schedule_adjust_v1`.
- `Settings.get()/save(patch)/planMaxes()` (planMaxes adds `_pullAdd`,`_breathPB`).
- `WorkoutLog` CRUD (`all/sorted/get/forDate/add/update/remove/clear/replaceAll`)
  with `sanitizeWorkout`. Workout shape:
  `{id,date,type,title,planRef,status,exercises:[{name,sets:[{weight,reps,rpe}]}],metrics:{breathHoldSec,distanceYds,intervals,durationMin},notes,createdAt}`.
- `ScheduleAdjust` — user overrides on the plan, ONE record per date (the plan
  template is never mutated). Records: `{date,type:"rest",reason,note}`,
  `{date,type:"move",toDate,reason,note}`, or
  `{date,type:"replace",replaceKind,slot?,reason,note}` where `replaceKind ∈
  slot|conditioning|mobility|custom|rest` and `slot ∈ tue|thu|fri` (`sanitizeAdjust`
  rejects bad dates / same-day moves and defaults bad replace kinds/slots). API:
  `all/forDate(date)/movesInto(date)/set(rec)/clear(date)/clearAll/replaceAll`.
  `movesInto(date)` returns sessions relocated INTO a date (a move stored on the
  source date). `ADJUST_REASONS` seeds the reason dropdown; `REPLACE_KINDS` exported.
- `Availability` — the "unavailable days" store `{dates:[ISO],weekdays:[0-6]}`
  (weekday uses JS `getDay()`, 0=Sun). API: `get/save/addDate/removeDate/
  toggleWeekday/isUnavailable(dateISO)/clearAll/replaceAll`. It is pure data — the
  auto-rest + auto-reschedule behaviour lives in `resolveWeek()` (app.js).
- `exportData()` / `importData(parsed)` — bundle
  `{app,version,exportedAt,settings,workouts,scheduleAdjust,availability}`.

### `js/app.js` — UI (single IIFE)
- `state {view,cursor,editingId}`; `charts {}` (Chart instances, destroyed before re-render).
- Tabs, theme toggle, countdown to target tournament.
- Workout: block banner + day/week/month renderers; `sessionCard()` renders each
  session type (strength list / breath table / drill list / rest). `goToWorkout(view)`
  is the shared helper other tabs use to jump into a day/week.
- **Exercise alternatives:** in a strength `sessionCard()`, any block whose name
  has `alternativesFor(b.name)` renders as a `.ex-alt-toggle` button + a hidden
  `.ex-alts` panel (3–5 swaps). A delegated click handler on `#plan-view`
  (in `wireLogHostDelegation()`) toggles the panel and `aria-expanded`.
- **`resolveWeek(week,maxes)`** is the single source of truth for what a day
  actually looks like. It layers, in precedence order: (1) the base plan
  (`sessionsForWeek`), (2) **unavailability (auto)** — an unavailable day becomes
  rest and its gym session is auto-rescheduled (see `computeAutoMoves`), and
  (3) **manual per-day adjustments** (rest / move / replace) which always win. It
  returns per-day cells `{date,dow,adj,unavailable,status,statusNote,cards[],
  incoming[],tournament}`. Day / Week / Full-Plan all render from these cells, so
  the three views can never disagree.
- **`computeAutoMoves()`** does the cross-week reschedule for unavailable days.
  It scans the whole macrocycle once (memoised via `autoMoves()`, keyed by a
  signature of `Availability` + `ScheduleAdjust` so it self-invalidates). A
  displaced day = unavailable + no manual adjustment + base is a gym (strength)
  session. Each displaced session is greedily placed on the earliest **open slot**
  after its date, within this week or the next `AUTO_MOVE_LOOKAHEAD_WEEKS` (=2)
  weeks; else skipped. An open slot = an available, base-REST day that is **not
  Monday** (the one guaranteed rest day), not manually adjusted, not a manual move
  target, and not already filled — so normally Saturday, plus Friday on
  light/peak/comp weeks. Returns `{movedTo:{from→to|null}, movedIn:{to→[from…]}}`.
- **Schedule adjustments UI** (applied at the UI layer, so `plan.js` stays pure):
  Day view shows `adjustBarHTML(date,adj,unavailable,week,maxes)` + `#adjust-panel`
  (mark rest / move to a date / **replace with** [phase slot or preset] / **mark
  unavailable** / available-again / reset). `wireAdjustPanel()` writes via
  `ScheduleAdjust` or `Availability` then re-renders (`afterAdjust()`).
  `replacementSession(adj,week,maxes)` builds the swapped-in session (slot →
  `buildGymSession`; presets are inline conditioning/mobility/custom/rest).
  Auto-moved cards are flagged `_reschedFrom + _auto` (⤿ chip), manual moves
  `_reschedFrom` (↪ chip), replacements `_replaced` (swapped-in chip). Statuses
  drive Week-view badges (⏸ → 🚫 ⇄ ＋) and Full-Plan cell markers.
  `prefillFromSession()` falls back to `resolveWeek().cells[dow].cards` (matched by
  id) so rescheduled-in / replaced cards log correctly.
- **Unavailable-days manager** lives in ⚙️ Settings (`renderUnavailUI()` +
  weekday pills / one-off date list, wired in `wireSettings()`), calling
  `Availability` and `afterUnavailChange()` to re-render.
- **Full Plan** (`renderPlanOverview()`): the whole 44-week macrocycle as a
  colour-coded grid — one row per week (7 day-cells + week label with type badge
  and 🏆 flag), grouped by phase, with a focus/type legend and 🫁 breath markers.
  Day cells `data-goday` and week labels `data-goweek` call `goToWorkout()`.
- Tracker: `prefillFromSession()` builds a log from a planned session (parses
  `scheme`→sets/reps and `load`→suggested weight); dynamic exercise/set rows;
  `saveLogForm()`; recent-log list with edit/delete; a "done" chip shows when a
  session's `planRef` has been logged.
  - **Logging convention (matches `suggestedLoad`):** the per-set **weight is
    *added / external* load only, never bodyweight** — consistent with the
    weighted pull-up prescription (`+~25 lb`). Pure bodyweight moves (box jumps
    etc.) are logged reps-only (weight blank). The set-row weight/RPE fields carry
    `placeholder` + `title` hints stating this. **RPE** is the 1–10 subjective
    effort scale (10 = max / 0 reps left). Because Stats derive **e1RM** via
    `e1RM(w,reps)` (Epley), the stored weight must be the load actually moved.
- Stats: 4 summary cards + 4 charts (strength e1RM per lift, breath-hold, weekly
  volume, consistency). Chart axis/legend colors pulled from CSS vars per theme.
- Research: renders `PROTOCOL_TEXT`, the weekly schedule, `PRINCIPLES`, goal map,
  the block timeline (dates from `buildCalendar`), tournaments, `TESTING` +
  `PROGRESSION` + `DELOAD`, `INJURY`, `NUTRITION`, safety, and `REFERENCES`.
- Settings modal: maxes/bodyweight/pull-up add/breath PB; Export/Import/Clear.

## 3. Conventions / rules
- No dependencies beyond the vendored Chart.js. No build step, no `file://` breakers.
- Mobile-first; keep tap targets large. Accessible tabs (`role=tab/tabpanel`).
- All files stay under `c:\Users\szfy8z\Personal_POC\`.
- The **plan is authoritative data** (edit `plan-data.js`); **logs are user input**.
- Breath-hold safety text must stay on every breath/in-water session.

## 4. How this was validated (no browser in the build env)
Three node test passes were run during construction (then removed):
1. Engine self-test — calendar length, Monday alignment, tournament→competition
   overlay, taper/deload presence, load suggestions, e1RM.
2. Storage runtime — CRUD, sanitize, export/import roundtrip, UI data contracts.
3. jsdom DOM smoke — real `app.js` against `index.html` (Chart stubbed): all four
   tabs render, day/week/month work, Full Plan grid shows 4 phases + 44 weeks and
   day cells navigate, log form prefills (conditioning excluded), Research shows
   the rebalanced schedule + principles + VHL/shallow-water-blackout refs.
4. jsdom schedule-adjustments — mark rest / move to another day / reset via the
   real UI, verify Day/Week/Full-Plan reflect it, rescheduled-in card logs, and
   export carries `scheduleAdjust`. **All passed** (25 engine + 16 + 17 DOM).
5. jsdom unavailable-days + replace — mark a Friday unavailable → Full-Plan shows
   🚫 on Friday, ＋ on the same-week Saturday, and **nothing on Monday**; Day view
   shows "auto-moved to …" and the Saturday card shows an "⤿ auto from" loggable
   session. **Cross-week:** Friday + its Saturday both unavailable → the session
   spills to the **next week's Saturday** (2-week window). A manual rest
   **overrides** unavailability (Rest*, not 🚫); a recurring weekday flags many
   Fridays; replace-with conditioning/slot renders a swapped-in loggable card;
   export/import carries `availability`. **All 19 passed** (+ 5 sanitizer/store
   unit checks).
   NOTE: `const` globals aren't `window` properties in jsdom, AND `plan-data.js`
   contains a `"<script"` substring that breaks HTML-parsed inline `<script>`
   tags — so `window.eval()` the 4 files (plus a `window.__t = { … }` bridge) in
   one scope, then dispatch `DOMContentLoaded`, rather than embedding as tags.
To re-run later: `npm i jsdom`, `window.eval` the 4 JS files in one scope with a
`window.Chart` stub, dispatch `DOMContentLoaded`, drive the real UI, assert.

## 5. Likely next tasks / roadmap
- Set the real Worlds date in `TOURNAMENTS` once announced.
- Optional "Breath Lab" tab: live CO₂/O₂ table timer with audio cues.
- Per-exercise history drill-down in Stats; PR badges.
- Bodyweight/RPE trend; readiness/wellness check-in (water polo studies track this).
- Optional single-file `dist/` build (concatenate) like Plant_Care, if wanted.
- PWA manifest + service worker for installable offline phone use.

## 6. Fresh-agent prompt
> Static UWR training app at `c:\Users\szfy8z\Personal_POC\UWR\`. Read
> `docs/project-handoff.md` first. Vanilla HTML/CSS/JS, no build step, deploys to
> GitHub Pages. The plan lives in `js/plan-data.js` (edit that to change training);
> logs live in localStorage via `js/storage.js`. Please [task]. Keep the no-deps,
> no-build, mobile-first, offline `file://` constraints and the breath-hold safety copy.
