*uwr-training-tracker-architecture*

# UWR Training Tracker — architecture and features

| Attribute | Details |
|-----------|---------|
| Audience | Developers |
| Scope | Static webapp structure (files, modules, data flow), **key logic/algorithms**, and all implemented features as of app version **0.4** |
| Last updated | 2026-07-22 (pass 2 — exercise alternatives, logging convention, algorithms section) |
| Owner | Personal project — `c:\Users\szfy8z\Personal_POC\UWR\` |
| Source repo | `c:\Users\szfy8z\Personal_POC\UWR\` |

## Purpose

The **UWR Training Tracker** is a personal, offline-first static web app that renders and tracks a ~44-week (10-month) periodized strength, conditioning, and breath-hold macrocycle for underwater rugby, building toward **CMAS Worlds, Spain, May 2027**. The plan is authoritative static data; workout logs, schedule overrides, and availability rules are user-owned data persisted in `localStorage` with JSON export/import.

## Tech stack

| Layer | Choice | Version / notes | Source |
|-------|--------|-----------------|--------|
| Runtime | Browser (no server) | Works from `file://` and GitHub Pages | ```13:15:c:\Users\szfy8z\Personal_POC\UWR\README.md``` |
| UI | Vanilla HTML + CSS + JS | No framework, no build step | ```131:135:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| Charts | Chart.js (vendored) | 4.x at `vendor/chart.umd.js` | ```131:131:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| Persistence | `localStorage` | Four versioned keys (`uwr_*_v1`) | ```7:10:c:\Users\szfy8z\Personal_POC\UWR\js\storage.js``` |
| App version | `APP.version` | `"0.4"` | ```15:18:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js``` |
| Module system | None (browser globals) | Optional `module.exports` guards for Node tests | ```215:217:c:\Users\szfy8z\Personal_POC\UWR\js\storage.js``` |

## High-level architecture

Four JavaScript files plus vendored Chart.js load in a fixed order. **`plan-data.js`** holds the macrocycle as data. **`plan.js`** is a pure engine (calendar, sessions, load math). **`storage.js`** owns user persistence. **`app.js`** is a single IIFE that wires the DOM, tabs, schedule resolver, tracker, charts, and settings.

```mermaid
flowchart LR
    subgraph Client["Browser"]
        HTML([index.html])
        UI[app.js UI layer]
    end

    subgraph Engine["Plan engine — pure JS"]
        PD[plan-data.js]
        PJ[plan.js]
    end

    subgraph Persistence["Browser storage"]
        LS[(localStorage)]
    end

    subgraph Vendor["Vendored libs"]
        CH[Chart.js 4.x]
    end

    HTML --> UI
    PD --> PJ
    PJ --> UI
    UI --> LS
    UI --> CH
    UI -. reads .-> PD
    UI -. reads/writes .-> LS

    classDef io fill:#E6F4EA,stroke:#137333,color:#0D652D;
    classDef process fill:#FEF7E0,stroke:#F9AB00,color:#9C5400;
    classDef external fill:#FCE8E6,stroke:#D93025,color:#8C1D18;
    class HTML,LS io;
    class UI,PJ,PD process;
    class CH external;
```

### Script load order

```mermaid
flowchart TB
    Start([Page load]) --> Chart[vendor/chart.umd.js]
    Chart --> Data[js/plan-data.js]
    Data --> Plan[js/plan.js]
    Plan --> Storage[js/storage.js]
    Storage --> App[js/app.js]
    App --> DOM([DOMContentLoaded → init])

    classDef process fill:#FEF7E0,stroke:#F9AB00,color:#9C5400;
    classDef io fill:#E6F4EA,stroke:#137333,color:#0D652D;
    class Chart,Data,Plan,Storage,App process;
    class Start,DOM io;
```

Citation: ```131:135:c:\Users\szfy8z\Personal_POC\UWR\index.html```

## Repository layout

