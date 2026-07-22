/* =============================================================================
 * plan.js — Plan engine
 * Expands BLOCKS/PHASES (plan-data.js) into a dated calendar and per-day
 * sessions, with load suggestions off the athlete's maxes. Pure, no DOM.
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

/* ---- Build the macrocycle calendar (cached) ------------------------------- */
let _calendarCache = null;
function buildCalendar() {
  if (_calendarCache) return _calendarCache;
  const start = APP.planStartMonday;
  const weeks = []; let wIndex = 0;
  BLOCKS.forEach((block) => {
    for (let wib = 0; wib < block.weeks; wib++) {
      const startDate = addDays(start, wIndex * 7);
      weeks.push({ weekIndex: wIndex, weekInBlock: wib + 1, blockId: block.id, phase: block.phase,
        startDate, endDate: addDays(startDate, 6), weekType: "normal", tournaments: [] });
      wIndex++;
    }
  });
  TOURNAMENTS.forEach((t) => {
    const w = weeks.find((wk) => t.date >= wk.startDate && t.date <= wk.endDate);
    if (w) { w.weekType = "competition"; w.tournaments.push(t);
      const prev = weeks[w.weekIndex - 1]; if (prev && prev.weekType === "normal") prev.weekType = "taper"; }
  });
  weeks.forEach((w) => { if (w.weekType === "normal" && w.weekInBlock % 4 === 0) w.weekType = "deload"; });
  weeks.forEach((w) => { w.wednesdayMode = w.weekIndex % 2 === 0 ? "UTL" : "UWR"; });
  _calendarCache = { start, weeks, endDate: weeks.length ? weeks[weeks.length - 1].endDate : start };
  return _calendarCache;
}
function invalidateCalendar() { _calendarCache = null; }
function weekForDate(dateISO) { return buildCalendar().weeks.find((w) => dateISO >= w.startDate && dateISO <= w.endDate) || null; }
function blockById(id) { return BLOCKS.find((b) => b.id === id); }
function phaseFor(week) { return PHASES[week.phase]; }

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
function weekPctBump(weekInBlock) { return Math.min(0.04, (weekInBlock - 1) * 0.01); } // gentle progressive overload

/* ---- Session builders ----------------------------------------------------- */
function sessionId(dateISO, slug) { return `${dateISO}__${slug}`; }

function buildGymSession(slot, week, maxes) {
  const phase = PHASES[week.phase];
  const cfg = phase.days[slot];
  if (!cfg) return null;
  const wt = week.weekType;
  if (wt === "competition") return null;
  const blocks = cfg.items.map((it) => {
    let sets = it.sets, pct = it.loadPct;
    if (wt === "deload") { sets = Math.max(2, sets - 1); if (pct) pct = pct * 0.8; }
    else if (wt === "taper") { sets = Math.max(2, Math.ceil(sets / 2)); /* keep intensity */ }
    else if (pct) pct = Math.min(0.95, pct + weekPctBump(week.weekInBlock));
    return {
      name: it.name, cues: it.note || "", quality: it.quality || cfg.focus,
      scheme: `${sets} × ${it.reps}`, rest: it.rest || "",
      load: pct ? suggestedLoad(it.lift, pct, maxes) : "",
    };
  });
  const noteBits = ["Warm up 10–12 min first (see Research)."];
  if (wt === "deload") noteBits.push("Deload — 1 fewer set, ~20% lighter, same lifts. Planned recovery.");
  if (wt === "taper") noteBits.push("Taper — keep the weight up, volume low. Move fast and crisp.");
  return { id: sessionId(week.startDate, "gym_" + slot), type: "strength", focus: cfg.focus,
    title: cfg.title, duration: cfg.duration || "", blocks, notes: noteBits.join(" ") };
}

