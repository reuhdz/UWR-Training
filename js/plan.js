/* =============================================================================
 * plan.js — Workout engine
 * Turns WORKOUT_TYPES templates (plan-data.js) into renderable workouts with
 * load suggestions off the athlete's maxes, and builds the daily CO₂ / O₂
 * breath tables. Pure, no DOM.
 * ========================================================================== */

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const WEEKDAY_LABEL = { sunday: "Sun", monday: "Mon", tuesday: "Tue", wednesday: "Wed", thursday: "Thu", friday: "Fri", saturday: "Sat" };

/* ---- date utils (all 'YYYY-MM-DD', local) --------------------------------- */
function parseISO(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }
function toISO(dt) { const y = dt.getFullYear(), m = String(dt.getMonth() + 1).padStart(2, "0"), d = String(dt.getDate()).padStart(2, "0"); return `${y}-${m}-${d}`; }
function addDays(s, n) { const dt = parseISO(s); dt.setDate(dt.getDate() + n); return toISO(dt); }
function diffDays(a, b) { return Math.round((parseISO(b) - parseISO(a)) / 86400000); }
function mondayOf(s) { const dt = parseISO(s); const dow = dt.getDay(); return addDays(s, dow === 0 ? -6 : 1 - dow); }
function todayISO() { return toISO(new Date()); }
function round5(n) { return Math.round(n / 5) * 5; }
function e1RM(weight, reps) { if (!weight || !reps) return 0; return Math.round(weight * (1 + reps / 30)); }
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function prettyDate(s) { const dt = parseISO(s); return `${MONTHS[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`; }
function prettyShort(s) { const dt = parseISO(s); return `${MONTHS[dt.getMonth()]} ${dt.getDate()}`; }

/* ---- Load prescription ---------------------------------------------------- */
function suggestedLoad(lift, pct, maxes) {
  if (!lift || !pct) return "";
  if (lift === "pullup") { const add = maxes._pullAdd || maxes.pullupAddedMax || 25; return `+~${round5(add * Math.min(1, pct))} lb (${Math.round(pct * 100)}%)`; }
  let base;
  if (lift === "front_squat") base = (maxes.squat || 0) * 0.85;   // front squat ~85% of back squat
  else if (lift === "trap_bar") base = maxes.deadlift || 0;
  else base = maxes[lift] || 0;
  if (!base) return `${Math.round(pct * 100)}%`;
  return `~${round5(base * pct)} lb (${Math.round(pct * 100)}%)`;
}

/* ---- Workout types -------------------------------------------------------- */
function workoutType(id) { return WORKOUT_TYPES.find((t) => t.id === id) || null; }
function workoutCategory(id) { return WORKOUT_CATEGORIES.find((c) => c.id === id) || null; }
function typesInCategory(catId) { return WORKOUT_TYPES.filter((t) => t.category === catId); }
// display info for any logged type id, including legacy coarse types
function typeInfo(id) {
  const t = workoutType(id);
  if (t) {
    const cat = workoutCategory(t.category);
    const label = cat && typesInCategory(t.category).length > 1 ? `${cat.label} — ${t.label}` : t.label;
    return { id, label, short: t.label, category: t.category, icon: cat ? cat.icon : "", focus: cat ? cat.focus : "recovery" };
  }
  const legacy = LEGACY_TYPE_LABELS[id] || LEGACY_TYPE_LABELS.other;
  return { id, label: legacy.label, short: legacy.label, category: null, icon: "", focus: legacy.focus };
}

function buildWorkout(typeId, maxes) {
  const t = workoutType(typeId);
  if (!t) return null;
  maxes = Object.assign({ _pullAdd: (maxes && maxes.pullupAddedMax) || 25 }, maxes || ATHLETE_DEFAULTS.maxes);
  const blocks = t.items.map((it) => ({
    name: it.name,
    cues: it.note || "",
    kind: it.kind || "main",
    scheme: it.scheme || `${it.sets} × ${it.reps}`,
    sets: it.sets || null,
    reps: it.reps || null,
    rest: it.rest || "",
    load: it.loadPct ? suggestedLoad(it.lift, it.loadPct, maxes) : "",
    alts: it.alts || null,
  }));
  const cat = workoutCategory(t.category);
  return { typeId: t.id, category: t.category, focus: cat ? cat.focus : "recovery", logAs: t.logAs,
    title: t.title, duration: t.duration || "", why: t.why || "", safety: t.safety || "",
    warmup: t.logAs === "lifts", blocks };
}

/* ---- Daily breath tables (same every day; scale with the PB) -------------- */
function breathTablesFor(pbSec, rounds) {
  pbSec = pbSec || ATHLETE_DEFAULTS.breathHoldPB;
  return { co2: makeCO2Table(pbSec, rounds || 8), o2: makeO2Table(pbSec, rounds || 8) };
}

/* ---- Stats: which logged exercise names map to a chartable lift ----------- */
const TRACKED_LIFTS = [
  { key: "squat", label: "Squat", match: ["Back Squat", "Front Squat", "Goblet / Front Squat", "Front Squat (contrast)", "Front Squat or Trap-Bar DL"] },
  { key: "deadlift", label: "Deadlift", match: ["Deadlift", "Trap-Bar Deadlift", "Trap-Bar Speed Pull", "Romanian Deadlift", "Romanian Deadlift (speed)"] },
  { key: "bench", label: "Bench Press", match: ["Bench Press", "Speed Bench Press", "Bench Press or Overhead Press"] },
  { key: "ohp", label: "Overhead Press", match: ["Overhead Press", "Push Press", "DB Push Press"] },
  { key: "pullup", label: "Weighted Pull-Up", match: ["Weighted Pull-Up", "Pull-Up / Lat Pulldown", "Explosive Pull-Up"] },
  { key: "row", label: "Barbell Row", match: ["Barbell Row"] },
];

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    parseISO, toISO, addDays, diffDays, mondayOf, todayISO, round5, e1RM, prettyDate, prettyShort, suggestedLoad,
    workoutType, workoutCategory, typesInCategory, typeInfo, buildWorkout, breathTablesFor,
    WEEKDAYS, WEEKDAY_LABEL, TRACKED_LIFTS,
  };
}