| Path | Role | Citation |
|------|------|----------|
| `index.html` | App shell: header, four nav tabs, settings modal, script tags | ```22:27:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| `css/styles.css` | Mobile-first styling; light/dark themes via `data-theme` | ```6:6:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| `js/plan-data.js` | Authoritative plan data, `EXERCISE_ALTERNATIVES`, breath tables, Research copy | ```134:270:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js``` |
| `js/plan.js` | Pure engine: calendar, week/day sessions, load suggestions, e1RM | ```25:42:c:\Users\szfy8z\Personal_POC\UWR\js\plan.js``` |
| `js/storage.js` | `localStorage` CRUD, sanitizers, export/import | ```7:10:c:\Users\szfy8z\Personal_POC\UWR\js\storage.js``` |
| `js/app.js` | UI: tabs, views, schedule resolver, tracker, stats, research, settings | ```4:51:c:\Users\szfy8z\Personal_POC\UWR\js\app.js``` |
| `vendor/chart.umd.js` | Vendored Chart.js (offline-safe, no CDN) | ```131:131:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| `docs/user-story.md` | Product requirements and acceptance criteria | — |
| `docs/project-handoff.md` | Agent handoff / design notes | — |
| `README.md` | User-facing quick start and feature summary | — |

## Data model

### Plan template (static — `plan-data.js`)

The plan is **not** stored in `localStorage`. Edit `plan-data.js` and refresh the browser to change training content.

| Symbol | Purpose | Citation |
|--------|---------|----------|
| `APP` | Name, version, `planStartMonday` (must be a Monday) | ```15:18:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js``` |
| `ATHLETE_DEFAULTS` | Seed maxes, bodyweight, pull-up add, breath-hold PB | ```26:33:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js``` |
| `TOURNAMENTS` | Tournament dates; engine inserts taper + competition weeks | ```37:43:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js``` |
| `PHASES` | Four phases (`p1`–`p4`) with per-slot gym sessions (`tue`/`thu`/`fri`) | ```282:395:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js``` |
| `BLOCKS` | Mesocycles: 8 + 8 + 12 + 16 = **44 weeks** | ```399:404:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js``` |
| `FIXED_SESSIONS` | Sunday UTL+Deep End; Wednesday in-water (UTL/UWR alternates) | ```407:418:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js``` |
| `EXERCISE_ALTERNATIVES` | Ordered movement-pattern groups + `alternativesFor(name)` matcher | ```141:270:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js``` |
| `makeCO2Table` / `makeO2Table` | PB-scaled breath tables for Tue/Fri add-ons | ```108:123:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js``` |
| `PRINCIPLES`, `PROTOCOL_TEXT`, `REFERENCES`, etc. | Research tab narrative | ```45:46:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js``` |

### User data (`localStorage` — `storage.js`)

| Store | Key | Shape | Citation |
|-------|-----|-------|----------|
| Settings | `uwr_settings_v1` | Maxes, bodyweight, pull-up add, breath PB, theme | ```7:57:c:\Users\szfy8z\Personal_POC\UWR\js\storage.js``` |
| Workout log | `uwr_workout_log_v1` | Array of workout records | ```132:191:c:\Users\szfy8z\Personal_POC\UWR\js\storage.js``` |
| Schedule adjustments | `uwr_schedule_adjust_v1` | One record per date: `rest`, `move`, or `replace` | ```60:101:c:\Users\szfy8z\Personal_POC\UWR\js\storage.js``` |
| Availability | `uwr_unavailable_v1` | `{ dates: [ISO], weekdays: [0–6] }` | ```103:129:c:\Users\szfy8z\Personal_POC\UWR\js\storage.js``` |

**Workout record shape** (after sanitization):

```javascript
{
  id, date, type, title, planRef, status,  // status: done | partial | skipped
  exercises: [{ name, sets: [{ weight, reps, rpe }] }],
  metrics: { breathHoldSec, distanceYds, intervals, durationMin, rounds },
  notes, createdAt
}
```

Citation: ```132:165:c:\Users\szfy8z\Personal_POC\UWR\js\storage.js```

**Export bundle** includes settings, workouts, schedule adjustments, and availability:

```194:203:c:\Users\szfy8z\Personal_POC\UWR\js\storage.js
function exportData() {
  return {
    app: "UWR Training Tracker",
    version: APP.version,
    exportedAt: new Date().toISOString(),
    settings: Settings.get(),
    workouts: WorkoutLog.all(),
    scheduleAdjust: ScheduleAdjust.all(),
    availability: Availability.get(),
  };
}
```

### Data flow

```mermaid
flowchart TB
    subgraph PlanTemplate["Plan template — plan-data.js, read-only at runtime"]
        APP[APP metadata]
        PHASES[PHASES + BLOCKS]
        TOURN[TOURNAMENTS]
        FIXED[FIXED_SESSIONS]
    end

    subgraph UserData["User data — localStorage via storage.js"]
        Settings[Settings]
        Log[WorkoutLog]
        Adj[ScheduleAdjust]
        Avail[Availability]
    end

    subgraph EngineOut["Engine output"]
        Cal[buildCalendar]
        Week[sessionsForWeek]
        Resolved[resolveWeek cells]
    end

    PHASES --> Cal
    BLOCKS[BLOCKS] --> Cal
    TOURN --> Cal
    Cal --> Week
    FIXED --> Week
    Settings --> Week
    Avail --> Resolved
    Adj --> Resolved
    Week --> Resolved

    Log --> Stats[Stats charts]
    Resolved --> UI[Workout + Full Plan UI]

    classDef process fill:#FEF7E0,stroke:#F9AB00,color:#9C5400;
    classDef io fill:#E6F4EA,stroke:#137333,color:#0D652D;
    class APP,PHASES,TOURN,FIXED,BLOCKS,Settings,Log,Adj,Avail io;
    class Cal,Week,Resolved,Stats,UI process;
