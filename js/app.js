/* =============================================================================
 * app.js — UI logic for the UWR Training Tracker
 * ========================================================================== */
(function () {
  "use strict";

  const state = { view: "day", cursor: null, editingId: null, pickedType: null, breathTab: "co2" };
  const charts = {};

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
  function workoutsByDate() {
    const map = {};
    WorkoutLog.all().forEach((w) => { (map[w.date] = map[w.date] || []).push(w); });
    Object.values(map).forEach((list) => list.sort((a, b) => a.createdAt - b.createdAt));
    return map;
  }
  function tournamentOn(dateISO) { return TOURNAMENTS.find((t) => t.date === dateISO) || null; }

  /* ==========================================================================
   *  INIT
   * ======================================================================== */
  document.addEventListener("DOMContentLoaded", init);

  function init() {
    applyTheme(Settings.get().theme);
    state.cursor = todayISO();
    wireHeader();
    wireTabs();
    wireWorkoutControls();
    wireGlobalDelegation();
    wireSettings();
    renderCountdown();
    renderLogFormHost(null);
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
    $$(".tab-btn").forEach((btn) => btn.addEventListener("click", () => showTab(btn.dataset.tab)));
  }
  function showTab(tab) {
    $$(".tab-btn").forEach((b) => { const on = b.dataset.tab === tab; b.classList.toggle("active", on); b.setAttribute("aria-selected", on); });
    $$(".tab-panel").forEach((p) => { p.hidden = p.id !== "tab-" + tab; });
    if (tab === "library") renderLibrary();
    if (tab === "stats") renderStats();
    if (tab === "research") renderResearch();
  }
  function goToDay(dateISO) {
    state.cursor = dateISO; state.view = "day";
    $$("#view-seg .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === "day"));
    showTab("workout");
    renderWorkoutTab();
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
    $("#nav-today").addEventListener("click", () => { state.cursor = todayISO(); renderWorkoutTab(); });
  }
  function shiftCursor(dir) {
    if (state.view === "day") state.cursor = addDays(state.cursor, dir);
    else if (state.view === "week") state.cursor = addDays(state.cursor, dir * 7);
    else { const dt = parseISO(state.cursor); dt.setDate(1); dt.setMonth(dt.getMonth() + dir); state.cursor = toISO(dt); }
    renderWorkoutTab();
  }
  function renderWorkoutTab() {
    if (state.view === "day") renderDayView();
    else if (state.view === "week") renderWeekView();
    else renderMonthView();
  }

  /* ----- DAY VIEW ----- */
  function renderDayView() {
    const host = $("#plan-view");
    const date = state.cursor;
    const dow = WEEKDAYS[parseISO(date).getDay()];
    const logged = workoutsByDate()[date] || [];
    const tourn = tournamentOn(date);
    let html = `<div class="session-day-label">${fullWeekday(dow)} · ${prettyDate(date)}${date === todayISO() ? " · Today" : ""}</div>`;
    if (tourn) html += tournamentFlag(tourn);

    if (!logged.length) {
      html += `<div class="session-card focus-recovery is-rest day-status">
        <div class="session-head"><span class="session-title">😴 Rest day</span><span class="session-sub">default</span></div>
        <div class="session-notes">Nothing logged, so this day counts as rest. Add one or more workouts below to log training.</div>
      </div>`;
    } else {
      html += `<div class="day-status"><h3 class="day-status-title">✅ Logged · ${logged.length} workout${logged.length > 1 ? "s" : ""}</h3>
        ${logged.map(logItemHTML).join("")}</div>`;
    }

    html += typePickerHTML(state.pickedType);
    if (state.pickedType) html += workoutCard(buildWorkout(state.pickedType, Settings.planMaxes()), { date, closable: true });
    html += breathCardHTML(date, logged);
    host.innerHTML = html;
  }

  function typePickerHTML(selected) {
    const groups = WORKOUT_CATEGORIES.filter((c) => !c.hidden).map((c) => {
      const types = typesInCategory(c.id);
      const btns = types.map((t) => `<button type="button" class="type-btn focus-${c.focus} ${selected === t.id ? "active" : ""}" data-picktype="${t.id}" aria-pressed="${selected === t.id}">${esc(types.length > 1 ? t.label : c.label)}</button>`).join("");
      return `<div class="type-group"><div class="type-group-label">${c.icon} ${esc(c.label)}</div><div class="type-btns">${btns}</div></div>`;
    }).join("");
    return `<div class="type-picker"><h3>＋ Add a workout</h3>
      <p class="muted small">Pick a type to see its workout and alternatives, then log it. Log as many as you did today.</p>
      <div class="type-groups">${groups}</div></div>`;
  }

  /* ----- workout card (template) ----- */
  function workoutCard(w, opts) {
    if (!w) return "";
    opts = opts || {};
    const warm = w.warmup ? `<details class="warmup"><summary>Warm-up · ~10 min</summary><ul class="ex-list">${WARMUP.map((x) =>
      `<li class="ex-row"><div><div class="ex-name">${esc(x.ex)}</div><div class="ex-cue">${esc(x.note)}</div></div><div class="ex-scheme">${esc(x.vol)}</div></li>`).join("")}</ul></details>` : "";
    const rows = w.blocks.map((b) => {
      const g = b.alts ? { label: "alternatives", alts: b.alts } : alternativesFor(b.name);
      const nameHtml = g
        ? `<button type="button" class="ex-name ex-alt-toggle" aria-expanded="false" title="Tap for swap options">${esc(b.name)}<span class="ex-alt-caret" aria-hidden="true">▾</span></button>`
        : `<div class="ex-name">${esc(b.name)}</div>`;
      const altsHtml = g
        ? `<div class="ex-alts" hidden><div class="ex-alts-head">Swap options — ${esc(g.label)}</div><ul>${g.alts.map((a) => `<li><span class="alt-name">${esc(a.name)}</span><span class="alt-cue">${esc(a.cue)}</span></li>`).join("")}</ul></div>`
        : "";
      const kindChip = b.kind === "power" ? `<span class="chip kind-power">⚡ power</span>` : "";
      return `<li class="ex-row ${b.kind === "power" ? "is-power" : ""}"><div class="ex-main">${nameHtml} ${kindChip}<div class="ex-cue">${esc(b.cues)}</div>${altsHtml}</div>
        <div class="ex-scheme">${esc(b.scheme)}${b.load ? `<div class="ex-load">${esc(b.load)}</div>` : ""}${b.rest ? `<div class="ex-rest">rest ${esc(b.rest)}</div>` : ""}</div></li>`;
    }).join("");
    const why = w.why ? `<div class="session-why">${esc(w.why)}</div>` : "";
    const safety = w.safety ? `<div class="safety-note">⚠️ ${esc(w.safety)}</div>` : "";
    const actions = opts.date
      ? `<div class="form-actions"><button class="primary-btn" data-logtype="${w.typeId}" data-date="${opts.date}">＋ Log this workout</button>${opts.closable ? `<button class="secondary-btn" data-picktype="">Close</button>` : ""}</div>`
      : "";
    return `<div class="session-card focus-${w.focus}" ${opts.anchor ? `id="lib-${w.typeId}"` : ""}>
      <div class="session-head"><span class="session-title">${esc(w.title)}</span><span class="session-sub">${esc(w.duration)}</span></div>
      ${why}${warm}<ul class="ex-list">${rows}</ul>${safety}${actions}</div>`;
  }

  /* ----- breath tables (every day) ----- */
  function breathTableHTML(t) {
    const rows = t.rounds.map((r) => `<tr><td>${r.round}</td><td>${fmtTime(r.hold)}</td><td>${fmtTime(r.rest)}</td></tr>`).join("");
    const total = t.rounds.reduce((a, r) => a + r.hold + r.rest, 0);
    return `<div class="ex-cue" style="margin-top:8px">${esc(t.detail)} About ${Math.round(total / 60)} min.</div>
      <table class="breath-table"><thead><tr><th>Round</th><th>Hold</th><th>Rest (breathe)</th></tr></thead><tbody>${rows}</tbody></table>`;
  }
  function breathCardHTML(date, logged) {
    const tables = breathTablesFor(Settings.get().breathHoldPB);
    const done = { co2: logged.some((w) => w.type === "breath_co2"), o2: logged.some((w) => w.type === "breath_o2") };
    const heavyApnea = logged.some((w) => w.type === "uwr" || w.type === "def");
    const tab = state.breathTab;
    const t = tables[tab];
    const tabBtn = (k, label) => `<button type="button" class="seg-btn ${tab === k ? "active" : ""}" data-breathtab="${k}">${label}${done[k] ? " ✓" : ""}</button>`;
    return `<div class="session-card focus-breath breath-day">
      <div class="session-head"><span class="session-title">🫁 Today's breath tables</span><span class="session-sub">dry · pick one</span></div>
      <div class="seg breath-seg" role="group" aria-label="Breath table">${tabBtn("co2", "CO₂ table")}${tabBtn("o2", "O₂ table")}</div>
      <div class="muted small" style="margin-top:6px">${tab === "co2" ? "Recovery breath — tolerate rising CO₂ so you recover faster on the surface." : "Calmness & capacity — longer holds with full recovery."}</div>
      ${breathTableHTML(t)}
      ${heavyApnea ? `<div class="session-notes">You logged UWR/DEF today — that's already a heavy apnea day. Skip the table or keep it to an easy CO₂ table.</div>` : ""}
      <ul class="breath-guidance">${BREATH_GUIDANCE.slice(0, 2).map((g) => `<li>${esc(g)}</li>`).join("")}</ul>
      <div class="safety-note">⚠️ ${esc(t.safety)}</div>
      <div class="form-actions"><button class="primary-btn" data-logtype="breath_${tab}" data-date="${date}">${done[tab] ? "✓ Logged — log again" : `＋ Log ${tab === "co2" ? "CO₂" : "O₂"} table`}</button></div>
    </div>`;
  }

  /* ----- WEEK VIEW ----- */
  function renderWeekView() {
    const host = $("#plan-view");
    const start = mondayOf(state.cursor);
    const byDate = workoutsByDate();
    let cards = "", trained = 0;
    for (let i = 0; i < 7; i++) {
      const date = addDays(start, i);
      const dow = WEEKDAYS[parseISO(date).getDay()];
      const list = byDate[date] || [];
      if (list.length) trained++;
      const tourn = tournamentOn(date);
      const main = list.length ? typeInfo(list[0].type).focus : "recovery";
      const chips = list.length
        ? list.map((w) => { const ti = typeInfo(w.type); return `<span class="type-chip focus-${ti.focus}">${ti.icon} ${esc(ti.short)}</span>`; }).join("")
        : `<span class="muted small">Rest</span>`;
      cards += `<div class="week-day-card clickable focus-${main} ${date === todayISO() ? "is-today" : ""} ${list.length ? "" : "is-rest"}" data-goday="${date}">
        <div class="wd-top"><span class="wd-day">${WEEKDAY_LABEL[dow]}</span><span class="wd-date">${prettyShort(date)}</span></div>
        <div class="wd-title">${tourn ? "🏆 " + esc(tourn.name) : ""}</div>
        <div class="wd-chips">${chips}</div>
      </div>`;
    }
    host.innerHTML = `<div class="month-head"><h2>Week of ${prettyShort(start)}</h2><span class="muted small">${trained} training day${trained === 1 ? "" : "s"} · ${7 - trained} rest</span></div>
      <div class="week-grid">${cards}</div>`;
  }

  /* ----- MONTH VIEW ----- */
  function renderMonthView() {
    const host = $("#plan-view");
    const cur = parseISO(state.cursor);
    const y = cur.getFullYear(), m = cur.getMonth();
    const first = new Date(y, m, 1);
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7;
    const byDate = workoutsByDate();
    let cells = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<div class="cal-dh">${d}</div>`).join("");
    for (let i = 0; i < lead; i++) cells += `<div class="cal-cell is-blank"></div>`;
    let trained = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const date = toISO(new Date(y, m, d));
      const list = byDate[date] || [];
      if (list.length) trained++;
      const dots = list.slice(0, 4).map((w) => { const ti = typeInfo(w.type); return `<span class="cal-tag focus-${ti.focus}" title="${esc(ti.label)}">${ti.icon || "•"}</span>`; }).join("");
      const tourn = tournamentOn(date);
      cells += `<button type="button" class="cal-cell ${list.length ? "has-work" : "is-rest"} ${date === todayISO() ? "is-today" : ""}" data-goday="${date}" title="${esc(list.length ? list.map((w) => typeInfo(w.type).label).join(", ") : "Rest")}">
        <span class="cal-num">${d}${tourn ? " 🏆" : ""}</span><span class="cal-tags">${dots}${list.length > 4 ? `<span class="cal-more">+${list.length - 4}</span>` : ""}</span></button>`;
    }
    host.innerHTML = `<div class="month-head"><h2>${MONTHS_FULL[m]} ${y}</h2><span class="muted small">${trained} training day${trained === 1 ? "" : "s"}</span></div>
      <div class="cal-grid">${cells}</div>
      <p class="muted small" style="margin-top:8px">Empty days are rest days. Tap a day to open it.</p>`;
  }

  /* ==========================================================================
   *  WORKOUT LIBRARY TAB
   * ======================================================================== */
  function renderLibrary() {
    const host = $("#library-content");
    const maxes = Settings.planMaxes();
    const nav = WORKOUT_CATEGORIES.filter((c) => !c.hidden).map((c) => `<a class="lib-jump" href="#lib-cat-${c.id}">${c.icon} ${esc(c.label)}</a>`).join("") +
      `<a class="lib-jump" href="#lib-cat-breath">🫁 Breath tables</a>`;
    let html = `<div class="po-intro"><h2>Workout library</h2>
      <p class="muted small">A research-based workout for every type you can log, with swap options (tap an exercise name). Strength workouts open with ⚡ dynamic / rotational power sets for the same body part. Loads are suggested from the maxes in ⚙️ Settings.</p>
      <div class="lib-nav">${nav}</div></div>`;
    WORKOUT_CATEGORIES.filter((c) => !c.hidden).forEach((c) => {
      html += `<section class="lib-cat" id="lib-cat-${c.id}"><h2>${c.icon} ${esc(c.label)}</h2>
        ${typesInCategory(c.id).map((t) => workoutCard(buildWorkout(t.id, maxes), { date: state.cursor, anchor: true })).join("")}</section>`;
    });
    const tables = breathTablesFor(Settings.get().breathHoldPB);
    html += `<section class="lib-cat" id="lib-cat-breath"><h2>🫁 Breath tables (daily)</h2>
      <div class="session-card focus-breath"><div class="session-head"><span class="session-title">How to use them</span></div>
        <ul class="breath-guidance">${BREATH_GUIDANCE.map((g) => `<li>${esc(g)}</li>`).join("")}</ul></div>
      <div class="session-card focus-breath"><div class="session-head"><span class="session-title">${esc(tables.co2.label)}</span><span class="session-sub">recovery breath</span></div>${breathTableHTML(tables.co2)}<div class="safety-note">⚠️ ${esc(tables.co2.safety)}</div></div>
      <div class="session-card focus-breath"><div class="session-head"><span class="session-title">${esc(tables.o2.label)}</span><span class="session-sub">calmness &amp; capacity</span></div>${breathTableHTML(tables.o2)}<div class="safety-note">⚠️ ${esc(tables.o2.safety)}</div></div>
    </section>`;
    host.innerHTML = html;
  }

  /* ==========================================================================
   *  CLICK DELEGATION (day view, library, logs)
   * ======================================================================== */
  function wireGlobalDelegation() {
    document.addEventListener("click", (e) => {
      const toggle = e.target.closest(".ex-alt-toggle");
      if (toggle) {
        const panel = toggle.closest(".ex-main").querySelector(".ex-alts");
        if (panel) { const open = panel.hidden; panel.hidden = !open; toggle.setAttribute("aria-expanded", String(open)); }
        return;
      }
      const pick = e.target.closest("[data-picktype]");
      if (pick) {
        const id = pick.dataset.picktype;
        state.pickedType = id && id !== state.pickedType ? id : null;
        renderDayView();
        if (state.pickedType) { const card = $("#plan-view .type-picker + .session-card"); if (card) card.scrollIntoView({ behavior: "smooth", block: "start" }); }
        return;
      }
      const btab = e.target.closest("[data-breathtab]");
      if (btab) { state.breathTab = btab.dataset.breathtab; renderDayView(); return; }
      const logBtn = e.target.closest("[data-logtype]");
      if (logBtn) {
        if ($("#tab-workout").hidden) showTab("workout");
        openLogForm(prefillFromType(logBtn.dataset.logtype, logBtn.dataset.date));
        return;
      }
      const goday = e.target.closest("[data-goday]");
      if (goday) { goToDay(goday.dataset.goday); return; }
      const edit = e.target.closest("[data-edit]");
      if (edit) { const w = WorkoutLog.get(edit.dataset.edit); if (w) openLogForm(w); return; }
      const del = e.target.closest("[data-del]");
      if (del) {
        if (confirm("Delete this workout?")) { WorkoutLog.remove(del.dataset.del); afterLogChange(); toast("Deleted"); }
      }
    });
  }

  /* ==========================================================================
   *  LOG FORM  (tracker)
   * ======================================================================== */
  function renderLogFormHost(prefill) {
    const host = $("#log-form-host");
    if (!prefill && !state.editingId) {
      host.innerHTML = `<button class="ghost-btn" id="new-log-btn">＋ Add a manual workout</button>`;
      $("#new-log-btn").addEventListener("click", () => openLogForm({ date: state.cursor, type: "strength_chest_triceps", title: "", exercises: [emptyExercise()] }));
      return;
    }
    host.innerHTML = logFormHTML(prefill || {});
    wireLogForm(prefill || {});
  }
  function openLogForm(prefill) { state.editingId = prefill.id || null; renderLogFormHost(prefill); $("#log-form-host").scrollIntoView({ behavior: "smooth", block: "center" }); }

  function emptyExercise(name) { return { name: name || "", sets: [{ weight: "", reps: "", rpe: "" }] }; }

  function prefillFromType(typeId, dateISO) {
    const w = buildWorkout(typeId, Settings.planMaxes());
    if (!w) return { date: dateISO, type: typeId, title: "", exercises: [emptyExercise()] };
    const p = { date: dateISO, type: typeId, title: w.title, status: "done", exercises: [], metrics: {} };
    if (w.logAs === "lifts") {
      p.exercises = w.blocks.filter((b) => b.sets).map((b) => {
        const reps = parseInt(b.reps, 10); const wt = parseLoadWeight(b.load);
        const sets = []; for (let i = 0; i < Math.min(6, b.sets); i++) sets.push({ weight: wt || "", reps: isFinite(reps) ? reps : "", rpe: "" });
        return { name: b.name, sets };
      });
      if (!p.exercises.length) p.exercises = [emptyExercise()];
    } else if (w.logAs === "breath") {
      const tables = breathTablesFor(Settings.get().breathHoldPB);
      const t = typeId === "breath_o2" ? tables.o2 : tables.co2;
      p.metrics = { breathHoldSec: "", rounds: t.rounds.length };
      p.notes = `${t.label}: holds ${t.rounds.map((r) => fmtTime(r.hold)).join(" / ")}.`;
    } else {
      p.metrics = { durationMin: "" };
    }
    return p;
  }
  function parseLoadWeight(load) { const m = String(load).match(/~?(\d+)\s*lb/); return m ? Number(m[1]) : ""; }

  function typeOptionsHTML(selected) {
    let html = WORKOUT_CATEGORIES.map((c) => {
      const opts = typesInCategory(c.id).map((t) => `<option value="${t.id}" ${selected === t.id ? "selected" : ""}>${esc(typeInfo(t.id).label)}</option>`).join("");
      return `<optgroup label="${esc(c.label)}">${opts}</optgroup>`;
    }).join("");
    const known = WORKOUT_TYPES.some((t) => t.id === selected);
    html += `<optgroup label="Other"><option value="other" ${selected === "other" ? "selected" : ""}>Other</option>${!known && selected && selected !== "other" ? `<option value="${esc(selected)}" selected>${esc(typeInfo(selected).label)} (older entry)</option>` : ""}</optgroup>`;
    return html;
  }

  function logFormHTML(p) {
    const editing = !!state.editingId;
    return `<form class="log-form" id="log-form">
      <div class="form-row">
        <label>Date<input type="date" name="date" value="${esc(p.date || state.cursor)}" required /></label>
        <label>Type<select name="type">${typeOptionsHTML(p.type)}</select></label>
        <label>Status<select name="status">
          ${["done", "partial", "skipped"].map((t) => `<option value="${t}" ${(p.status || "done") === t ? "selected" : ""}>${cap(t)}</option>`).join("")}
        </select></label>
      </div>
      <div class="form-row"><label>Title<input type="text" name="title" value="${esc(p.title || "")}" placeholder="e.g. Strength — Legs" /></label></div>

      <div id="exercise-log" class="exercise-log">${(p.exercises || []).map((ex, i) => exerciseHTML(ex, i, p.type)).join("")}</div>
      <button type="button" class="ghost-btn" id="add-exercise">＋ Add exercise</button>

      <div class="form-row metrics-row" style="margin-top:12px">
        <label>Duration (min)<input type="number" name="durationMin" value="${metric(p, "durationMin")}" min="0" /></label>
        <label>Distance (yds)<input type="number" name="distanceYds" value="${metric(p, "distanceYds")}" min="0" /></label>
        <label>Rounds / intervals<input type="number" name="rounds" value="${metric(p, "rounds")}" min="0" /></label>
        <label>Best breath-hold (mm:ss)<input type="text" name="breathHoldSec" value="${p.metrics && p.metrics.breathHoldSec ? esc(fmtTime(p.metrics.breathHoldSec)) : ""}" placeholder="2:45" /></label>
      </div>
      <div class="form-row"><label>Notes<textarea name="notes" placeholder="How it felt, RPE, which alternatives you used">${esc(p.notes || "")}</textarea></label></div>
      <div class="form-actions">
        <button type="submit" class="primary-btn">${editing ? "💾 Update" : "💾 Save workout"}</button>
        <button type="button" class="secondary-btn" id="cancel-log">Cancel</button>
      </div>
    </form>`;
  }
  function metric(p, k) { return p.metrics && p.metrics[k] != null ? esc(p.metrics[k]) : ""; }
  /* Per-set variation picker: each set can be the planned exercise, one of its
   * alternatives, or "Other" (typed in). Stored as set.name only when it differs
   * from the exercise name. */
  const OTHER_EXERCISE = "__other__";
  function uniq(list) { return Array.from(new Set(list)); }
  function swapNames(typeId, exName) {
    if (!exName) return [];
    const t = workoutType(typeId);
    const it = t ? t.items.find((i) => i.name === exName) : null;
    const alts = it && it.alts ? it.alts : (alternativesFor(exName) || {}).alts || [];
    return uniq(alts.map((a) => a.name)).filter((n) => n !== exName);
  }
  function variationHTML(exName, typeId, setName) {
    const alts = swapNames(typeId, exName);
    const planned = !!(workoutType(typeId) || { items: [] }).items.find((i) => i.name === exName);
    const custom = !!setName && setName !== exName && !alts.includes(setName);
    const opts = [`<option value="">${esc(exName ? exName + (planned ? " (planned)" : "") : "Same as exercise")}</option>`]
      .concat(alts.map((n) => `<option value="${esc(n)}" ${n === setName ? "selected" : ""}>${esc(n)}</option>`))
      .concat(`<option value="${OTHER_EXERCISE}" ${custom ? "selected" : ""}>Other (type it in)…</option>`);
    return `<select class="s-var-select" aria-label="Exercise done for this set">${opts.join("")}</select>
      <input type="text" class="s-var-input" value="${custom ? esc(setName) : ""}" placeholder="Type the exercise you did" ${custom ? "" : "hidden"} />`;
  }
  function readSetName(row) {
    const sel = row.querySelector(".s-var-select");
    if (!sel || !sel.value) return "";
    return sel.value === OTHER_EXERCISE ? row.querySelector(".s-var-input").value.trim() : sel.value;
  }
  function exerciseHTML(ex, idx, typeId) {
    return `<div class="exlog-item" data-ex="${idx}">
      <div class="exlog-head"><input type="text" class="ex-name-input" value="${esc(ex.name || "")}" placeholder="Exercise name" /><button type="button" class="mini-btn remove" data-remove-ex="${idx}">✕</button></div>
      <div class="set-rows">
        <div class="set-row set-head"><span class="set-n"></span><span class="muted small s-var">exercise done</span><span class="muted small" title="External / added load only — not bodyweight. Leave blank for pure bodyweight moves (e.g. box jumps).">weight</span><span class="muted small">reps</span><span class="muted small" title="Rate of Perceived Exertion, 1–10. 10 = max effort (no reps left); 8 = ~2 reps in reserve.">RPE</span><span></span></div>
        ${(ex.sets && ex.sets.length ? ex.sets : [{}]).map((st, si) => setRowHTML(st, si, ex.name, typeId)).join("")}
      </div>
      <button type="button" class="mini-btn" data-add-set="${idx}" style="margin-top:6px">＋ set</button>
    </div>`;
  }
  function setRowHTML(st, si, exName, typeId) {
    return `<div class="set-row" data-set="${si}">
      <span class="set-n">${si + 1}</span>
      <div class="s-var">${variationHTML(exName, typeId, st.name)}</div>
      <input type="number" class="s-weight" value="${st.weight != null ? esc(st.weight) : ""}" step="5" min="0" placeholder="added wt" title="Added / external load only — not bodyweight. Leave blank for pure bodyweight moves." />
      <input type="number" class="s-reps" value="${st.reps != null ? esc(st.reps) : ""}" min="0" placeholder="reps" />
      <input type="number" class="s-rpe" value="${st.rpe != null ? esc(st.rpe) : ""}" min="1" max="10" step="0.5" placeholder="1–10" title="Rate of Perceived Exertion, 1–10. 10 = max effort (0 reps left); 8 = ~2 reps in reserve." />
      <button type="button" class="mini-btn remove" data-remove-set="${si}">✕</button>
    </div>`;
  }
  function refreshVariations(item, typeId) {
    const exName = $(".ex-name-input", item).value.trim();
    $$(".set-row[data-set]", item).forEach((row) => { row.querySelector(".s-var").innerHTML = variationHTML(exName, typeId, readSetName(row)); });
  }

  function wireLogForm() {
    const form = $("#log-form");
    const typeSel = form.elements.type, titleIn = form.elements.title;
    $("#add-exercise").addEventListener("click", () => {
      const host = $("#exercise-log"); const idx = host.children.length;
      host.insertAdjacentHTML("beforeend", exerciseHTML(emptyExercise(), idx, typeSel.value));
    });
    let prevType = typeSel.value;
    typeSel.addEventListener("change", () => {
      const prevTitle = (workoutType(prevType) || {}).title || "";
      if (!titleIn.value || titleIn.value === prevTitle) titleIn.value = (workoutType(typeSel.value) || {}).title || "";
      prevType = typeSel.value;
    });
    form.addEventListener("change", (e) => {
      const nameIn = e.target.closest(".exlog-head .ex-name-input");
      if (nameIn) { refreshVariations(nameIn.closest(".exlog-item"), typeSel.value); return; }
      const sel = e.target.closest(".s-var-select");
      if (!sel) return;
      const input = sel.parentElement.querySelector(".s-var-input");
      input.hidden = sel.value !== OTHER_EXERCISE;
      if (!input.hidden) input.focus();
    });
    form.addEventListener("click", (e) => {
      const addSet = e.target.closest("[data-add-set]");
      if (addSet) {
        const item = addSet.closest(".exlog-item"); const rows = $(".set-rows", item);
        const prev = Array.from(rows.querySelectorAll(".set-row[data-set]")).pop();
        const n = rows.querySelectorAll(".set-row[data-set]").length;
        rows.insertAdjacentHTML("beforeend", setRowHTML({ name: prev ? readSetName(prev) : "" }, n, $(".ex-name-input", item).value.trim(), typeSel.value));
        reindexSets(item); return;
      }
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
      const sets = $$(".set-row[data-set]", item).map((r) => {
        const set = { weight: r.querySelector(".s-weight").value, reps: r.querySelector(".s-reps").value, rpe: r.querySelector(".s-rpe").value };
        const variation = readSetName(r);
        if (variation && variation !== name) set.name = variation;
        return set;
      }).filter((s) => s.weight !== "" || s.reps !== "");
      return name ? { name, sets } : null;
    }).filter(Boolean);
    const type = fd.get("type");
    const workout = {
      date: fd.get("date"), type, title: fd.get("title") || typeInfo(type).label,
      status: fd.get("status"), exercises,
      metrics: { breathHoldSec: parseClock(fd.get("breathHoldSec")), distanceYds: fd.get("distanceYds"), rounds: fd.get("rounds"), durationMin: fd.get("durationMin") },
      notes: fd.get("notes"),
    };
    if (state.editingId) { WorkoutLog.update(state.editingId, workout); toast("Workout updated ✓"); }
    else { WorkoutLog.add(workout); toast("Workout logged 💧"); }
    state.editingId = null;
    if (workout.date === state.cursor && type === state.pickedType) state.pickedType = null;
    renderLogFormHost(null);
    afterLogChange();
  }
  function afterLogChange() {
    renderRecentLog();
    renderWorkoutTab();
    if (!$("#tab-stats").hidden) renderStats();
  }

  /* ----- logged workout items ----- */
  function logItemHTML(w) {
    const ti = typeInfo(w.type);
    const body = logSummary(w);
    return `<div class="log-item focus-${ti.focus}">
      <div class="li-top"><span class="li-title">${esc(w.title)} <span class="chip">${ti.icon} ${esc(ti.label)}</span> ${w.status !== "done" ? `<span class="chip">${esc(w.status)}</span>` : ""}</span><span class="li-date">${prettyShort(w.date)}</span></div>
      ${body ? `<div class="li-body">${body}</div>` : ""}
      <div class="li-actions"><button class="mini-btn" data-edit="${w.id}">Edit</button><button class="mini-btn remove" data-del="${w.id}">Delete</button></div>
    </div>`;
  }
  function renderRecentLog() {
    const host = $("#recent-log");
    const list = WorkoutLog.sorted().slice(0, 30);
    host.innerHTML = list.length ? list.map(logItemHTML).join("")
      : `<div class="empty-state">No workouts logged yet. Pick a workout type on a day and tap “Log this workout,” or add a manual entry above.</div>`;
  }
  function logSummary(w) {
    const bits = [];
    (w.exercises || []).forEach((ex) => {
      if (!ex.sets || !ex.sets.length) { bits.push(esc(ex.name)); return; }
      const groups = {};
      ex.sets.forEach((s) => { const n = s.name || ex.name; (groups[n] = groups[n] || []).push(s); });
      Object.keys(groups).forEach((n) => {
        const sets = groups[n];
        const best = sets.reduce((a, s) => (s.weight && s.reps && e1RM(s.weight, s.reps) > a.e ? { e: e1RM(s.weight, s.reps), s } : a), { e: 0, s: null });
        const top = best.s ? `${best.s.weight}×${best.s.reps}` : `${sets.length} set${sets.length === 1 ? "" : "s"}`;
        bits.push(`${esc(n)} <span class="muted">${top}</span>`);
      });
    });
    if (w.metrics) {
      if (w.metrics.breathHoldSec) bits.push(`🫁 ${fmtTime(w.metrics.breathHoldSec)}`);
      if (w.metrics.distanceYds) bits.push(`🏊 ${w.metrics.distanceYds} yd`);
      if (w.metrics.rounds) bits.push(`🔁 ${w.metrics.rounds} rounds`);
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
    const cutoff = days >= 9999 ? "0000-00-00" : addDays(todayISO(), -(days - 1));
    const all = WorkoutLog.all().filter((w) => w.date >= cutoff && w.date <= todayISO());
    renderStatCards(all, cutoff);
    renderStrengthChart(all);
    renderBreathChart(all);
    renderTypeChart(all);
    renderVolumeChart(all);
    renderConsistencyChart(all);
  }

  function renderStatCards(all, cutoff) {
    const trainingDays = new Set(all.filter((w) => w.status !== "skipped").map((w) => w.date));
    let restDays = "—";
    if (all.length) {
      const first = all.reduce((a, w) => (w.date < a ? w.date : a), todayISO());
      const from = cutoff > first ? cutoff : first;
      restDays = Math.max(0, diffDays(from, todayISO()) + 1 - trainingDays.size);
    }
    let bestBreath = 0; all.forEach((w) => { if (w.metrics && w.metrics.breathHoldSec > bestBreath) bestBreath = w.metrics.breathHoldSec; });
    let bestSquat = 0; all.forEach((w) => (w.exercises || []).forEach((ex) => (ex.sets || []).forEach((s) => {
      if ((s.weight && s.reps) && /squat/i.test(s.name || ex.name)) bestSquat = Math.max(bestSquat, e1RM(s.weight, s.reps));
    })));
    const cards = [
      { v: all.length, l: "Workouts logged" },
      { v: trainingDays.size, l: "Training days" },
      { v: restDays, l: "Rest days" },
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

  const LIFT_COLORS = { "Bench Press": "#38bdf8", "Overhead Press": "#2dd4bf", Squat: "#e0592a", Deadlift: "#e0a72a", "Weighted Pull-Up": "#7c5cff", "Barbell Row": "#c05ad6" };
  const FOCUS_HEX = { strength: "#e0592a", power: "#e0a72a", endurance: "#2aa7e0", conditioning: "#c05ad6", sport: "#5b8def", breath: "#22b07d", recovery: "#8a90a6" };

  function renderStrengthChart(all) {
    destroyChart("strength");
    const series = {};
    all.slice().sort((a, b) => a.date < b.date ? -1 : 1).forEach((w) => {
      (w.exercises || []).forEach((ex) => {
        (ex.sets || []).forEach((s) => {
          if (!s.weight || !s.reps) return;
          const done = s.name || ex.name;
          const lift = TRACKED_LIFTS.find((L) => L.match.some((n) => n.toLowerCase() === done.toLowerCase()))
            || TRACKED_LIFTS.find((L) => L.match.some((n) => n.toLowerCase() === (ex.name || "").toLowerCase()));
          if (!lift) return;
          const e = e1RM(s.weight, s.reps);
          series[lift.label] = series[lift.label] || {};
          series[lift.label][w.date] = Math.max(series[lift.label][w.date] || 0, e);
        });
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

  function renderTypeChart(all) {
    destroyChart("types");
    const counts = {};
    all.forEach((w) => { const ti = typeInfo(w.type); counts[ti.label] = counts[ti.label] || { n: 0, focus: ti.focus }; counts[ti.label].n++; });
    const labels = Object.keys(counts).sort((a, b) => counts[b].n - counts[a].n);
    $("#types-empty").hidden = labels.length > 0;
    if (!labels.length) return;
    charts.types = new Chart($("#chart-types"), {
      type: "bar",
      data: { labels, datasets: [{ label: "Workouts", data: labels.map((l) => counts[l].n), backgroundColor: labels.map((l) => FOCUS_HEX[counts[l].focus] || "#8a90a6") }] },
      options: baseOpts({ indexAxis: "y", plugins: { legend: { display: false } } }),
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
    const agg = weeklyAgg(all, (ws) => new Set(ws.map((w) => w.date)).size);
    charts.consistency = new Chart($("#chart-consistency"), {
      type: "bar",
      data: { labels: agg.keys.map(prettyShort), datasets: [{ label: "Training days", data: agg.values, backgroundColor: "#22b07d" }] },
      options: baseOpts(),
    });
  }

  /* ==========================================================================
   *  RESEARCH TAB
   * ======================================================================== */
  function renderResearch() {
    if (renderResearch._done) return; renderResearch._done = true;
    const host = $("#research-content");
    const tourn = TOURNAMENTS.map((t) => `<li class="ex-row"><div><div class="ex-name">${t.tier === "target" ? "🎯 " : "🏁 "}${esc(t.name)}</div><div class="ex-cue">${esc(t.note)}</div></div><div class="ex-scheme">${prettyDate(t.date)}</div></li>`).join("");
    const types = WORKOUT_TYPES.filter((t) => t.why).map((t) => `<li class="ex-row"><div><div class="ex-name">${esc(typeInfo(t.id).label)}</div><div class="ex-cue">${esc(t.why)}</div></div></li>`).join("");

    host.innerHTML = `
      <div class="research-block">
        <h2>Training protocol — the why</h2>
        ${PROTOCOL_TEXT.overview.map((p) => `<p>${esc(p)}</p>`).join("")}
      </div>

      <div class="research-block">
        <h2>Key training principles</h2>
        <div class="goal-map">
          ${PRINCIPLES.map((p) => `<div class="goal-item"><b>${esc(p.title)}</b> — ${esc(p.text)}</div>`).join("")}
        </div>
      </div>

      <div class="research-block">
        <h2>Why each workout is built the way it is</h2>
        <ul class="ex-list">${types}</ul>
      </div>

      <div class="research-block">
        <h2>How each goal is built</h2>
        <div class="goal-map">
          ${PROTOCOL_TEXT.goalMapping.map((g) => `<div class="goal-item"><b>${esc(g.goal)}</b> — ${esc(g.how)}</div>`).join("")}
        </div>
      </div>

      <div class="research-block">
        <h2>Tournaments</h2>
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
        ${REFERENCES.map((grp) => `<div class="ref-group"><h4>${esc(grp.group)}</h4><ul>${grp.items.map((it) => it.url ? `<li><a href="${esc(it.url)}" target="_blank" rel="noopener">${esc(it.label)} ↗</a></li>` : `<li>${esc(it.label)}</li>`).join("")}</ul></div>`).join("")}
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
      if (confirm("Delete ALL your logged workouts? This can't be undone (export first to back up).")) { WorkoutLog.clear(); afterLogChange(); toast("Workouts cleared"); }
    });
  }
  function openSettings() {
    const s = Settings.get();
    $("#set-squat").value = s.maxes.squat; $("#set-deadlift").value = s.maxes.deadlift; $("#set-bench").value = s.maxes.bench;
    $("#set-ohp").value = s.maxes.ohp; $("#set-row").value = s.maxes.row; $("#set-bw").value = s.bodyweight;
    $("#set-pulladd").value = s.pullupAddedMax; $("#set-breath").value = fmtTime(s.breathHoldPB);
    $("#settings-status").textContent = "";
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
    if (!$("#tab-library").hidden) renderLibrary();
    toast("Settings saved — loads & breath tables updated");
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
      try { importData(JSON.parse(reader.result)); applyTheme(Settings.get().theme); afterLogChange(); renderCountdown(); toast("Imported ✓"); closeSettings(); }
      catch (err) { alert("Import failed: " + err.message); }
    };
    reader.readAsText(file); e.target.value = "";
  }

  /* ---- misc helpers ---- */
  function cap(s) { return String(s || "").charAt(0).toUpperCase() + String(s || "").slice(1); }
  function fullWeekday(dow) { return { sunday: "Sunday", monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday", friday: "Friday", saturday: "Saturday" }[dow]; }
  function tournamentFlag(t) { return `<div class="tournament-flag">🏆 ${esc(t.name)} — ${esc(t.note)}</div>`; }
  const MONTHS_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
})();
