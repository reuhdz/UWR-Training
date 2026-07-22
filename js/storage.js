/* =============================================================================
 * storage.js — localStorage persistence + JSON import/export
 * User-owned data (settings + logged workouts). The plan itself is in
 * plan-data.js and is NOT stored here (edit the file to change the plan).
 * ========================================================================== */

const LS_SETTINGS = "uwr_settings_v1";
const LS_WORKOUTS = "uwr_workout_log_v1";
const LS_ADJUST = "uwr_schedule_adjust_v1";
const LS_UNAVAIL = "uwr_unavailable_v1";

// Reasons offered when adjusting a day (real-life disruptions)
const ADJUST_REASONS = ["Working late", "Practice cancelled", "Tired / recovery", "Sick", "Travel", "Schedule conflict", "Other"];

function _uid() {
  return "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function _read(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
  catch (e) { console.warn("read fail", key, e); return fallback; }
}
function _write(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); return true; }
  catch (e) { console.error("write fail", key, e); return false; }
}

/* ---- Settings -------------------------------------------------------------- */
const Settings = {
  _cache: null,
  get() {
    if (this._cache) return this._cache;
    const stored = _read(LS_SETTINGS, {});
    this._cache = {
      units: Object.assign({}, ATHLETE_DEFAULTS.units, stored.units),
      position: stored.position || ATHLETE_DEFAULTS.position,
      maxes: Object.assign({}, ATHLETE_DEFAULTS.maxes, stored.maxes),
      bodyweight: stored.bodyweight != null ? stored.bodyweight : ATHLETE_DEFAULTS.bodyweight,
      pullupAddedMax: stored.pullupAddedMax != null ? stored.pullupAddedMax : ATHLETE_DEFAULTS.pullupAddedMax,
      breathHoldPB: stored.breathHoldPB != null ? stored.breathHoldPB : ATHLETE_DEFAULTS.breathHoldPB,
      theme: stored.theme || "dark",
    };
    return this._cache;
  },
  save(patch) {
    const cur = this.get();
    const next = Object.assign({}, cur, patch);
    if (patch && patch.maxes) next.maxes = Object.assign({}, cur.maxes, patch.maxes);
    if (patch && patch.units) next.units = Object.assign({}, cur.units, patch.units);
    this._cache = next;
    _write(LS_SETTINGS, next);
    return next;
  },
  // maxes bundle in the shape the plan engine wants
  planMaxes() {
    const s = this.get();
    return Object.assign({}, s.maxes, { _pullAdd: s.pullupAddedMax, _breathPB: s.breathHoldPB, pullupAddedMax: s.pullupAddedMax });
  },
};

/* ---- Schedule adjustments -------------------------------------------------
 * User overrides on top of the fixed plan, one record per date:
 *   { date, type:"rest", reason, note }               → that day becomes rest
 *   { date, type:"move", toDate, reason, note }        → session relocated to toDate
 *   { date, type:"replace", replaceKind, slot?, ... }  → swap the workout for a
 *       different one. replaceKind ∈ slot|conditioning|mobility|custom|rest
 *       (slot uses this phase's tue/thu/fri session).
 * These are USER DATA (like logs) — the plan template itself is never mutated.
 */
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
const REPLACE_KINDS = ["slot", "conditioning", "mobility", "custom", "rest"];
function sanitizeAdjust(r) {
  if (!r || typeof r !== "object" || !ISO_RE.test(r.date || "")) return null;
  let type = r.type; if (!["rest", "move", "replace"].includes(type)) type = "rest";
  const out = { date: r.date, type, reason: String(r.reason || "").slice(0, 60), note: String(r.note || "").slice(0, 200) };
  if (type === "move") {
    if (!ISO_RE.test(r.toDate || "") || r.toDate === r.date) return null;
    out.toDate = r.toDate;
  }
  if (type === "replace") {
    out.replaceKind = REPLACE_KINDS.includes(r.replaceKind) ? r.replaceKind : "conditioning";
    if (out.replaceKind === "slot") out.slot = ["tue", "thu", "fri"].includes(r.slot) ? r.slot : "tue";
  }
  return out;
}
const ScheduleAdjust = {
  all() { return _read(LS_ADJUST, []); },
  forDate(date) { return this.all().find((r) => r.date === date) || null; },
  // sessions relocated INTO this date (from a "move" stored on the source date)
  movesInto(date) { return this.all().filter((r) => r.type === "move" && r.toDate === date).map((r) => ({ fromDate: r.date, record: r })); },
  set(rec) {
    const clean = sanitizeAdjust(rec);
    if (!clean) return null;
    const list = this.all().filter((r) => r.date !== clean.date);
    list.push(clean);
    _write(LS_ADJUST, list);
    return clean;
  },
  clear(date) { _write(LS_ADJUST, this.all().filter((r) => r.date !== date)); },
  clearAll() { _write(LS_ADJUST, []); },
  replaceAll(arr) { _write(LS_ADJUST, (arr || []).map(sanitizeAdjust).filter(Boolean)); },
};