```

## Key logic & algorithms

This section is the primary reference for non-obvious behaviour. Each entry gives the rule or formula and where it lives in code.

### `buildCalendar()` — 44-week macrocycle

**Where:** ```25:46:c:\Users\szfy8z\Personal_POC\UWR\js\plan.js```

**Algorithm:**

1. Walk `BLOCKS` in order; for each block emit `block.weeks` consecutive weeks from `APP.planStartMonday` (Monday-aligned).
2. Each week object carries `{ weekIndex, weekInBlock, blockId, phase, startDate, endDate, weekType: "normal", tournaments: [] }`.
3. **Tournament overlay:** for each `TOURNAMENTS` entry falling inside a week, set that week to `competition` and push the tournament; if the prior week is `normal`, flip it to `taper`.
4. **Deload overlay:** any remaining `normal` week where `weekInBlock % 4 === 0` becomes `deload`.
5. **Wednesday mode:** `wednesdayMode = weekIndex % 2 === 0 ? "UTL" : "UWR"`.
6. Result is cached in `_calendarCache`; `invalidateCalendar()` clears it (called on JSON import).

Total weeks: 8 + 8 + 12 + 16 = **44**.

### `sessionsForWeek(week, maxes)` — weekly session template

**Where:** ```135:167:c:\Users\szfy8z\Personal_POC\UWR\js\plan.js```

Builds an object keyed by weekday plus `tuesdayBreath` / `fridayBreath` extras. Fixed weekly shape:

| Day | Base session | Notes |
|-----|--------------|-------|
| Mon | Full rest | Guaranteed rest; never used by auto-rescheduler |
| Tue | Gym (`buildGymSession("tue")`) + CO₂ breath | Competition week → `buildPreComp` instead |
| Wed | Fixed in-water (`buildFixedWednesday`) | UTL/UWR from `week.wednesdayMode` |
| Thu | Gym (`buildGymSession("thu")`) | Competition week → rest |
| Fri | Gym + calmness breath **or** rest | Rest when peak phase, deload, taper, or competition |
| Sat | Rest / light swim | Primary open slot for auto-reschedule |
| Sun | Fixed UTL + Deep End | Highest in-water load |

`buildGymSession` applies week-type modifiers inline:

| `weekType` | Effect on gym blocks |
|------------|---------------------|
| `deload` | −1 set (min 2); `loadPct × 0.8` |
| `taper` | Sets ≈ half (min 2); intensity held |
| `competition` | No gym session (`null`) |

Peak phase (`PHASES.p4.peak`) forces Friday to rest (2 gym days/week).

### `suggestedLoad(lift, pct, maxes)` + `weekPctBump()`

**Where:** ```53:63:c:\Users\szfy8z\Personal_POC\UWR\js\plan.js```, applied in ```74:83:c:\Users\szfy8z\Personal_POC\UWR\js\plan.js```

**Load formula** (returns display string for session cards and log prefill):

| `lift` | Base used | Output format |
|--------|-----------|---------------|
| `pullup` | `maxes._pullAdd` (added weight) | `+~{round5(add × pct)} lb ({pct}%)` |
| `front_squat` | `maxes.squat × 0.85` | `~{round5(base × pct)} lb ({pct}%)` |
| `trap_bar` | `maxes.deadlift` | same absolute pattern |
| other | `maxes[lift]` | same absolute pattern |

**Progressive overload:** on normal weeks, `pct = min(0.95, loadPct + weekPctBump(weekInBlock))` where `weekPctBump(w) = min(0.04, (w − 1) × 0.01)` — up to +4% within a block.

Phase 1 targets **RPE 6–7** (see `PHASES.p1.loadNote`); the plan prescribes load percentages rather than logging RPE directly.

### `resolveWeek(week, maxes)` — schedule resolver

**Where:** ```209:275:c:\Users\szfy8z\Personal_POC\UWR\js\app.js```

Single source of truth for Day, Week, and Full Plan rendering. **Precedence per day:**

1. Base plan (`sessionsForWeek`)
2. Automatic unavailability (day → rest; gym session queued for auto-move)
3. Manual `ScheduleAdjust` (**always wins**)

Returns `{ week, base, dates, order, cells }` where each cell has `{ date, dow, adj, unavailable, status, statusNote, cards[], incoming[], tournament }`.

```mermaid
flowchart TD
    Start([resolveWeek for a week]) --> Base[sessionsForWeek — base plan]
    Base --> Auto[computeAutoMoves — memoised cross-week scan]
    Auto --> Manual[Apply manual ScheduleAdjust per date]
    Manual --> Cells[Build per-day cells with cards + status]
    Cells --> Views[Day / Week / Full Plan renderers]

    Q1{Day unavailable<br/>and no manual adj?}
    Base --> Q1
    Q1 -- Yes --> Displaced[Displaced = unavailable + base strength gym]
    Q1 -- No --> Q2{Manual adjustment?}
    Q2 -- Yes --> ManualWin[Manual rest / move / replace wins]
    Q2 -- No --> PlanDay[Use base session + breath extras]

    Displaced --> FindOpen[Find earliest open slot after date]
    FindOpen --> OpenRules{Open slot?}
    OpenRules -- Yes --> Place[Place session — usually Saturday]
    OpenRules -- No --> Skip[Skip if none within 2-week lookahead]
    OpenRules --> MonBlock[Monday always excluded]
    OpenRules --> Lookahead[Current week + next 2 weeks only]

    Place --> Auto
    Skip --> Auto
    ManualWin --> Cells
    PlanDay --> Cells

    classDef decision fill:#E8F0FE,stroke:#1A73E8,color:#0B3D91;
    classDef process fill:#FEF7E0,stroke:#F9AB00,color:#9C5400;
    classDef io fill:#E6F4EA,stroke:#137333,color:#0D652D;
    classDef highlight fill:#FFF3CD,stroke:#F9AB00,color:#7B4F00;
    class Q1,Q2,OpenRules decision;
    class Base,Auto,Manual,Cells,Views,Displaced,FindOpen,Place,Skip,ManualWin,PlanDay process;
    class MonBlock,Lookahead highlight;
    class Start io;
