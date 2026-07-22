/* =============================================================================
 * app.js — UI logic for the UWR Training Tracker
 * ========================================================================== */
(function () {
  "use strict";

  const state = { view: "day", cursor: null, editingId: null };
  const charts = {};
  // memoised cross-week auto-reschedule (see computeAutoMoves); keyed by a
  // signature of availability + adjustments so it self-invalidates on any change.
  let _autoMovesCache = null, _autoMovesSig = null;
  function invalidateAutoMoves() { _autoMovesSig = null; }

  /* ---- tiny helpers ---- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 2200);
  }
  function parseClock(str) {
    if (str == null || str === "") return null;
    str = String(str).trim();
    if (str.includes(":")) { const [m, s] = str.split(":").map(Number); return (m || 0) * 60 + (s || 0); }
    const n = Number(str); return isNaN(n) ? null : n;
  }
  function clampDate(iso) {
    const cal = buildCalendar();
    if (iso < cal.start) return cal.start;
    if (iso > cal.endDate) return cal.endDate;
    return iso;
  }

  /* ==========================================================================
   *  INIT
   * ======================================================================== */
  document.addEventListener("DOMContentLoaded", init);

  function init() {
    applyTheme(Settings.get().theme);
    state.cursor = clampDate(todayISO());
    wireHeader();
    wireTabs();
    wireWorkoutControls();
    wireLogHostDelegation();
    wireSettings();
    renderCountdown();
    renderWorkoutTab();
    renderRecentLog();
  }

  /* ==========================================================================
   *  HEADER / THEME / TABS
   * ======================================================================== */
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    $("#theme-toggle").textContent = theme === "dark" ? "🌙" : "☀️";
  }
  function wireHeader() {
    $("#theme-toggle").addEventListener("click", () => {
      const next = Settings.get().theme === "dark" ? "light" : "dark";
      Settings.save({ theme: next }); applyTheme(next);
      if ($("#tab-stats").hidden === false) renderStats();
    });
    $("#settings-btn").addEventListener("click", openSettings);
  }
  function renderCountdown() {
    const target = TOURNAMENTS.find((t) => t.tier === "target");
    if (!target) return;
    const d = diffDays(todayISO(), target.date);
    $("#countdown").textContent = d > 0
      ? `${d} days to ${target.name.replace(/[🇪🇸]/g, "").trim()}`
      : `${target.name} — go time!`;
  }
  function wireTabs() {
    $$(".tab-btn").forEach((btn) => btn.addEventListener("click", () => {
      const tab = btn.dataset.tab;
      $$(".tab-btn").forEach((b) => { b.classList.toggle("active", b === btn); b.setAttribute("aria-selected", b === btn); });
      $$(".tab-panel").forEach((p) => { p.hidden = p.id !== "tab-" + tab; });
      if (tab === "plan") renderPlanOverview();
      if (tab === "stats") renderStats();
      if (tab === "research") renderResearch();
    }));
  }
  function goToWorkout(view) {
    state.view = view;
    $$(".tab-btn").forEach((b) => { const on = b.dataset.tab === "workout"; b.classList.toggle("active", on); b.setAttribute("aria-selected", on); });
    $$(".tab-panel").forEach((p) => { p.hidden = p.id !== "tab-workout"; });
    $$("#view-seg .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    renderWorkoutTab();
  }

  /* ==========================================================================
   *  FULL PLAN TAB — whole macrocycle at a glance
   * ======================================================================== */
  const PLAN_DOW = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  function shortSessionLabel(s, dow, wk) {
    if (!s) return "—";
    if (s.type === "rest") return "Rest";
    if (s.type === "inwater") return dow === "sunday" ? "UTL+DEF" : (wk.wednesdayMode || "In-water");
    if (s.type === "recovery") return "Prime";
    if (s.focus === "power") return "Power";
    if (s.focus === "strength") return "Strength";
    return cap(Array.isArray(s.focus) ? s.focus[0] : s.focus || "");
  }
  /* ==========================================================================
   *  SCHEDULE RESOLVER — layers the fixed plan with the user's real life
   *  order of precedence, per day:
   *    1. base plan (sessionsForWeek)
   *    2. unavailability (auto): unavailable day → rest; its gym session is
   *       auto-rescheduled to the next open (base-rest, available) day this week
   *    3. manual per-day adjustments (rest / move / replace) — always win
   *  Returns { week, base, dates, order, cells } where each cell is:
   *    { date, dow, adj, unavailable, status, statusNote, cards[], incoming[], tournament }
   * ======================================================================== */
  const RES_ORDER = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  function replacementSession(adj, week, maxes) {
    const kind = adj.replaceKind;
    if (kind === "slot") {
      const s = buildGymSession(adj.slot, week, maxes);
      if (s) return Object.assign({}, s, { id: s.id, title: s.title + " (swapped in)", _replaced: true });
    }
    if (kind === "rest") {
      return { type: "rest", focus: "recovery", title: "Adjusted — Rest", _replaced: true,
        notes: `${adj.reason || "Rest"}${adj.note ? " — " + adj.note : ""}.` };
    }
    if (kind === "mobility") {
      return { id: "rep-mob-" + adj.date, type: "conditioning", focus: "recovery", title: "Mobility & Breath (swapped in)", duration: "30–40 min", _replaced: true,
        drills: [
          { name: "Full-body mobility flow", detail: "Hips, T-spine, ankles, shoulders — 10 min, easy." },
          { name: "Diaphragmatic breathing", detail: "5 min: 4s in / 6s out, nasal, fully relaxed." },
          { name: "Box breathing", detail: "5 min 4-4-4-4 to down-regulate." },
          { name: "Optional easy swim", detail: "15–20 min low-HR technique swim." },
        ],
        notes: adj.note || "Low-intensity recovery in place of the planned session." };
    }
    if (kind === "custom") {
      return { id: "rep-custom-" + adj.date, type: "conditioning", focus: "endurance", title: adj.note ? adj.note : "Custom session", _replaced: true,
        drills: [{ name: adj.note || "Your own session", detail: "Log what you actually did." }],
        notes: "Custom replacement — log your actual work below." };
    }
    // conditioning (default)
    return { id: "rep-cond-" + adj.date, type: "conditioning", focus: "endurance", title: "Easy Conditioning (swapped in)", duration: "25–35 min", _replaced: true,
      drills: [
        { name: "Zone-2 cardio", detail: "20–30 min easy bike / row / swim at a nasal-breathing pace." },
        { name: "Core circuit", detail: "3 rounds: plank 45s · dead-bug 8/side · pallof press 10/side." },
        { name: "Cooldown breathing", detail: "5 min slow exhales." },
      ],
      notes: adj.note || "Lighter aerobic + core in place of the planned session." };
  }

  /* Cross-week auto-reschedule of sessions displaced by unavailable days.
   * Scans the whole macrocycle once (memoised). Rules:
   *   - a "displaced" day = unavailable + no manual adjustment + base is a gym
   *     (strength) session.
   *   - an "open slot" = an available, base-REST day that is NOT Monday (the one
   *     guaranteed rest day), not manually adjusted, not a manual move target,
   *     and not already filled. Saturday is the usual open slot; light/peak/comp
   *     weeks also free up Friday.
   *   - each displaced session is greedily placed on the earliest open slot AFTER
   *     its date, within this week or the next 2 weeks (weekIndex ≤ source+2).
   *     If none exists in that window it is skipped.
   * Returns { movedTo:{fromDate→toDate|null}, movedIn:{toDate→[fromDate,…]} }.
   */
  const AUTO_MOVE_LOOKAHEAD_WEEKS = 2;
  function computeAutoMoves() {
    const cal = buildCalendar();
    const maxes = Settings.planMaxes();
    const avail = Availability.get();
    const allAdj = ScheduleAdjust.all();
    const adjDates = new Set(allAdj.map((r) => r.date));
    const moveTargets = new Set(allAdj.filter((r) => r.type === "move").map((r) => r.toDate));
    const isUnavail = (date) => avail.dates.includes(date) || avail.weekdays.includes(parseISO(date).getDay());

    const weekCache = {};
    const baseFor = (w) => (weekCache[w.startDate] || (weekCache[w.startDate] = sessionsForWeek(w, maxes)));
    const days = [];
    cal.weeks.forEach((w) => {
      const base = baseFor(w);
      RES_ORDER.forEach((dow, i) => days.push({ date: addDays(w.startDate, i), dow, base: base[dow], wi: w.weekIndex }));
    });

    const displaced = days
      .filter((d) => !adjDates.has(d.date) && isUnavail(d.date) && d.base && d.base.type === "strength")
      .sort((a, b) => (a.date < b.date ? -1 : 1));

    const slotUsed = {};
    const isOpen = (d) => d.dow !== "monday" && d.base && d.base.type === "rest" && !isUnavail(d.date) && !adjDates.has(d.date) && !moveTargets.has(d.date) && !slotUsed[d.date];

    const movedTo = {}, movedIn = {};
    displaced.forEach((d) => {
      const target = days.find((x) => x.date > d.date && x.wi <= d.wi + AUTO_MOVE_LOOKAHEAD_WEEKS && isOpen(x));
      if (target) {
        slotUsed[target.date] = true;
        movedTo[d.date] = target.date;
        (movedIn[target.date] = movedIn[target.date] || []).push(d.date);
      } else movedTo[d.date] = null;
    });
    return { movedTo, movedIn };
  }
  function autoMovesSig() { return JSON.stringify(Availability.get()) + "|" + JSON.stringify(ScheduleAdjust.all()); }
  function autoMoves() {
    const sig = autoMovesSig();
    if (_autoMovesSig !== sig) { _autoMovesCache = computeAutoMoves(); _autoMovesSig = sig; }
    return _autoMovesCache;
  }

  function resolveWeek(week, maxes) {
    const base = sessionsForWeek(week, maxes);
    const dates = {}; RES_ORDER.forEach((d, i) => (dates[d] = addDays(week.startDate, i)));
    const avail = Availability.get();
    const allAdj = ScheduleAdjust.all();
    const adjByDate = {}; allAdj.forEach((r) => (adjByDate[r.date] = r));
    const isUnavail = (date) => avail.dates.includes(date) || avail.weekdays.includes(parseISO(date).getDay());
    const baseExtra = (dow) => (dow === "tuesday" ? base.tuesdayBreath : dow === "friday" ? base.fridayBreath : null);
    const am = autoMoves();

    const manual = {}, unavail = {};
    RES_ORDER.forEach((dow) => { manual[dow] = adjByDate[dates[dow]] || null; unavail[dow] = !manual[dow] && isUnavail(dates[dow]); });

    const cells = {};
    RES_ORDER.forEach((dow) => {
      const date = dates[dow];
      const adj = manual[dow];
      const cell = { date, dow, adj, unavailable: unavail[dow], status: "plan", statusNote: "", cards: [], incoming: [], tournament: base["_tournament_" + dow] || null };

      // sessions moved INTO this date: manual moves + cross-week auto-reschedules
      const incoming = [];
      allAdj.forEach((r) => {
        if (r.type === "move" && r.toDate === date) {
          const src = daySession(r.fromDate, maxes);
          if (src && src.primary) incoming.push(Object.assign({}, src.primary, { _reschedFrom: r.fromDate }));
          if (src && src.extra) incoming.push(Object.assign({}, src.extra, { _reschedFrom: r.fromDate }));
        }
      });
      (am.movedIn[date] || []).forEach((fromDate) => {
        const src = daySession(fromDate, maxes);
        if (src && src.primary) incoming.push(Object.assign({}, src.primary, { _reschedFrom: fromDate, _auto: true }));
        if (src && src.extra) incoming.push(Object.assign({}, src.extra, { _reschedFrom: fromDate, _auto: true }));
      });

      if (adj && adj.type === "rest") {
        cell.status = "rest"; cell.statusNote = (adj.reason || "Rest") + (adj.note ? " — " + adj.note : "");
        cell.cards.push({ type: "rest", focus: "recovery", title: "Adjusted — Rest", _adjusted: true,
          notes: `${adj.reason || "Rest"}${adj.note ? " — " + adj.note : ""}.${base[dow] && base[dow].type !== "rest" ? ` Originally planned: ${base[dow].title} (skipped).` : ""}` });
      } else if (adj && adj.type === "move") {
        cell.status = "moved"; cell.statusNote = "Moved to " + prettyShort(adj.toDate);
        cell.cards.push({ type: "rest", focus: "recovery", title: `Moved to ${prettyDate(adj.toDate)}`, _adjusted: true,
          notes: `${base[dow] ? "Originally: " + base[dow].title + ". " : ""}Rescheduled to ${prettyDate(adj.toDate)}${adj.reason ? " (" + adj.reason + ")" : ""}.` });
      } else if (adj && adj.type === "replace") {
        cell.status = "replaced"; cell.statusNote = "Replaced" + (adj.reason ? " — " + adj.reason : "");
        cell.cards.push(replacementSession(adj, week, maxes));
      } else if (unavail[dow]) {
        cell.status = "unavailable";
        const to = am.movedTo[date];
        cell.statusNote = to ? `Unavailable — session auto-moved to ${prettyShort(to)}.`
          : (base[dow] && base[dow].type === "strength") ? "Unavailable — no open day in the next 2 weeks, session skipped." : "Unavailable — rest.";
        cell.cards.push({ type: "rest", focus: "recovery", title: "Unavailable — Rest", _adjusted: true,
          notes: `${cell.statusNote}${base[dow] && base[dow].type !== "rest" ? ` Originally planned: ${base[dow].title}.` : ""}` });
      } else if (base[dow] && base[dow].type === "rest" && incoming.length) {
        cell.status = "incoming"; // rescheduled work replaces the rest day
      } else {
        cell.cards.push(base[dow]);
        const ex = baseExtra(dow);
        if (ex && base[dow] && base[dow].type !== "rest") cell.cards.push(ex);
      }

      incoming.forEach((s) => { cell.cards.push(s); cell.incoming.push(s); });
      if (incoming.length && cell.status === "plan") cell.status = "incoming";
      cells[dow] = cell;
    });

    return { week, base, dates, order: RES_ORDER, cells };
  }

  function renderPlanOverview() {
    const host = $("#plan-overview");
    const cal = buildCalendar();
    const maxes = Settings.planMaxes();
    const legend =
      `<div class="po-legend">
        ${["strength", "power", "endurance", "breath", "recovery"].map((f) => `<span class="po-leg"><i class="dot" style="background:${focusColor(f)}"></i>${cap(f)}</span>`).join("")}
        <span class="po-leg"><i class="po-breath">🫁</i>breath add-on</span>
        <span class="po-leg"><span class="po-type type-deload">D</span>eload · <span class="po-type type-taper">T</span>aper · <span class="po-type type-competition">C</span>omp</span>
      </div>`;
    let html = `<div class="po-intro"><h2>Full training plan</h2>
      <p class="muted small">The whole ${cal.weeks.length}-week macrocycle (${prettyShort(cal.start)} – ${prettyShort(cal.endDate)}) to Worlds. Tap any day to open it, or a week label for the week view.</p></div>${legend}`;

    BLOCKS.forEach((block) => {
      const weeks = cal.weeks.filter((w) => w.blockId === block.id);
      if (!weeks.length) return;
      const ph = PHASES[block.phase];
      const start = weeks[0].startDate, end = weeks[weeks.length - 1].endDate;
      let rows = `<div class="po-week po-head"><span class="po-wklabel head"></span><div class="po-days">${PLAN_DOW.map((d) => `<span class="po-dh">${WEEKDAY_LABEL[d][0]}</span>`).join("")}</div></div>`;
      weeks.forEach((w) => {
        const res = resolveWeek(w, maxes);
        const cells = PLAN_DOW.map((d, i) => {
          const date = res.dates[d];
          const cell = res.cells[d];
          const s = res.base[d];
          const main = cell.cards[0] || s;
          const hasBreath = cell.status === "plan" && ((d === "tuesday" && res.base.tuesdayBreath) || (d === "friday" && res.base.fridayBreath));
          const isToday = date === todayISO();
          let fclass = focusClassFor(main), label = shortSessionLabel(main, d, w), title = (main ? main.title : "") + " — " + prettyDate(date), mark = "";
          if (cell.status === "rest") { fclass = "focus-recovery"; label = "Rest*"; title = cell.statusNote + " — " + prettyDate(date); }
          else if (cell.status === "moved") { fclass = "focus-recovery"; label = "→" + prettyShort(cell.adj.toDate).replace(/^[A-Za-z]+ /, ""); title = "Moved to " + prettyDate(cell.adj.toDate); }
          else if (cell.status === "unavailable") { fclass = "focus-recovery"; label = "🚫"; title = cell.statusNote + " — " + prettyDate(date); }
          else if (cell.status === "replaced") { label = "⇄ " + label.replace(" (swapped in)", ""); title = main.title + " — " + prettyDate(date); }
          if (cell.incoming.length) mark = `<i class="po-in" title="rescheduled in">＋</i>`;
          const isAdj = cell.adj || cell.unavailable || cell.incoming.length;
          return `<button class="po-cell ${fclass} ${isToday ? "is-today" : ""} ${isAdj ? "is-adjusted" : ""}" data-goday="${date}" title="${esc(title)}">${esc(label)}${hasBreath ? `<i class="po-breath">🫁</i>` : ""}${mark}</button>`;
        }).join("");
        const tflag = w.tournaments.length ? `<i class="po-tourn" title="${esc(w.tournaments.map((t) => t.name).join(", "))}">🏆</i>` : "";
        const cur = state.cursor >= w.startDate && state.cursor <= w.endDate;
        rows += `<div class="po-week ${cur ? "is-current" : ""}">
          <button class="po-wklabel" data-goweek="${w.startDate}"><b>W${w.weekIndex + 1}</b> <span class="po-wkdate">${prettyShort(w.startDate)}</span> <span class="po-type type-${w.weekType}" title="${esc(w.weekType)}">${w.weekType[0].toUpperCase()}</span>${tflag}</button>
          <div class="po-days">${cells}</div>
        </div>`;
      });
      html += `<div class="po-phase">
        <div class="po-phase-head" style="border-left:5px solid ${ph.color}">
          <div class="po-phase-name">${esc(ph.label)}</div>
          <div class="po-phase-meta muted small">${prettyShort(start)} – ${prettyShort(end)} · ${block.weeks} weeks · ${esc(ph.loadNote)}</div>
          <div class="po-phase-goal small">${esc(block.summary)}</div>
        </div>
        <div class="po-grid">${rows}</div>
      </div>`;
    });
    host.innerHTML = html;
    $$("[data-goday]", host).forEach((c) => c.addEventListener("click", () => { state.cursor = clampDate(c.dataset.goday); goToWorkout("day"); }));
    $$("[data-goweek]", host).forEach((c) => c.addEventListener("click", () => { state.cursor = clampDate(c.dataset.goweek); goToWorkout("week"); }));
  }

  /* ==========================================================================
   *  WORKOUT TAB
   * ======================================================================== */
  function wireWorkoutControls() {
    $$("#view-seg .seg-btn").forEach((btn) => btn.addEventListener("click", () => {
      $$("#view-seg .seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
      state.view = btn.dataset.view;
      renderWorkoutTab();
    }));
    $("#nav-prev").addEventListener("click", () => shiftCursor(-1));
    $("#nav-next").addEventListener("click", () => shiftCursor(1));
    $("#nav-today").addEventListener("click", () => { state.cursor = clampDate(todayISO()); renderWorkoutTab(); });
  }
  function shiftCursor(dir) {
    if (state.view === "day") state.cursor = clampDate(addDays(state.cursor, dir));
    else if (state.view === "week") state.cursor = clampDate(addDays(state.cursor, dir * 7));
    else {
      const dt = parseISO(state.cursor); dt.setMonth(dt.getMonth() + dir); state.cursor = clampDate(toISO(dt));
    }
    renderWorkoutTab();
  }

  function renderWorkoutTab() {
    renderBlockBanner();
    if (state.view === "day") renderDayView();
    else if (state.view === "week") renderWeekView();
    else renderMonthView();
  }

  function renderBlockBanner() {
    const wk = weekForDate(state.cursor);
    const host = $("#block-banner");
    if (!wk) { host.style.display = "none"; return; }
    host.style.display = "";
    const block = blockById(wk.blockId);
    const phase = PHASES[wk.phase];
    const totalWeeks = buildCalendar().weeks.length;
    const typeBadge = wk.weekType !== "normal" ? `<span class="wk-badge">${wk.weekType}</span>` : "";
    host.style.background = `linear-gradient(100deg, ${phase.color}, ${shade(phase.color, -18)})`;
    host.innerHTML =
      `<div class="bb-phase">${esc(phase.label)}${typeBadge}</div>
       <div class="bb-meta">Week ${wk.weekIndex + 1} of ${totalWeeks} · Block week ${wk.weekInBlock}/${block.weeks} · ${prettyShort(wk.startDate)}–${prettyShort(wk.endDate)}</div>
       <div class="bb-summary">${esc(block.summary)}</div>`;
  }

  /* ----- DAY VIEW ----- */
  function renderDayView() {
    const host = $("#plan-view");
    const maxes = Settings.planMaxes();
    const week = weekForDate(state.cursor);
    if (!week) { host.innerHTML = emptyOutOfRange(); return; }
    const res = resolveWeek(week, maxes);
    const dow = WEEKDAYS[parseISO(state.cursor).getDay()];
    const cell = res.cells[dow];
    let html = `<div class="session-day-label">${fullWeekday(dow)} · ${prettyDate(state.cursor)}${state.cursor === todayISO() ? " · Today" : ""}</div>`;
    if (cell.tournament) html += tournamentFlag(cell.tournament);
    html += adjustBarHTML(state.cursor, cell.adj, cell.unavailable, week, maxes);
    if (!cell.cards.length) html += sessionCard({ type: "rest", focus: "recovery", title: "Rest", notes: "Nothing scheduled." }, state.cursor);
    cell.cards.forEach((s) => (html += sessionCard(s, state.cursor)));
    host.innerHTML = html;
    wireAdjustPanel(state.cursor);
  }

  /* ----- schedule adjustment UI ----- */
  function adjustBadge(adj, unavailable) {
    if (adj && adj.type === "rest") return `<span class="adj-chip rest">⏸ Rest — ${esc(adj.reason || "adjusted")}</span>`;
    if (adj && adj.type === "move") return `<span class="adj-chip move">→ Moved to ${esc(prettyShort(adj.toDate))}${adj.reason ? " · " + esc(adj.reason) : ""}</span>`;
    if (adj && adj.type === "replace") return `<span class="adj-chip replace">⇄ Replaced${adj.reason ? " · " + esc(adj.reason) : ""}</span>`;
    if (unavailable) return `<span class="adj-chip unavail">🚫 Unavailable — auto-rest</span>`;
    return `<span class="muted small">On plan</span>`;
  }
  // options for "replace with": this phase's gym slots + presets
  function replaceOptions(adj, week, maxes) {
    const opts = [];
    ["tue", "thu", "fri"].forEach((slot) => {
      const s = buildGymSession(slot, week, maxes);
      if (s) opts.push({ value: "slot:" + slot, label: `Do ${slot === "tue" ? "Tue" : slot === "thu" ? "Thu" : "Fri"} session — ${s.title}` });
    });
    opts.push({ value: "conditioning", label: "Easy conditioning + core" });
    opts.push({ value: "mobility", label: "Mobility & breath (recovery)" });
    opts.push({ value: "custom", label: "Custom (log my own)" });
    const sel = adj && adj.type === "replace" ? (adj.replaceKind === "slot" ? "slot:" + adj.slot : adj.replaceKind) : "";
    return opts.map((o) => `<option value="${o.value}" ${o.value === sel ? "selected" : ""}>${esc(o.label)}</option>`).join("");
  }
  function adjustBarHTML(dateISO, adj, unavailable, week, maxes) {
    const reasons = (typeof ADJUST_REASONS !== "undefined" ? ADJUST_REASONS : ["Working late", "Other"]);
    const showSummary = adj || unavailable;
    return `<div class="adjust-bar">
      ${showSummary ? `<div class="adjust-summary">${adjustBadge(adj, unavailable)}</div>` : ""}
      <button class="adjust-toggle-btn" id="adjust-toggle" aria-expanded="false" title="Adjust this day">🗓 Adjust day</button>
    </div>
    <div id="adjust-panel" class="adjust-panel" hidden>
      <p class="muted small">Life happens — rest, move, or swap this day's workout, or mark it unavailable so the schedule auto-adjusts. Your logged workouts are never affected.</p>
      <div class="adjust-row">
        <label>Reason<select id="adj-reason">${reasons.map((r) => `<option value="${esc(r)}" ${adj && adj.reason === r ? "selected" : ""}>${esc(r)}</option>`).join("")}</select></label>
        <label>Note (optional)<input type="text" id="adj-note" value="${adj ? esc(adj.note || "") : ""}" placeholder="e.g. shifted to Saturday" /></label>
      </div>
      <div class="adjust-actions">
        <button class="secondary-btn" id="adj-rest">⏸ Mark as rest</button>
        <span class="adj-move-wrap"><label class="inline">Move to <input type="date" id="adj-todate" value="${esc(adj && adj.toDate ? adj.toDate : addDays(dateISO, 1))}" /></label>
        <button class="secondary-btn" id="adj-move">→ Move session</button></span>
      </div>
      <div class="adjust-actions">
        <span class="adj-move-wrap"><label class="inline">Replace with <select id="adj-replace-kind">${replaceOptions(adj, week, maxes)}</select></label>
        <button class="secondary-btn" id="adj-replace">⇄ Replace</button></span>
        ${unavailable
          ? `<button class="secondary-btn" id="adj-available">✓ Available again</button>`
          : `<button class="secondary-btn" id="adj-unavail" title="Auto-rest and reschedule this day's session to the next open day (up to 2 weeks out)">🚫 Mark unavailable</button>`}
        ${adj ? `<button class="danger-btn" id="adj-reset">↩ Reset to plan</button>` : ""}
      </div>
    </div>`;
  }
  function wireAdjustPanel(dateISO) {
    const toggle = $("#adjust-toggle");
    if (!toggle) return;
    const panel = $("#adjust-panel");
    toggle.addEventListener("click", () => { const open = panel.hidden; panel.hidden = !open; toggle.setAttribute("aria-expanded", String(open)); });
    const reason = () => ($("#adj-reason") ? $("#adj-reason").value : "");
    const note = () => ($("#adj-note") ? $("#adj-note").value : "");
    const rest = $("#adj-rest"); if (rest) rest.addEventListener("click", () => { ScheduleAdjust.set({ date: dateISO, type: "rest", reason: reason(), note: note() }); afterAdjust("Day set to rest ⏸"); });
    const move = $("#adj-move"); if (move) move.addEventListener("click", () => {
      const to = $("#adj-todate").value;
      if (!to || to === dateISO) { toast("Pick a different target day"); return; }
      ScheduleAdjust.set({ date: dateISO, type: "move", toDate: to, reason: reason(), note: note() });
      afterAdjust(`Moved to ${prettyShort(to)} →`);
    });
    const replace = $("#adj-replace"); if (replace) replace.addEventListener("click", () => {
      const raw = $("#adj-replace-kind").value; // "slot:tue" | "conditioning" | ...
      const rec = { date: dateISO, type: "replace", reason: reason(), note: note() };
      if (raw.indexOf("slot:") === 0) { rec.replaceKind = "slot"; rec.slot = raw.split(":")[1]; }
      else rec.replaceKind = raw;
      ScheduleAdjust.set(rec);
      afterAdjust("Workout replaced ⇄");
    });
    const unavail = $("#adj-unavail"); if (unavail) unavail.addEventListener("click", () => { Availability.addDate(dateISO); afterAdjust("Marked unavailable 🚫"); });
    const avail = $("#adj-available"); if (avail) avail.addEventListener("click", () => { Availability.removeDate(dateISO); afterAdjust("Available again ✓"); });
    const reset = $("#adj-reset"); if (reset) reset.addEventListener("click", () => { ScheduleAdjust.clear(dateISO); afterAdjust("Reset to plan ↩"); });
  }
  function afterAdjust(msg) { invalidateAutoMoves(); toast(msg); renderWorkoutTab(); if (!$("#tab-plan").hidden) renderPlanOverview(); }

  /* ----- WEEK VIEW ----- */
  function renderWeekView() {
    const host = $("#plan-view");
    const wk = weekForDate(state.cursor);
    if (!wk) { host.innerHTML = emptyOutOfRange(); return; }
    const maxes = Settings.planMaxes();
    const res = resolveWeek(wk, maxes);
    let cards = "";
    res.order.forEach((dow) => {
      const date = res.dates[dow];
      const cell = res.cells[dow];
      const main = cell.cards[0] || res.base[dow];
      const tourn = cell.tournament;
      let focusClass = focusClassFor(main);
      let title = main ? main.title : "—";
      let detail = "";
      let adjBadge = "";
      if (cell.status === "rest") { focusClass = "focus-recovery"; adjBadge = `<span class="wd-adj">⏸</span>`; detail = cell.statusNote; }
      else if (cell.status === "moved") { focusClass = "focus-recovery"; adjBadge = `<span class="wd-adj">→</span>`; detail = cell.statusNote; }
      else if (cell.status === "unavailable") { focusClass = "focus-recovery"; adjBadge = `<span class="wd-adj unavail">🚫</span>`; detail = cell.statusNote; }
      else if (cell.status === "replaced") { adjBadge = `<span class="wd-adj">⇄</span>`; detail = weekDayDetail(main, dow, res.base); }
      else detail = weekDayDetail(main, dow, res.base);
      if (cell.incoming.length) { detail = (detail ? detail + " · " : "") + "＋ rescheduled in"; adjBadge += `<span class="wd-adj in">＋</span>`; }
      const isAdjusted = cell.adj || cell.unavailable || cell.incoming.length;
      cards += `<div class="week-day-card clickable ${focusClass} ${date === todayISO() ? "is-today" : ""} ${isAdjusted ? "is-adjusted" : ""}" data-goday="${date}">
        <div class="wd-top"><span class="wd-day">${WEEKDAY_LABEL[dow]} ${adjBadge}</span><span class="wd-date">${prettyShort(date)}</span></div>
        <div class="wd-title">${tourn ? "🏆 " : ""}${esc(title)}</div>
        <div class="wd-detail">${esc(detail)}</div>
      </div>`;
    });
    host.innerHTML = `<div class="week-grid">${cards}</div>`;
    $$("[data-goday]", host).forEach((c) => c.addEventListener("click", () => {
      state.cursor = c.dataset.goday; state.view = "day";
      $$("#view-seg .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === "day"));
      renderWorkoutTab();
    }));
  }
  function weekDayDetail(s, dow, days) {
    if (!s) return "";
    let base = "";
    if (s.type === "strength") base = s.blocks.slice(0, 3).map((b) => b.name).join(", ");
    else if (s.drills) base = s.drills.map((d) => d.name).join(", ");
    else if (s.type === "rest") base = "Full rest";
    else base = s.duration || "";
    if (dow === "tuesday" && days.tuesdayBreath) base += " · + Breath: " + days.tuesdayBreath.table.kind;
    if (dow === "friday" && days.fridayBreath) base += " · + Breath: " + days.fridayBreath.table.kind;
    return base;
  }

  /* ----- MONTH VIEW ----- */
  function renderMonthView() {
    const host = $("#plan-view");
    const cur = parseISO(state.cursor);
    const y = cur.getFullYear(), m = cur.getMonth();
    const monthStart = toISO(new Date(y, m, 1));
    const monthEnd = toISO(new Date(y, m + 1, 0));
    const weeks = buildCalendar().weeks.filter((w) => !(w.endDate < monthStart || w.startDate > monthEnd));
    let rows = "";
    if (!weeks.length) {
      rows = `<div class="empty-state">No planned training this month (outside the ${prettyShort(buildCalendar().start)}–${prettyShort(buildCalendar().endDate)} macrocycle).</div>`;
    } else {
      weeks.forEach((w) => {
        const phase = PHASES[w.phase];
        const dots = ["strength", "endurance", "breath", "power"].map((f) => {
          const g = blockById(w.blockId).goals[f] || 0;
          return g >= 2 ? `<span class="dot" style="background:${focusColor(f)}" title="${f}"></span>` : "";
        }).join("");
        const isCur = state.cursor >= w.startDate && state.cursor <= w.endDate;
        const tflag = w.tournaments.length ? " 🏆" : "";
        rows += `<div class="month-week-row ${isCur ? "is-current" : ""}" data-goweek="${w.startDate}">
          <div class="mw-label"><b>Wk ${w.weekIndex + 1}</b>${prettyShort(w.startDate)}–${prettyShort(w.endDate)}</div>
          <div>
            <div class="mw-dots"><span class="mw-type type-${w.weekType}">${w.weekType}</span>${dots}${tflag}</div>
            <div class="muted small" style="margin-top:4px">${esc(phase.label)}</div>
          </div>
        </div>`;
      });
    }
    host.innerHTML =
      `<div class="month-head"><h2>${MONTHS_FULL[m]} ${y}</h2></div>
       <div class="month-weeks">${rows}</div>`;
    $$("[data-goweek]", host).forEach((r) => r.addEventListener("click", () => {
      state.cursor = r.dataset.goweek; state.view = "week";
      $$("#view-seg .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === "week"));
      renderWorkoutTab();
    }));
  }

  /* ----- session card renderer ----- */
  function sessionCard(s, dateISO) {
    if (!s) return "";
    const logged = s.id && WorkoutLog.all().some((w) => w.planRef === s.id);
    const focusClass = focusClassFor(s);
    let body = "";
    if (s.type === "strength") {
      body = `<ul class="ex-list">` + s.blocks.map((b) => {
        const g = alternativesFor(b.name);
        const nameHtml = g
          ? `<button type="button" class="ex-name ex-alt-toggle" aria-expanded="false" title="Tap for swap options">${esc(b.name)}<span class="ex-alt-caret" aria-hidden="true">▾</span></button>`
          : `<div class="ex-name">${esc(b.name)}</div>`;
        const altsHtml = g
          ? `<div class="ex-alts" hidden><div class="ex-alts-head">Swap options — ${esc(g.label)}</div><ul>${g.alts.map((a) => `<li><span class="alt-name">${esc(a.name)}</span><span class="alt-cue">${esc(a.cue)}</span></li>`).join("")}</ul></div>`
          : "";
        return `<li class="ex-row ${b.quality === "mobility" ? "is-mobility" : ""}"><div class="ex-main">${nameHtml}<div class="ex-cue">${esc(b.cues)}</div>${altsHtml}</div>
        <div class="ex-scheme">${esc(b.scheme)}<div class="ex-load">${esc(b.load)}</div>${b.rest ? `<div class="ex-rest">rest ${esc(b.rest)}</div>` : ""}</div></li>`;
      }).join("") + `</ul>`;
    } else if (s.type === "breath") {
      body = breathBody(s);
    } else if (s.drills) {
      body = `<ul class="ex-list">` + s.drills.map((d) => `
        <li class="ex-row"><div><div class="ex-name">${esc(d.name)}</div>${d.detail ? `<div class="ex-cue">${esc(d.detail)}</div>` : ""}</div></li>`).join("") + `</ul>`;
    }
    const notes = s.notes ? `<div class="session-notes">${esc(s.notes)}</div>` : "";
    const safety = s.safety ? `<div class="safety-note">⚠️ ${esc(s.safety)}</div>` : "";
    const canLog = s.type !== "rest";
    const logBtn = canLog ? `<button class="primary-btn btn-log-this" data-logsession="${esc(s.id || "")}" data-date="${dateISO}">${logged ? "✓ Logged — log again" : "＋ Log this session"}</button>` : "";
    const doneChip = logged ? `<span class="chip done">✓ done</span>` : "";
    const reschedChip = s._reschedFrom ? `<span class="chip resched">${s._auto ? "⤿ auto" : "↪"} from ${esc(prettyShort(s._reschedFrom))}</span>` : "";
    const adjChip = s._adjusted ? `<span class="chip adjusted">adjusted</span>` : "";
    const replChip = s._replaced ? `<span class="chip adjusted">swapped in</span>` : "";
    return `<div class="session-card ${focusClass} ${s.type === "inwater" ? "is-inwater" : ""} ${s.type === "rest" ? "is-rest" : ""} ${s._adjusted || s._reschedFrom || s._replaced ? "is-adjusted" : ""}">
      <div class="session-head"><span class="session-title">${esc(s.title)} ${reschedChip}${adjChip}${replChip}${doneChip}</span><span class="session-sub">${esc(s.duration || "")}</span></div>
      ${body}${safety}${notes}${logBtn}</div>`;
  }
  function breathBody(s) {
    const t = s.table;
    let rows = t.rounds.map((r) => `<tr><td>${r.round}</td><td>${fmtTime(r.hold)}</td><td>${fmtTime(r.rest)}</td></tr>`).join("");
    const extras = (s.extras || []).map((e) => `<li class="ex-row"><div><div class="ex-name">${esc(e.name)}</div><div class="ex-cue">${esc(e.detail)}</div></div></li>`).join("");
    return `<div class="ex-cue" style="margin-top:8px">${esc(t.detail)}</div>
      <table class="breath-table"><thead><tr><th>Round</th><th>Hold</th><th>Rest</th></tr></thead><tbody>${rows}</tbody></table>
      ${extras ? `<ul class="ex-list" style="margin-top:8px">${extras}</ul>` : ""}`;
  }

  /* ==========================================================================
   *  LOG FORM  (tracker)
   * ======================================================================== */
  function wireLogHostDelegation() {
    // "Log this session" buttons live inside #plan-view
    $("#plan-view").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-logsession]");
      if (!btn) return;
      openLogForm(prefillFromSession(btn.dataset.date, btn.dataset.logsession));
    });
    // Tap an exercise name to reveal / hide its alternative movements
    $("#plan-view").addEventListener("click", (e) => {
      const toggle = e.target.closest(".ex-alt-toggle");
      if (!toggle) return;
      const panel = toggle.parentElement.querySelector(".ex-alts");
      if (!panel) return;
      const open = panel.hidden;
      panel.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
    });
    // no default form -> show a placeholder button
    renderLogFormHost(null);
  }

  function renderLogFormHost(prefill) {
    const host = $("#log-form-host");
    if (!prefill && !state.editingId) {
      host.innerHTML = `<button class="ghost-btn" id="new-log-btn">＋ Add a manual workout</button>`;
      $("#new-log-btn").addEventListener("click", () => openLogForm({ date: state.cursor, type: "strength", title: "", exercises: [emptyExercise()] }));
      return;
    }
    host.innerHTML = logFormHTML(prefill || {});
    wireLogForm(prefill || {});
  }
  function openLogForm(prefill) { state.editingId = prefill.id || null; renderLogFormHost(prefill); $("#log-form-host").scrollIntoView({ behavior: "smooth", block: "center" }); }

  function emptyExercise(name) { return { name: name || "", sets: [{ weight: "", reps: "", rpe: "" }] }; }

  function prefillFromSession(dateISO, sessionId) {
    const maxes = Settings.planMaxes();
    const ds = daySession(dateISO, maxes);
    let s = null;
    if (ds) { if (ds.primary && ds.primary.id === sessionId) s = ds.primary; else if (ds.extra && ds.extra.id === sessionId) s = ds.extra; }
    if (!s) { // resolved card: rescheduled-in, auto-moved, or a replacement session
      const week = weekForDate(dateISO);
      if (week) {
        const cell = resolveWeek(week, maxes).cells[WEEKDAYS[parseISO(dateISO).getDay()]];
        s = cell.cards.find((c) => (c.id || "") === sessionId) || null;
      }
    }
    if (!s) return { date: dateISO, type: "strength", title: "", exercises: [emptyExercise()] };
    const p = { date: dateISO, type: s.type, title: s.title, planRef: s.id, status: "done", exercises: [], metrics: {} };
    if (s.type === "strength") {
      p.exercises = s.blocks.filter((b) => b.quality && b.quality !== "mobility" && b.quality !== "conditioning").map((b) => {
        const sc = parseScheme(b.scheme); const w = parseLoadWeight(b.load);
        const nSets = Math.min(6, sc.sets || 3);
        const sets = []; for (let i = 0; i < nSets; i++) sets.push({ weight: w || "", reps: isFinite(sc.reps) ? sc.reps : "", rpe: "" });
        return { name: b.name, sets };
      });
      if (!p.exercises.length) p.exercises = [emptyExercise()];
    } else if (s.type === "breath") {
      p.exercises = []; p.metrics = { breathHoldSec: "" };
    } else {
      p.exercises = []; p.metrics = { durationMin: "" };
    }
    return p;
  }
  function parseScheme(sc) { const m = String(sc).match(/(\d+)\s*×\s*(\d+)?/); return { sets: m ? Number(m[1]) : 3, reps: m && m[2] ? Number(m[2]) : NaN }; }
  function parseLoadWeight(load) { const m = String(load).match(/~?(\d+)\s*lb/); return m ? Number(m[1]) : ""; }

  function logFormHTML(p) {
    const editing = !!state.editingId;
    return `<form class="log-form" id="log-form">
      <div class="form-row">
        <label>Date<input type="date" name="date" value="${esc(p.date || state.cursor)}" required /></label>
        <label>Type<select name="type">
          ${["strength", "conditioning", "breath", "inwater", "recovery", "other"].map((t) => `<option value="${t}" ${p.type === t ? "selected" : ""}>${cap(t)}</option>`).join("")}
        </select></label>
        <label>Status<select name="status">
          ${["done", "partial", "skipped"].map((t) => `<option value="${t}" ${(p.status || "done") === t ? "selected" : ""}>${cap(t)}</option>`).join("")}
        </select></label>
      </div>
      <div class="form-row"><label>Title<input type="text" name="title" value="${esc(p.title || "")}" placeholder="e.g. Lower strength" /></label></div>
      <input type="hidden" name="planRef" value="${esc(p.planRef || "")}" />

      <div id="exercise-log" class="exercise-log">${(p.exercises || []).map((ex, i) => exerciseHTML(ex, i)).join("")}</div>
      <button type="button" class="ghost-btn" id="add-exercise">＋ Add exercise</button>

      <div class="form-row metrics-row" style="margin-top:12px">
        <label>Breath-hold (mm:ss)<input type="text" name="breathHoldSec" value="${p.metrics && p.metrics.breathHoldSec ? esc(fmtTime(p.metrics.breathHoldSec)) : ""}" placeholder="2:45" /></label>
        <label>Distance (yds)<input type="number" name="distanceYds" value="${metric(p, "distanceYds")}" min="0" /></label>
        <label>Intervals<input type="number" name="intervals" value="${metric(p, "intervals")}" min="0" /></label>
        <label>Duration (min)<input type="number" name="durationMin" value="${metric(p, "durationMin")}" min="0" /></label>
      </div>
      <div class="form-row"><label>Notes<textarea name="notes" placeholder="How it felt, RPE, anything to remember">${esc(p.notes || "")}</textarea></label></div>
      <div class="form-actions">
        <button type="submit" class="primary-btn">${editing ? "💾 Update" : "💾 Save workout"}</button>
        <button type="button" class="secondary-btn" id="cancel-log">Cancel</button>
      </div>
    </form>`;
  }
  function metric(p, k) { return p.metrics && p.metrics[k] != null ? esc(p.metrics[k]) : ""; }
  function exerciseHTML(ex, idx) {
    return `<div class="exlog-item" data-ex="${idx}">
      <div class="exlog-head"><input type="text" class="ex-name-input" value="${esc(ex.name || "")}" placeholder="Exercise name" /><button type="button" class="mini-btn remove" data-remove-ex="${idx}">✕</button></div>
      <div class="set-rows">
        <div class="set-row"><span class="set-n"></span><span class="muted small" title="External / added load only — not bodyweight. Leave blank for pure bodyweight moves (e.g. box jumps).">weight</span><span class="muted small">reps</span><span class="muted small" title="Rate of Perceived Exertion, 1–10. 10 = max effort (no reps left); 8 = ~2 reps in reserve.">RPE</span><span></span></div>
        ${(ex.sets || [{}]).map((st, si) => setRowHTML(st, si)).join("")}
      </div>
      <button type="button" class="mini-btn" data-add-set="${idx}" style="margin-top:6px">＋ set</button>
    </div>`;
  }
  function setRowHTML(st, si) {
    return `<div class="set-row" data-set="${si}">
      <span class="set-n">${si + 1}</span>
      <input type="number" class="s-weight" value="${st.weight != null ? esc(st.weight) : ""}" step="5" min="0" placeholder="added wt" title="Added / external load only — not bodyweight. Leave blank for pure bodyweight moves." />
      <input type="number" class="s-reps" value="${st.reps != null ? esc(st.reps) : ""}" min="0" placeholder="reps" />
      <input type="number" class="s-rpe" value="${st.rpe != null ? esc(st.rpe) : ""}" min="1" max="10" step="0.5" placeholder="1–10" title="Rate of Perceived Exertion, 1–10. 10 = max effort (0 reps left); 8 = ~2 reps in reserve." />
      <button type="button" class="mini-btn remove" data-remove-set="${si}">✕</button>
    </div>`;
  }

  function wireLogForm(p) {
    const form = $("#log-form");
    $("#add-exercise").addEventListener("click", () => {
      const host = $("#exercise-log"); const idx = host.children.length;
      host.insertAdjacentHTML("beforeend", exerciseHTML(emptyExercise(), idx));
    });
    form.addEventListener("click", (e) => {
      const addSet = e.target.closest("[data-add-set]");
      if (addSet) { const item = addSet.closest(".exlog-item"); const rows = $(".set-rows", item); const n = rows.querySelectorAll(".set-row[data-set]").length; rows.insertAdjacentHTML("beforeend", setRowHTML({}, n)); reindexSets(item); return; }
      const rmSet = e.target.closest("[data-remove-set]");
      if (rmSet) { const item = rmSet.closest(".exlog-item"); rmSet.closest(".set-row").remove(); reindexSets(item); return; }
      const rmEx = e.target.closest("[data-remove-ex]");
      if (rmEx) { rmEx.closest(".exlog-item").remove(); return; }
    });
    $("#cancel-log").addEventListener("click", () => { state.editingId = null; renderLogFormHost(null); });
    form.addEventListener("submit", (e) => { e.preventDefault(); saveLogForm(form); });
  }
  function reindexSets(item) { $$(".set-row[data-set]", item).forEach((r, i) => { r.dataset.set = i; r.querySelector(".set-n").textContent = i + 1; }); }

  function saveLogForm(form) {
    const fd = new FormData(form);
    const exercises = $$("#exercise-log .exlog-item").map((item) => {
      const name = $(".ex-name-input", item).value.trim();
      const sets = $$(".set-row[data-set]", item).map((r) => ({
        weight: r.querySelector(".s-weight").value, reps: r.querySelector(".s-reps").value, rpe: r.querySelector(".s-rpe").value,
      })).filter((s) => s.weight !== "" || s.reps !== "");
      return name ? { name, sets } : null;
    }).filter(Boolean);
    const workout = {
      date: fd.get("date"), type: fd.get("type"), title: fd.get("title") || cap(fd.get("type")),
      status: fd.get("status"), planRef: fd.get("planRef") || null, exercises,
      metrics: { breathHoldSec: parseClock(fd.get("breathHoldSec")), distanceYds: fd.get("distanceYds"), intervals: fd.get("intervals"), durationMin: fd.get("durationMin") },
      notes: fd.get("notes"),
    };
    if (state.editingId) { WorkoutLog.update(state.editingId, workout); toast("Workout updated ✓"); }
    else { WorkoutLog.add(workout); toast("Workout logged 💧"); }
    state.editingId = null;
    renderLogFormHost(null);
    renderRecentLog();
    renderWorkoutTab();
  }

  /* ----- recent log ----- */
  function renderRecentLog() {
    const host = $("#recent-log");
    const list = WorkoutLog.sorted().slice(0, 30);
    if (!list.length) { host.innerHTML = `<div class="empty-state">No workouts logged yet. Open a day and tap “Log this session,” or add a manual entry above.</div>`; return; }
    host.innerHTML = list.map((w) => {
      const focus = logFocusClass(w.type);
      const body = logSummary(w);
      return `<div class="log-item ${focus} ${w.type === "inwater" ? "is-inwater" : ""}">
        <div class="li-top"><span class="li-title">${esc(w.title)} <span class="chip">${esc(w.type)}</span> ${w.status !== "done" ? `<span class="chip">${esc(w.status)}</span>` : ""}</span><span class="li-date">${prettyShort(w.date)}</span></div>
        ${body ? `<div class="li-body">${body}</div>` : ""}
        <div class="li-actions"><button class="mini-btn" data-edit="${w.id}">Edit</button><button class="mini-btn remove" data-del="${w.id}">Delete</button></div>
      </div>`;
    }).join("");
    $$("[data-edit]", host).forEach((b) => b.addEventListener("click", () => { const w = WorkoutLog.get(b.dataset.edit); if (w) openLogForm(w); }));
    $$("[data-del]", host).forEach((b) => b.addEventListener("click", () => {
      if (confirm("Delete this workout?")) { WorkoutLog.remove(b.dataset.del); renderRecentLog(); renderWorkoutTab(); toast("Deleted"); }
    }));
  }
  function logSummary(w) {
    const bits = [];
    (w.exercises || []).forEach((ex) => {
      if (!ex.sets || !ex.sets.length) { bits.push(esc(ex.name)); return; }
      const best = ex.sets.reduce((a, s) => (s.weight && s.reps && e1RM(s.weight, s.reps) > a.e ? { e: e1RM(s.weight, s.reps), s } : a), { e: 0, s: null });
      const top = best.s ? `${best.s.weight}×${best.s.reps}` : `${ex.sets.length} sets`;
      bits.push(`${esc(ex.name)} <span class="muted">${top}</span>`);
    });
    if (w.metrics) {
      if (w.metrics.breathHoldSec) bits.push(`🫁 ${fmtTime(w.metrics.breathHoldSec)}`);
      if (w.metrics.distanceYds) bits.push(`🏊 ${w.metrics.distanceYds} yd`);
      if (w.metrics.durationMin) bits.push(`⏱ ${w.metrics.durationMin} min`);
    }
    return bits.join(" · ");
  }

  /* ==========================================================================
   *  STATS TAB
   * ======================================================================== */
  function wireStatsOnce() {
    if (wireStatsOnce._done) return; wireStatsOnce._done = true;
    $("#stats-range").addEventListener("change", renderStats);
  }
  function renderStats() {
    wireStatsOnce();
    const days = Number($("#stats-range").value);
    const cutoff = days >= 9999 ? "0000-00-00" : addDays(todayISO(), -days);
    const all = WorkoutLog.all().filter((w) => w.date >= cutoff);
    renderStatCards(all);
    renderStrengthChart(all);
    renderBreathChart(all);
    renderVolumeChart(all);
    renderConsistencyChart(all);
  }

  function renderStatCards(all) {
    const sessions = all.length;
    const weeks = new Set(all.map((w) => mondayOf(w.date)));
    const perWk = weeks.size ? (sessions / weeks.size).toFixed(1) : "0";
    let bestBreath = 0; all.forEach((w) => { if (w.metrics && w.metrics.breathHoldSec > bestBreath) bestBreath = w.metrics.breathHoldSec; });
    let bestSquat = 0; all.forEach((w) => (w.exercises || []).forEach((ex) => { if (/squat/i.test(ex.name)) (ex.sets || []).forEach((s) => { if (s.weight && s.reps) bestSquat = Math.max(bestSquat, e1RM(s.weight, s.reps)); }); }));
    const cards = [
      { v: sessions, l: "Sessions logged" },
      { v: perWk, l: "Avg / week" },
      { v: bestBreath ? fmtTime(bestBreath) : "—", l: "Best breath-hold" },
      { v: bestSquat ? bestSquat + " lb" : "—", l: "Top squat e1RM" },
    ];
    $("#stats-summary").innerHTML = cards.map((c) => `<div class="stat-card"><div class="sc-val">${esc(c.v)}</div><div class="sc-label">${esc(c.l)}</div></div>`).join("");
  }

  function themeColors() {
    const cs = getComputedStyle(document.documentElement);
    return { text: cs.getPropertyValue("--text-muted").trim(), grid: cs.getPropertyValue("--border").trim(), accent: cs.getPropertyValue("--accent").trim() };
  }
  function baseOpts(extra) {
    const tc = themeColors();
    return Object.assign({
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { labels: { color: tc.text, boxWidth: 12, font: { size: 11 } } } },
      scales: { x: { ticks: { color: tc.text, maxRotation: 0, autoSkip: true, font: { size: 10 } }, grid: { color: tc.grid } },
                y: { ticks: { color: tc.text, font: { size: 10 } }, grid: { color: tc.grid } } },
    }, extra || {});
  }
  function destroyChart(k) { if (charts[k]) { charts[k].destroy(); delete charts[k]; } }

  const LIFT_COLORS = { "Bench Press": "#38bdf8", "Overhead Press": "#2dd4bf", "Front Squat": "#e0592a", Deadlift: "#e0a72a", "Weighted Pull-Up": "#7c5cff" };

  function renderStrengthChart(all) {
    destroyChart("strength");
    // per lift: best e1RM per date
    const series = {};
    all.slice().sort((a, b) => a.date < b.date ? -1 : 1).forEach((w) => {
      (w.exercises || []).forEach((ex) => {
        const lift = TRACKED_LIFTS.find((L) => L.match.some((n) => n.toLowerCase() === ex.name.toLowerCase()));
        if (!lift) return;
        let best = 0; (ex.sets || []).forEach((s) => { if (s.weight && s.reps) best = Math.max(best, e1RM(s.weight, s.reps)); });
        if (!best) return;
        series[lift.label] = series[lift.label] || {};
        series[lift.label][w.date] = Math.max(series[lift.label][w.date] || 0, best);
      });
    });
    const labels = Array.from(new Set(Object.values(series).flatMap((o) => Object.keys(o)))).sort();
    $("#strength-empty").hidden = labels.length > 0;
    if (!labels.length) return;
    const datasets = Object.keys(series).map((lift) => ({
      label: lift, data: labels.map((d) => series[lift][d] != null ? series[lift][d] : null),
      borderColor: LIFT_COLORS[lift] || "#38bdf8", backgroundColor: "transparent", spanGaps: true, tension: .25, pointRadius: 3,
    }));
    charts.strength = new Chart($("#chart-strength"), { type: "line", data: { labels: labels.map(prettyShort), datasets }, options: baseOpts() });
  }

  function renderBreathChart(all) {
    destroyChart("breath");
    const pts = all.filter((w) => w.metrics && w.metrics.breathHoldSec).sort((a, b) => a.date < b.date ? -1 : 1);
    $("#breath-empty").hidden = pts.length > 0;
    if (!pts.length) return;
    charts.breath = new Chart($("#chart-breath"), {
      type: "line",
      data: { labels: pts.map((w) => prettyShort(w.date)), datasets: [{ label: "Best hold", data: pts.map((w) => w.metrics.breathHoldSec), borderColor: "#22b07d", backgroundColor: "rgba(34,176,125,.15)", fill: true, tension: .25, pointRadius: 3 }] },
      options: baseOpts({ scales: { x: baseOpts().scales.x, y: Object.assign(baseOpts().scales.y, { ticks: Object.assign(baseOpts().scales.y.ticks, { callback: (v) => fmtTime(v) }) }) } }),
    });
  }

  function weeklyAgg(all, fn) {
    const byWeek = {};
    all.forEach((w) => { const k = mondayOf(w.date); byWeek[k] = byWeek[k] || []; byWeek[k].push(w); });
    const keys = Object.keys(byWeek).sort();
    return { keys, values: keys.map((k) => fn(byWeek[k])) };
  }
  function renderVolumeChart(all) {
    destroyChart("volume");
    const agg = weeklyAgg(all, (ws) => ws.reduce((sum, w) => sum + (w.exercises || []).reduce((a, ex) => a + (ex.sets ? ex.sets.length : 0), 0), 0));
    charts.volume = new Chart($("#chart-volume"), {
      type: "bar",
      data: { labels: agg.keys.map(prettyShort), datasets: [{ label: "Sets", data: agg.values, backgroundColor: "#5b8def" }] },
      options: baseOpts(),
    });
  }
  function renderConsistencyChart(all) {
    destroyChart("consistency");
    const agg = weeklyAgg(all, (ws) => ws.length);
    charts.consistency = new Chart($("#chart-consistency"), {
      type: "bar",
      data: { labels: agg.keys.map(prettyShort), datasets: [{ label: "Sessions", data: agg.values, backgroundColor: "#22b07d" }] },
      options: baseOpts(),
    });
  }

  /* ==========================================================================
   *  RESEARCH TAB
   * ======================================================================== */
  function renderResearch() {
    if (renderResearch._done) return; renderResearch._done = true;
    const host = $("#research-content");
    const cal = buildCalendar();
    // timeline: block date ranges
    const blockRanges = BLOCKS.map((b) => {
      const ws = cal.weeks.filter((w) => w.blockId === b.id);
      return { b, start: ws[0].startDate, end: ws[ws.length - 1].endDate };
    });
    const timeline = blockRanges.map((r) => {
      const ph = PHASES[r.b.phase];
      return `<div class="tl-block"><div class="tl-bar" style="background:${ph.color}"></div>
        <div class="tl-body"><div class="tl-name">${esc(ph.label)}</div><div class="tl-dates">${prettyShort(r.start)} – ${prettyShort(r.end)} · ${r.b.weeks} weeks</div><div class="tl-sum">${esc(r.b.summary)}</div></div></div>`;
    }).join("");

    const tourn = TOURNAMENTS.map((t) => `<li class="ex-row"><div><div class="ex-name">${t.tier === "target" ? "🎯 " : "🏁 "}${esc(t.name)}</div><div class="ex-cue">${esc(t.note)}</div></div><div class="ex-scheme">${prettyDate(t.date)}</div></li>`).join("");

    host.innerHTML = `
      <div class="research-block">
        <h2>Training protocol — the why</h2>
        ${PROTOCOL_TEXT.overview.map((p) => `<p>${esc(p)}</p>`).join("")}
      </div>

      <div class="research-block">
        <h2>Your committed weekly schedule</h2>
        <ul class="ex-list">
          <li class="ex-row"><div><div class="ex-name">Sunday — big in-water day</div><div class="ex-cue">UTL 1.5 hr + Deep End Fitness 2 hr (supervised breath-hold work)</div></div><div class="ex-scheme">~3.5 hr</div></li>
          <li class="ex-row"><div><div class="ex-name">Wednesday — in-water</div><div class="ex-cue">UTL or UWR, alternating weekly</div></div><div class="ex-scheme">1 hr</div></li>
          <li class="ex-row"><div><div class="ex-name">Tuesday — gym: full-body strength + recovery breath</div><div class="ex-cue">Balanced push/pull compounds; a dry CO₂ tolerance table sits here</div></div></li>
          <li class="ex-row"><div><div class="ex-name">Thursday — gym: power + conditioning</div><div class="ex-cue">Jumps / Olympic-from-hang / med-ball, then repeated-sprint or interval conditioning</div></div></li>
          <li class="ex-row"><div><div class="ex-name">Friday — gym: full-body strength + calmness breath</div><div class="ex-cue">Balanced strength; box/diaphragmatic breathing (O₂ work later) — becomes rest on peak / deload / taper / competition weeks</div></div></li>
          <li class="ex-row"><div><div class="ex-name">Mon + Sat — rest</div><div class="ex-cue">Monday protects the heavy Sunday load; Saturday is rest or a light technique swim (a 3rd rest day is added on deload/taper/peak weeks)</div></div></li>
        </ul>
      </div>

      <div class="research-block">
        <h2>Key training principles</h2>
        <div class="goal-map">
          ${PRINCIPLES.map((p) => `<div class="goal-item"><b>${esc(p.title)}</b> — ${esc(p.text)}</div>`).join("")}
        </div>
      </div>

      <div class="research-block">
        <h2>How each goal is built</h2>
        <div class="goal-map">
          ${PROTOCOL_TEXT.goalMapping.map((g) => `<div class="goal-item"><b>${esc(g.goal)}</b> — ${esc(g.how)}</div>`).join("")}
        </div>
      </div>

      <div class="research-block">
        <h2>10-month macrocycle</h2>
        <div class="timeline">${timeline}</div>
        <h3 style="margin-top:16px">Tournaments</h3>
        <ul class="ex-list">${tourn}</ul>
      </div>

      <div class="research-block">
        <h2>Testing &amp; progression</h2>
        <h3>When to test</h3>
        <ul class="ex-list">${TESTING.map((t) => `<li class="ex-row"><div><div class="ex-name">${esc(t.when)} — ${esc(t.type)}</div><div class="ex-cue">${esc(t.what)}</div></div></li>`).join("")}</ul>
        <h3 style="margin-top:14px">How to add load</h3>
        <ul class="ex-list">${PROGRESSION.map((p) => `<li class="ex-row"><div><div class="ex-name">${esc(p.cat)}</div><div class="ex-cue">${esc(p.rule)}</div></div></li>`).join("")}</ul>
        <div class="session-notes" style="margin-top:12px"><b>Deloads.</b> ${esc(DELOAD.text)} <em>${esc(DELOAD.signs)}</em></div>
      </div>

      <div class="research-block">
        <h2>Injury / pain adjustments</h2>
        <ul class="ex-list">${INJURY.map((i) => `<li class="ex-row"><div><div class="ex-name">${esc(i.issue)}</div><div class="ex-cue">${esc(i.fix)}</div></div></li>`).join("")}</ul>
      </div>

      <div class="research-block">
        <h2>Fuel &amp; recovery</h2>
        <h3>Around training</h3>
        <ul class="ex-list">${NUTRITION.prepost.map((n) => `<li class="ex-row"><div><div class="ex-name">${esc(n.when)}</div><div class="ex-cue">${esc(n.note)}</div></div></li>`).join("")}</ul>
        <h3 style="margin-top:14px">Recovery levers</h3>
        <ul class="ex-list">${NUTRITION.recovery.map((n) => `<li class="ex-row"><div><div class="ex-name">${esc(n.factor)}</div><div class="ex-cue">${esc(n.note)}</div></div></li>`).join("")}</ul>
      </div>

      <div class="research-block">
        <h2>⚠️ Breath-hold safety (read this)</h2>
        <ul class="safety-list">${PROTOCOL_TEXT.safety.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
      </div>

      <div class="research-block">
        <h2>References</h2>
        ${REFERENCES.map((grp) => `<div class="ref-group"><h4>${esc(grp.group)}</h4><ul>${grp.items.map((it) => `<li><a href="${esc(it.url)}" target="_blank" rel="noopener">${esc(it.label)} ↗</a></li>`).join("")}</ul></div>`).join("")}
        <p class="muted small" style="margin-top:12px">This template is research-informed, not individualized medical or coaching advice.</p>
      </div>`;
  }

  /* ==========================================================================
   *  SETTINGS MODAL + IMPORT/EXPORT
   * ======================================================================== */
  function wireSettings() {
    $("#settings-close").addEventListener("click", closeSettings);
    $("#settings-modal").addEventListener("click", (e) => { if (e.target.id === "settings-modal") closeSettings(); });
    $("#settings-save").addEventListener("click", saveSettings);
    $("#export-btn").addEventListener("click", doExport);
    $("#import-file").addEventListener("change", doImport);
    $("#clear-btn").addEventListener("click", () => {
      if (confirm("Delete ALL your logged workouts? This can't be undone (export first to back up).")) { WorkoutLog.clear(); renderRecentLog(); renderWorkoutTab(); toast("Workouts cleared"); }
    });
    $("#unavail-date-add").addEventListener("click", () => {
      const v = $("#unavail-date-input").value;
      if (!v) { toast("Pick a date first"); return; }
      Availability.addDate(v); $("#unavail-date-input").value = ""; renderUnavailUI(); afterUnavailChange();
    });
    $("#unavail-weekdays").addEventListener("click", (e) => {
      const b = e.target.closest("[data-wd]"); if (!b) return;
      Availability.toggleWeekday(+b.dataset.wd); renderUnavailUI(); afterUnavailChange();
    });
    $("#unavail-date-list").addEventListener("click", (e) => {
      const b = e.target.closest("[data-rmdate]"); if (!b) return;
      Availability.removeDate(b.dataset.rmdate); renderUnavailUI(); afterUnavailChange();
    });
  }
  const WD_LABELS = [["1", "Mon"], ["2", "Tue"], ["3", "Wed"], ["4", "Thu"], ["5", "Fri"], ["6", "Sat"], ["0", "Sun"]];
  function renderUnavailUI() {
    const g = Availability.get();
    $("#unavail-weekdays").innerHTML = WD_LABELS.map(([n, lbl]) =>
      `<button type="button" class="wd-pill ${g.weekdays.includes(+n) ? "on" : ""}" data-wd="${n}">${lbl}</button>`).join("");
    $("#unavail-date-list").innerHTML = g.dates.length
      ? g.dates.map((d) => `<li><span>${esc(prettyDate(d))}</span><button class="link-btn" data-rmdate="${d}" title="Remove">✕</button></li>`).join("")
      : `<li class="muted small">No one-off unavailable dates.</li>`;
  }
  function afterUnavailChange() { invalidateAutoMoves(); renderWorkoutTab(); if (!$("#tab-plan").hidden) renderPlanOverview(); }
  function openSettings() {
    const s = Settings.get();
    $("#set-squat").value = s.maxes.squat; $("#set-deadlift").value = s.maxes.deadlift; $("#set-bench").value = s.maxes.bench;
    $("#set-ohp").value = s.maxes.ohp; $("#set-row").value = s.maxes.row; $("#set-bw").value = s.bodyweight;
    $("#set-pulladd").value = s.pullupAddedMax; $("#set-breath").value = fmtTime(s.breathHoldPB);
    $("#settings-status").textContent = "";
    renderUnavailUI();
    $("#settings-modal").hidden = false;
  }
  function closeSettings() { $("#settings-modal").hidden = true; }
  function saveSettings() {
    Settings.save({
      maxes: { squat: +$("#set-squat").value || 0, deadlift: +$("#set-deadlift").value || 0, bench: +$("#set-bench").value || 0, ohp: +$("#set-ohp").value || 0, row: +$("#set-row").value || 0 },
      bodyweight: +$("#set-bw").value || 0,
      pullupAddedMax: +$("#set-pulladd").value || 0,
      breathHoldPB: parseClock($("#set-breath").value) || ATHLETE_DEFAULTS.breathHoldPB,
    });
    $("#settings-status").textContent = "Saved ✓";
    renderWorkoutTab();
    toast("Settings saved — plan loads updated");
  }
  function doExport() {
    const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `uwr-tracker-export-${todayISO()}.json`; a.click(); URL.revokeObjectURL(a.href);
    toast("Exported ⬇️");
  }
  function doImport(e) {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try { importData(JSON.parse(reader.result)); invalidateAutoMoves(); applyTheme(Settings.get().theme); renderWorkoutTab(); renderRecentLog(); renderCountdown(); toast("Imported ✓"); closeSettings(); }
      catch (err) { alert("Import failed: " + err.message); }
    };
    reader.readAsText(file); e.target.value = "";
  }

  /* ---- misc helpers ---- */
  function cap(s) { return String(s || "").charAt(0).toUpperCase() + String(s || "").slice(1); }
  function focusClassFor(s) { return s ? "focus-" + (Array.isArray(s.focus) ? s.focus[0] : s.focus || "recovery") : ""; }
  function logFocusClass(type) { const map = { strength: "focus-strength", conditioning: "focus-endurance", breath: "focus-breath", inwater: "focus-endurance", recovery: "focus-recovery", other: "" }; return map[type] || ""; }
  function focusColor(f) { return ({ strength: "var(--c-strength)", endurance: "var(--c-endurance)", breath: "var(--c-breath)", power: "var(--c-power)" }[f]) || "var(--c-recovery)"; }
  function fullWeekday(dow) { return { sunday: "Sunday", monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday", friday: "Friday", saturday: "Saturday" }[dow]; }
  function tournamentFlag(t) { return `<div class="tournament-flag">🏆 ${esc(t.name)} — ${esc(t.note)}</div>`; }
  function emptyOutOfRange() { const cal = buildCalendar(); return `<div class="empty-state">This date is outside the training macrocycle (${prettyShort(cal.start)} – ${prettyShort(cal.endDate)}). Use “Today” to jump back.</div>`; }
  function shade(hex, pct) {
    const n = parseInt(hex.replace("#", ""), 16); let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.max(0, Math.min(255, r + pct)); g = Math.max(0, Math.min(255, g + pct)); b = Math.max(0, Math.min(255, b + pct));
    return `rgb(${r},${g},${b})`;
  }
  const MONTHS_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
})();