// slot "tue" = recovery-breath (CO₂ tolerance); slot "fri" = calmness (breathing + later O₂)
function buildBreathExtra(week, pb, slot) {
  const phase = week.phase;
  const light = week.weekType === "deload" || week.weekType === "taper" || PHASES[phase].peak;
  const rounds = light ? 5 : 8;
  let table, title, extras = [];
  if (slot === "fri") {
    // Calmness / capacity progression
    if (phase === "p3") { table = makeO2Table(pb, rounds); title = "Breath — Calmness + O₂ tolerance"; extras = [{ name: "Diaphragmatic breathing", detail: "5 min slow nasal breathing before the table — down-regulate." }, { name: "VHL note (in-water, SUPERVISED)", detail: "Exhale-hold sprint reps only with a coach — not hyperventilation (Woorons)." }]; }
    else { table = makeCO2Table(pb, light ? 4 : 6); title = "Breath — Calmness (box + relaxed holds)"; extras = [{ name: "Box breathing", detail: "5 min, 4-4-4-4 — lower HR, build composure." }, { name: "Diaphragmatic breathing", detail: "Long slow exhales; relax the shoulders and jaw." }]; }
  } else {
    // Tuesday: recovery breath / CO₂ tolerance
    if (phase === "p1") { table = makeCO2Table(pb, light ? 4 : 6); title = "Breath — CO₂ Intro (dry)"; extras = [{ name: "Recovery-breathing drill", detail: "3×: simulate a surface, 3 quick recovery breaths, relax." }]; }
    else if (phase === "p4") { table = makeCO2Table(pb, light ? 4 : 5); title = "Breath — Light CO₂ (taper-friendly)"; extras = [{ name: "Box breathing", detail: "Stay calm and fresh — no max efforts." }]; }
    else { table = makeCO2Table(pb, rounds); title = "Breath — CO₂ Tolerance (dry)"; extras = [{ name: "Recovery-breathing drill", detail: "3×: simulate a surface, 3 quick recovery breaths, relax." }]; }
  }
  return { id: sessionId(week.startDate, "breath_" + slot), type: "breath", focus: "breath", title, table, extras,
    notes: "Optional add-on to today's gym session. Your primary in-water apnea is Sunday's supervised Deep End session.", safety: table.safety };
}

function buildRest(label, note) { return { type: "rest", focus: "recovery", title: label || "Rest Day", notes: note || "Full rest. Sleep, hydrate, eat — adaptation happens here." }; }
function buildPreComp(week) {
  return { id: sessionId(week.startDate, "activation"), type: "recovery", focus: "recovery", title: "Pre-Competition Activation", duration: "20 min",
    drills: [{ name: "Primer", detail: "Light full-body: a few jumps, med-ball throws, easy swim. Wake the system up — no fatigue." }],
    notes: "Competition week — stay loose and fresh." };
}
function buildFixedSunday(week) {
  const s = FIXED_SESSIONS.sunday;
  return { id: sessionId(week.startDate, "sunday_inwater"), type: "inwater", focus: s.focus, fixed: true,
    title: s.title, duration: s.duration, drills: s.items.map((t) => ({ name: t, detail: "" })),
    notes: s.notes, safety: "In-water breath-hold ONLY under Deep End supervision — never alone; no hyperventilation." };
}
function buildFixedWednesday(week) {
  return { id: sessionId(week.startDate, "wed_inwater"), type: "inwater", focus: FIXED_SESSIONS.wednesday.focus, fixed: true,
    title: `In-Water — ${week.wednesdayMode} (this week)`, duration: FIXED_SESSIONS.wednesday.duration,
    drills: [
      { name: `${week.wednesdayMode} session`, detail: week.wednesdayMode === "UTL" ? "Underwater Torpedo League." : "Underwater Rugby scrimmage / skills." },
      { name: "Optional repeated-sprint set", detail: "8–16 × 25 yd if the session allows — matches UWR's repeated-sprint demand." },
    ],
    notes: FIXED_SESSIONS.wednesday.notes + " This week: " + week.wednesdayMode + "." };
}