```

### `computeAutoMoves()` — cross-week auto-reschedule

**Where:** ```166:207:c:\Users\szfy8z\Personal_POC\UWR\js\app.js```

**Displaced day:** unavailable (Settings or recurring weekday) + no manual adjustment + base session `type === "strength"`.

**Open slot:** available day where base plan is rest, **`dow !== "monday"`**, not unavailable, not manually adjusted, not a manual move target, not already filled by another auto-move. Saturday is the usual slot; Friday also opens on light/peak/comp weeks.

**Placement:** greedy — each displaced session goes to the **earliest** open slot strictly after its date, with `weekIndex ≤ sourceWeekIndex + AUTO_MOVE_LOOKAHEAD_WEEKS` (**2**). If none found, session is skipped (`movedTo[fromDate] = null`).

**Memoization:** `autoMoves()` caches on signature `JSON.stringify(Availability) + "|" + JSON.stringify(ScheduleAdjust)`; invalidated when either store changes.

### `alternativesFor(name)` — exercise swap lookup

**Where:** ```141:270:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js```

**Data:** `EXERCISE_ALTERNATIVES` — ordered array of `{ label, match: [substrings], alts: [{ name, cue }, …] }` (3–5 swaps per group).

**Matching algorithm:**

1. Lowercase the exercise name.
2. Walk groups in array order; **first group where any `match` substring appears in the name wins**.
3. Groups are ordered **specific → general**. **`Conditioning` is first** so `"conditioning"` matches before the `"row"` group catches `"Conditioning — Bike/Row intervals"`.
4. Returns the matched group or `null`.

**UI wiring:** `sessionCard()` calls `alternativesFor(b.name)` for each strength block. Matches render as `.ex-alt-toggle` button + hidden `.ex-alts` panel; non-matches render plain text. Toggle is delegated on `#plan-view` in `wireLogHostDelegation()` — sets `panel.hidden` and `aria-expanded`.

