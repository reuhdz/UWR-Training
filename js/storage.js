/* =============================================================================
 * storage.js — localStorage persistence + JSON import/export
 * User-owned data (settings + logged workouts). The plan itself is in
 * plan-data.js and is NOT stored here (edit the file to change the plan).
 * ========================================================================== */

const LS_SETTINGS = "uwr_settings_v1";
const LS_WORKOUTS = "uwr_workout_log_v1";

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

/* ---- Workout log ----------------------------------------------------------- */
function sanitizeWorkout(w) {
  const out = {
    id: w.id || _uid(),
    date: w.date || todayISO(),
    type: String(w.type || "other").slice(0, 40),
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
  const name = String(e.name).slice(0, 80);
  const planned = e.planned && String(e.planned).trim().slice(0, 80);
  const out = {
    name,
    sets: Array.isArray(e.sets) ? e.sets.map((s) => {
      const set = { weight: numOrNull(s.weight), reps: numOrNull(s.reps), rpe: numOrNull(s.rpe) };
      const n = s.name && String(s.name).trim();
      if (n && n !== name) set.name = n.slice(0, 80);
      return set;
    }) : [],
  };
  if (planned && planned !== name) out.planned = planned;
  return out;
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
  };
}
function importData(parsed) {
  if (!parsed || typeof parsed !== "object") throw new Error("Invalid file");
  if (parsed.settings) { Settings._cache = null; Settings.save(parsed.settings); }
  if (parsed.workouts !== undefined) WorkoutLog.replaceAll(parsed.workouts);
  return true;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { Settings, WorkoutLog, exportData, importData, sanitizeWorkout };
}