/* ---- Assemble a full week keyed by weekday -------------------------------- */
function sessionsForWeek(week, maxes) {
  maxes = Object.assign({ _pullAdd: (maxes && maxes.pullupAddedMax) || 25 }, maxes || ATHLETE_DEFAULTS.maxes);
  const pb = (maxes && maxes._breathPB) || ATHLETE_DEFAULTS.breathHoldPB;
  const phase = PHASES[week.phase];
  const isComp = week.weekType === "competition";
  const isLight = week.weekType === "deload" || week.weekType === "taper";
  const isPeak = !!phase.peak;

  const days = {};
  // Monday — FULL REST (athlete preference; day after heavy Sunday)
  days.monday = buildRest(isComp ? "Rest / Travel" : "Rest Day (post-Sunday)",
    isComp ? "Competition week — rest and travel." : "Full rest after the big Sunday load. Optional 5-min box breathing or an easy walk only. Your one guaranteed weekly rest day.");
  // Tuesday — gym + optional recovery-breath (comp: activation)
  days.tuesday = isComp ? buildPreComp(week) : buildGymSession("tue", week, maxes);
  days.tuesdayBreath = isComp ? null : buildBreathExtra(week, pb, "tue");
  // Wednesday — fixed in-water
  days.wednesday = buildFixedWednesday(week);
  // Thursday — gym (comp: rest)
  days.thursday = isComp ? buildRest("Rest — Competition Week") : buildGymSession("thu", week, maxes);
  // Friday — gym only on NORMAL weeks of non-peak phases; else rest (banks a 3rd rest day / peak has 2 gym days)
  if (isPeak) days.friday = buildRest("Rest Day", "Peak phase runs 2 short gym days (Tue/Thu). Friday is rest — freshness for games.");
  else if (isComp) days.friday = buildRest("Rest — Competition Week");
  else if (isLight) days.friday = buildRest("Rest / Easy (light week)", "Light week — Friday is rest to add a 3rd recovery day. Optional easy swim + mobility.");
  else { days.friday = buildGymSession("fri", week, maxes); days.fridayBreath = buildBreathExtra(week, pb, "fri"); }
  // Saturday — rest / optional technique swim
  days.saturday = isComp ? buildRest("🏆 Compete / Rest")
    : buildRest("Rest or light technique swim", "Optional easy 30-min technique swim (low HR) + mobility + shoulder-maintenance circuit. Otherwise easy — but Saturday is available if a session needs rescheduling here.");
  // Sunday — fixed big in-water day
  days.sunday = buildFixedSunday(week);

  week.tournaments.forEach((t) => { days["_tournament_" + WEEKDAYS[parseISO(t.date).getDay()]] = t; });
  return days;
}

function daySession(dateISO, maxes) {
  const week = weekForDate(dateISO);
  if (!week) return null;
  const days = sessionsForWeek(week, maxes);
  const dow = WEEKDAYS[parseISO(dateISO).getDay()];
  return { week, dow, date: dateISO, primary: days[dow],
    extra: dow === "tuesday" ? days.tuesdayBreath : (dow === "friday" ? days.fridayBreath : null),
    tournament: days["_tournament_" + dow] || null };
}

/* ---- Stats: which logged exercise names map to a chartable lift ----------- */
const TRACKED_LIFTS = [
  { key: "frontsquat", label: "Front Squat", match: ["Goblet / Front Squat", "Front Squat", "Front Squat (contrast)", "Front Squat or Trap-Bar DL"] },
  { key: "deadlift", label: "Deadlift", match: ["Deadlift", "Trap-Bar Deadlift", "Trap-Bar Speed Pull", "Romanian Deadlift", "Romanian Deadlift (speed)"] },
  { key: "bench", label: "Bench Press", match: ["Bench Press", "Speed Bench Press", "Bench Press or Overhead Press"] },
  { key: "ohp", label: "Overhead Press", match: ["Overhead Press", "Push Press", "DB Push Press"] },
  { key: "pullup", label: "Weighted Pull-Up", match: ["Weighted Pull-Up", "Pull-Up / Lat Pulldown", "Explosive Pull-Up"] },
];

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    buildCalendar, invalidateCalendar, weekForDate, sessionsForWeek, daySession, blockById, phaseFor,
    parseISO, toISO, addDays, diffDays, mondayOf, todayISO, round5, e1RM, prettyDate, prettyShort, suggestedLoad,
    WEEKDAYS, WEEKDAY_LABEL, TRACKED_LIFTS,
  };
}