Citation: ```570:577:c:\Users\szfy8z\Personal_POC\UWR\js\app.js```, ```611:627:c:\Users\szfy8z\Personal_POC\UWR\js\app.js```

### Breath-table generators + `buildBreathExtra()`

**Where:** ```108:123:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js``` (generators), ```93:110:c:\Users\szfy8z\Personal_POC\UWR\js\plan.js``` (slot picker)

| Generator | Hold | Rest | Use |
|-----------|------|------|-----|
| `makeCO2Table(pb, rounds)` | Constant ≈ **50% PB** | Starts **2:00**, drops **15 s/round** (min 15 s) | Recovery breath (Tue); dry, solo-safe |
| `makeO2Table(pb, rounds)` | Climbs **40% → 80% PB** linearly | Fixed **2:00** | Calmness/capacity (Fri p3); higher blackout risk |

`buildBreathExtra(week, pb, slot)`:

- **`slot === "tue"`** — CO₂ progression by phase (intro in p1, full in p2/p3, light in p4).
- **`slot === "fri"`** — calmness: box/diaphragmatic CO₂ in p1/p2/p4; **O₂ table in p3** plus supervised VHL note.
- **`light` flag** (deload / taper / peak): fewer rounds (4–6 vs 8).

Each table embeds `BREATH_SAFETY` strings (dry vs in-water / shallow-water-blackout warnings).

### `e1RM(weight, reps)` + logging convention

**Where:** ```18:18:c:\Users\szfy8z\Personal_POC\UWR\js\plan.js``` (formula), ```720:727:c:\Users\szfy8z\Personal_POC\UWR\js\app.js``` (log form), Stats charts in `app.js`

**Epley formula:** `e1RM = round(weight × (1 + reps / 30))`. Stats take the best e1RM per exercise per date across logged sets.

**Added-load-only rule:** the per-set **`weight` field stores external/added load only — never bodyweight**.