/* ---- Availability (unavailable days) --------------------------------------
 * { dates:[ISO...], weekdays:[0-6...] }  (weekday: 0=Sun … 6=Sat, JS getDay()).
 * Unavailable days are auto-rested and their session is auto-rescheduled by the
 * engine layer (app.js resolveWeek). Manual per-day adjustments override this.
 */
const Availability = {
  get() {
    const r = _read(LS_UNAVAIL, null) || {};
    return {
      dates: Array.isArray(r.dates) ? r.dates.filter((d) => ISO_RE.test(d)) : [],
      weekdays: Array.isArray(r.weekdays) ? r.weekdays.map(Number).filter((n) => n >= 0 && n <= 6) : [],
    };
  },
  save(v) {
    v = v || {};
    _write(LS_UNAVAIL, {
      dates: [...new Set((v.dates || []).filter((d) => ISO_RE.test(d)))].sort(),
      weekdays: [...new Set((v.weekdays || []).map(Number).filter((n) => n >= 0 && n <= 6))].sort(),
    });
  },
  addDate(d) { const g = this.get(); if (!g.dates.includes(d)) g.dates.push(d); this.save(g); },
  removeDate(d) { const g = this.get(); this.save({ dates: g.dates.filter((x) => x !== d), weekdays: g.weekdays }); },
  toggleWeekday(n) { n = Number(n); const g = this.get(); g.weekdays = g.weekdays.includes(n) ? g.weekdays.filter((x) => x !== n) : g.weekdays.concat(n); this.save(g); },
  isUnavailable(dateISO) { const g = this.get(); if (g.dates.includes(dateISO)) return true; return g.weekdays.includes(parseISO(dateISO).getDay()); },
  clearAll() { _write(LS_UNAVAIL, { dates: [], weekdays: [] }); },
  replaceAll(v) { this.save(v || { dates: [], weekdays: [] }); },
};

/* ---- Workout log ----------------------------------------------------------- */
function sanitizeWorkout(w) {
  const out = {
    id: w.id || _uid(),
    date: w.date || todayISO(),
    type: w.type || "other",
    title: (w.title || "Workout").slice(0, 120),
    planRef: w.planRef || null,
    status: ["done", "partial", "skipped"].includes(w.status) ? w.status : "done",
    exercises: Array.isArray(w.exercises) ? w.exercises.map(sanitizeExercise).filter(Boolean) : [],
    metrics: sanitizeMetrics(w.metrics),
    notes: (w.notes || "").slice(0, 1000),
    createdAt: w.createdAt || Date.now(),
  };
  return out;
}
function sanitizeExercise(e) {
  if (!e || !e.name) return null;
  return {
    name: String(e.name).slice(0, 80),
    sets: Array.isArray(e.sets) ? e.sets.map((s) => ({
      weight: numOrNull(s.weight),
      reps: numOrNull(s.reps),
      rpe: numOrNull(s.rpe),
    })) : [],
  };
}
function sanitizeMetrics(m) {
  m = m || {};
  const out = {};
  ["breathHoldSec", "distanceYds", "intervals", "durationMin", "rounds"].forEach((k) => {
    if (m[k] != null && m[k] !== "") out[k] = numOrNull(m[k]);
  });
  return out;
}
function numOrNull(v) { if (v === "" || v == null) return null; const n = Number(v); return isNaN(n) ? null : n; }

const WorkoutLog = {
  all() { return _read(LS_WORKOUTS, []); },
  sorted() { return this.all().slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt)); },
  get(id) { return this.all().find((w) => w.id === id) || null; },
  forDate(dateISO) { return this.all().filter((w) => w.date === dateISO); },
  add(w) {
    const list = this.all();
    const clean = sanitizeWorkout(w);
    list.push(clean);
    _write(LS_WORKOUTS, list);
    return clean;
  },
  update(id, patch) {
    const list = this.all();
    const i = list.findIndex((w) => w.id === id);
    if (i < 0) return null;
    list[i] = sanitizeWorkout(Object.assign({}, list[i], patch, { id }));
    _write(LS_WORKOUTS, list);
    return list[i];
  },
  remove(id) { _write(LS_WORKOUTS, this.all().filter((w) => w.id !== id)); },
  clear() { _write(LS_WORKOUTS, []); },
  replaceAll(arr) { _write(LS_WORKOUTS, (arr || []).map(sanitizeWorkout)); },
};

/* ---- Import / Export ------------------------------------------------------- */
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
function importData(parsed) {
  if (!parsed || typeof parsed !== "object") throw new Error("Invalid file");
  if (parsed.settings) { Settings._cache = null; Settings.save(parsed.settings); }
  if (parsed.workouts !== undefined) WorkoutLog.replaceAll(parsed.workouts);
  if (parsed.scheduleAdjust !== undefined) ScheduleAdjust.replaceAll(parsed.scheduleAdjust);
  if (parsed.availability !== undefined) Availability.replaceAll(parsed.availability);
  invalidateCalendar();
  return true;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { Settings, WorkoutLog, ScheduleAdjust, Availability, ADJUST_REASONS, REPLACE_KINDS, exportData, importData, sanitizeWorkout, sanitizeAdjust };
}