| Movement type | Log `weight` as | Example |
|---------------|-----------------|---------|
| Barbell/dumbbell lifts | Absolute load on the bar | Bench 155 lb |
| Weighted pull-up | Added load only | +25 lb (matches `+~25 lb` in `suggestedLoad`) |
| Pure bodyweight (box jumps, etc.) | Leave blank | Reps only |

Form hints: `setRowHTML()` uses `placeholder="added wt"` and a `title` tooltip on the weight input; column headers in `exerciseHTML()` carry the same guidance. RPE inputs use `placeholder="1–10"` and tooltip explaining the scale.

**RPE (Rate of Perceived Exertion, 1–10):**

| Value | Meaning |
|-------|---------|
| 10 | Max effort — 0 reps in reserve |
| 8 | ~2 reps in reserve |
| ≤6 | Light / technique work |

Early-phase plan copy targets RPE 6–7 (`PHASES.p1.loadNote`). Stored RPE is optional per set; it does not feed e1RM calculation.

Because e1RM uses the logged weight directly, storing bodyweight in the weight field would inflate strength trends — the added-load convention keeps Stats aligned with `suggestedLoad()` output.

## Schedule resolver (UI integration)

The resolver algorithms are documented above. This subsection covers how resolved cells surface in the UI.

### Manual adjustment types

| Type | Effect | UI markers |
|------|--------|--------------|
| `rest` | Day becomes rest; original session skipped | ⏸ |
| `move` | Session relocated to `toDate`; source shows moved, target shows rescheduled-in | → / ↪ |
| `replace` | Swap session: phase slot (`tue`/`thu`/`fri`), easy conditioning, mobility+breath, custom, or rest | ⇄ |
| Unavailable (Settings or day panel) | Auto-rest + auto-move (unless manual override) | 🚫 / ＋ / ⤿ |

`replaceKind` values: `slot`, `conditioning`, `mobility`, `custom`, `rest`. Citation: ```70:83:c:\Users\szfy8z\Personal_POC\UWR\js\storage.js```, ```118:151:c:\Users\szfy8z\Personal_POC\UWR\js\app.js```

## Implemented features

### 1. Workout tab

| Feature | Implementation |
|---------|----------------|
| Day / Week / Month views | Segmented control + date navigation; `renderWorkoutTab()` | ```32:43:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| Block banner | Phase, week number, block week, week type | ```45:45:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| Session cards | Strength lists (with **exercise alternatives** toggles), breath tables, drills, rest — from `resolveWeek` cells | ```564:598:c:\Users\szfy8z\Personal_POC\UWR\js\app.js``` |
| Exercise alternatives | Tap matched exercise names in strength cards to reveal 3–5 swap options | ```141:270:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js```, ```570:577:c:\Users\szfy8z\Personal_POC\UWR\js\app.js``` |
| Adjust day panel | Rest, move, replace, mark unavailable, reset | ```107:275:c:\Users\szfy8z\Personal_POC\UWR\js\app.js``` |
| Workout tracker | Prefill from planned session; manual entry; edit/delete; **added-load-only weight**, RPE hints | ```710:727:c:\Users\szfy8z\Personal_POC\UWR\js\app.js``` |
| Recent log | Sorted list with edit/delete | ```52:53:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| Done chip | When a session's `planRef` has been logged | ```docs/project-handoff.md``` |

Log prefill parses `scheme` → sets/reps and `load` → suggested weight. Items with `quality:"conditioning"` are excluded from strength prefill. See **Key logic & algorithms → `e1RM` + logging convention** for weight/RPE semantics.

### 9. Exercise alternatives

| Feature | Implementation |
|---------|----------------|
| Data | `EXERCISE_ALTERNATIVES` — 18 movement-pattern groups with `match` substrings and `alts` | ```141:264:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js``` |
| Lookup | `alternativesFor(name)` — lowercase substring, first group wins | ```265:270:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js``` |
| Day view UI | Strength `sessionCard()` blocks: toggle button + hidden swap panel | ```570:577:c:\Users\szfy8z\Personal_POC\UWR\js\app.js``` |
| Interaction | Delegated click on `#plan-view` toggles panel + `aria-expanded` | ```618:627:c:\Users\szfy8z\Personal_POC\UWR\js\app.js``` |
| Styling | `.ex-alt-toggle`, `.ex-alts` in `css/styles.css` | ```146:156:c:\Users\szfy8z\Personal_POC\UWR\css\styles.css``` |

Swaps are advisory — same prescribed sets/reps/load; athlete picks by equipment, comfort, or preference. No match → plain non-clickable exercise name.

### 2. Full Plan tab

| Feature | Implementation |
|---------|----------------|
| 44-week macrocycle grid | One row per week, 7 day cells, grouped by phase | ```277:280:c:\Users\szfy8z\Personal_POC\UWR\js\app.js``` |
| Color coding | Phase colors, week-type badges (D/T/C), tournament 🏆, breath 🫁 | ```README.md``` |
| Navigation | Tap day → Workout day view; tap week label → week view | ```docs/project-handoff.md``` |
| Adjustment markers | ⏸ rest, → moved, ⇄ replaced, 🚫 unavailable, ＋ rescheduled-in | ```docs/user-story.md``` |

### 3. Stats tab

| Feature | Implementation |
|---------|----------------|
| Summary cards | Sessions logged, avg/week, best breath-hold, top squat e1RM | ```74:74:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| Strength chart | Estimated 1RM trend per tracked lift | ```75:75:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| Breath chart | Best breath-hold per session | ```76:76:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| Volume chart | Weekly training volume (sets) | ```77:77:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| Consistency chart | Sessions per week | ```78:78:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| Date range filter | 30 / 90 / 180 days / all time | ```66:71:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| Theme-aware colors | Chart axis/legend colors from CSS variables | ```docs/project-handoff.md``` |

### 4. Research tab

Renders static content from `plan-data.js`: `PROTOCOL_TEXT`, weekly schedule, `PRINCIPLES`, goal map, block timeline (dates from `buildCalendar()`), tournaments, `TESTING`, `PROGRESSION`, `DELOAD`, `INJURY`, `NUTRITION`, breath-hold safety, and grouped `REFERENCES`.

Citation: ```81:84:c:\Users\szfy8z\Personal_POC\UWR\index.html```, ```docs/project-handoff.md```

### 5. Settings

| Section | Capability | Citation |
|---------|------------|----------|
| Athlete profile | Estimated 1RMs, bodyweight, pull-up add, breath-hold PB | ```92:104:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| Theme | Light/dark toggle (header + persisted in Settings) | ```17:17:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| Unavailable days | Recurring weekday pills + one-off date list | ```108:115:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| Data | Export JSON, import JSON, clear all user data | ```118:124:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |

### 6. Schedule adjustments (Story 5)

Fully implemented per acceptance criteria in `docs/user-story.md`:

- Mark rest with reason + note
- Move workout to another day
- Replace with phase slot, conditioning preset, mobility+breath preset, or custom
- Mark unavailable (Settings or day panel)
- Manual changes override automatic unavailability handling
- Visible in Day, Week, and Full Plan views
- Reset to plan
- Included in JSON export/import; never mutates plan template or logged history

Citation: ```216:241:c:\Users\szfy8z\Personal_POC\UWR\docs\user-story.md```

### 7. Unavailable-days auto-reschedule

Central logic in `computeAutoMoves()` + `resolveWeek()`. Saturday is the usual open slot; Monday is never used. If no slot opens within 2 weeks, the session is skipped (status note explains).

Citation: ```153:165:c:\Users\szfy8z\Personal_POC\UWR\js\app.js```, ```108:110:c:\Users\szfy8z\Personal_POC\UWR\index.html```

### 8. Offline-first and deployment

| Concern | Approach |
|---------|----------|
| Offline | No CDN; vendored Chart.js; runs from `file://` | ```README.md``` |
| Persistence | Per-device `localStorage`; export for backup/migration | ```124:124:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |
| GitHub Pages | Zero-build static deploy — push folder, enable Pages | ```137:144:c:\Users\szfy8z\Personal_POC\UWR\README.md``` |
| Accessibility | Tab roles (`tablist`/`tabpanel`), labeled inputs, large tap targets | ```22:27:c:\Users\szfy8z\Personal_POC\UWR\index.html``` |

## Configuration reference

There is no external config file. Runtime configuration is split between static plan data and user settings.

| Key / symbol | Type | Default | Override |
|--------------|------|---------|----------|
| `APP.planStartMonday` | ISO date (Monday) | `"2026-07-20"` | Edit `plan-data.js` |
| `ATHLETE_DEFAULTS.maxes.*` | number (lbs) | squat 170, DL 222, etc. | Settings modal |
| `ATHLETE_DEFAULTS.breathHoldPB` | seconds | 150 (2:30) | Settings modal |
| `Settings.theme` | `"dark"` \| `"light"` | `"dark"` | Theme toggle |
| `AUTO_MOVE_LOOKAHEAD_WEEKS` | number | `2` | Code constant in `app.js` |
| `LS_*` keys | string | `uwr_*_v1` | Not user-configurable |

## Editing the plan

Change training content in **`js/plan-data.js`** only:

- Tournament dates → `TOURNAMENTS`
- Exercises/sets/reps/loads → `PHASES[phase].days`
- Block lengths → `BLOCKS`
- Exercise swap options → `EXERCISE_ALTERNATIVES` (group order matters for matching)
- Breath progressions → `makeCO2Table` / `makeO2Table`, `buildBreathExtra` slot logic
- Fixed in-water sessions → `FIXED_SESSIONS`
- Research copy → `PRINCIPLES`, `PROTOCOL_TEXT`, `REFERENCES`, etc.

No rebuild required — refresh the browser. Citation: ```118:135:c:\Users\szfy8z\Personal_POC\UWR\README.md```

## Related documentation in repo

| Document | Use when |
|----------|----------|
| `README.md` | End-user quick start and tab overview |
| `docs/user-story.md` | Product requirements, stories, acceptance criteria |
| `docs/project-handoff.md` | Agent handoff, validation notes, roadmap |

## Items to review

| Item | Note |
|------|------|
| App version mismatch | `APP.version` is `"0.4"` in code; `docs/user-story.md` header says v0.7 — reconcile when updating docs |
| Worlds date | `TOURNAMENTS` target is `2027-05-16` with "Exact date TBD — edit me" note |
| `.nojekyll` | Not present in repo; add at repo root if GitHub Pages Jekyll processing causes issues |

## Sources consulted

- ```1:156:c:\Users\szfy8z\Personal_POC\UWR\README.md``` — purpose, tabs, file structure, deploy, alternatives note
- ```1:223:c:\Users\szfy8z\Personal_POC\UWR\docs\project-handoff.md``` — architecture, resolver, validation, alternatives
- ```1:305:c:\Users\szfy8z\Personal_POC\UWR\docs\user-story.md``` — stories, acceptance criteria
- ```1:138:c:\Users\szfy8z\Personal_POC\UWR\index.html``` — shell, tabs, settings, script order
- ```15:490:c:\Users\szfy8z\Personal_POC\UWR\js\plan-data.js``` — APP, defaults, tournaments, blocks, `EXERCISE_ALTERNATIVES`, breath tables
- ```18:194:c:\Users\szfy8z\Personal_POC\UWR\js\plan.js``` — calendar, sessions, load math, breath extras, tracked lifts
- ```7:217:c:\Users\szfy8z\Personal_POC\UWR\js\storage.js``` — persistence, export/import
- ```4:627:c:\Users\szfy8z\Personal_POC\UWR\js\app.js``` — UI init, resolver, auto-moves, session cards, log form
- ```146:156:c:\Users\szfy8z\Personal_POC\UWR\css\styles.css``` — exercise-alternatives styling
