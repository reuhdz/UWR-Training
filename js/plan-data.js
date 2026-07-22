/* =============================================================================
 * plan-data.js — UWR Training Tracker
 * A holistic, research-based 10-month plan that develops ALL FOUR goals from the
 * brief — functional strength, endurance, recovery breath, and calmness — for an
 * experienced UWR athlete (goalie/forward). Built from published UWR match
 * physiology, water-polo & swimming S&C, NSCA periodization/tapering, freediving
 * CO₂/O₂ work, and Woorons' voluntary-hypoventilation research. The athlete's
 * source PDF was one input among many; strength is BALANCED (push ≈ pull), and
 * conditioning + breath are programmed as first-class work, not afterthoughts.
 *
 * Edit THIS file to change the plan. User-logged workouts live in localStorage.
 * Loaded as a plain <script> — everything here is a global const.
 * ========================================================================== */

const APP = {
  name: "UWR Training Tracker",
  version: "0.4",
  planStartMonday: "2026-07-20", // must be a Monday
};

/* ---- Athlete baseline (editable in Settings; these are seed defaults) -------
 * maxes = ESTIMATED 1RM (lbs). Front-squat loads auto-derive at ~85% of the
 * back-squat max. breathHoldPB in seconds. Background: ~10 yrs UWR (experienced),
 * ~2 yrs consistent lifting (intermediate); goalie/forward.
 */
const ATHLETE_DEFAULTS = {
  units: { load: "lbs", distance: "yds" },
  position: "goalie",
  maxes: { squat: 170, deadlift: 222, bench: 170, ohp: 105, row: 155 },
  bodyweight: 175,
  pullupAddedMax: 25,     // heaviest added load for a ~1RM weighted pull-up (lbs)
  breathHoldPB: 150,      // best DRY static hold (2:30)
};

/* ---- Tournaments — engine auto-inserts taper (week before) + competition
 * (week of) around each. Exact Worlds date TBD (May 2027) — edit when known. */
const TOURNAMENTS = [
  { date: "2026-08-13", name: "Tune-up #1",              tier: "tuneup",  note: "Early — train through, light sharpen." },
  { date: "2026-10-10", name: "Tune-up #2",              tier: "tuneup",  note: "Mini taper, then rebuild." },
  { date: "2026-12-12", name: "Tune-up #3",              tier: "tuneup",  note: "Mini taper, then reset." },
  { date: "2027-04-15", name: "Tune-up #4",              tier: "tuneup",  note: "Sharpen — dress rehearsal for Worlds." },
  { date: "2027-05-16", name: "CMAS Worlds — Spain 🇪🇸", tier: "target",  note: "TARGET PEAK. Full taper. Exact date TBD — edit me." },
];

/* ---- Key training principles (holistic, research-based) ------------------- */
const PRINCIPLES = [
  { title: "Train all four goals together", text: "Every week develops functional strength, endurance, recovery breath, and calmness. The big in-water days (Sun + Wed) drive sport-specific endurance and apnea; the 3 dryland days add balanced strength, power, targeted conditioning, and dry breath work." },
  { title: "Balanced, full-body strength", text: "Pushing and pulling are programmed roughly 1:1 across the week (bench/overhead press balanced with pull-ups/rows). Full-body, multi-joint lifts transfer to grappling for the ball, sprinting off the bottom, and holding position under contact." },
  { title: "Power & repeated-sprint ability win UWR", text: "Match data show high heart rates and lactate with repeated breath-hold sprints. From Phase 2 on, explosive lifting (jumps, Olympic-from-hang, med-ball) plus repeated-sprint conditioning develop the primary performance driver." },
  { title: "Breath is trained deliberately and safely", text: "Recovery breath (dry CO₂ tolerance tables) and calmness (box/diaphragmatic breathing, later O₂/VHL) are periodized like everything else — never unsupervised in water, never after hyperventilation." },
  { title: "Sport-specific: single-leg, core, grip", text: "UWR is a 3-D, one-leg-at-a-time contact sport. Split squats, anti-rotation/anti-extension core in all planes, and loaded carries build the trunk stability and grip that win battles for the ball and the bottom." },
  { title: "Periodize toward the peak", text: "Four blocks — Anatomical Adaptation → Maximal Strength → Power & Speed-Strength → Competition Peak — with a short taper before each tune-up and a full taper into Worlds. Intensity is held while volume is cut during tapers (NSCA)." },
  { title: "Recovery is part of the program", text: "Monday is full rest after the heavy Sunday load; Saturday is rest or a light technique swim. Deloads land every 4th week and at phase transitions. Adaptation happens when you recover." },
];

/* ---- Reference library (Research tab), grouped ---------------------------- */
const REFERENCES = [
  { group: "Underwater rugby physiology", items: [
    { label: "Alzate et al. — Physiological response during a UWR match (HR ~156 bpm, lactate ~7.9 mM, SpO₂ to ~93.5% / <85%)", url: "https://revistas.udea.edu.co/index.php/expomotricidad/article/download/331691/20787695/142173" },
    { label: "Ateş et al. (2017) — Physical & physiological parameters of elite UWR players (JHS)", url: "https://doi.org/10.14687/jhs.v14i4.4728" },
    { label: "UWR experts vs novices — aerobic/anaerobic power, max strength, bench force (JPES 2023)", url: "https://doi.org/10.7752/jpes.2023.10327" },
    { label: "Core stabilization training in UWR athletes — RCT protocol (ClinicalTrials NCT06728267)", url: "https://clinicaltrials.gov/study/NCT06728267" },
    { label: "Underwater Rugby Australia — competitive demands overview", url: "https://www.uwra.org.au/what-is-uwr" },
  ]},
  { group: "Conditioning: repeated-sprint, aerobic base & hypoventilation", items: [
    { label: "Woorons et al. (2017) — Repeated-sprint training in hypoxia via VHL improves RSA in swimming (IJSPP)", url: "https://doi.org/10.1123/ijspp.2015-0674" },
    { label: "Woorons et al. (2016) — Hypoventilation training at supramaximal intensity improves swimming performance (MSSE)", url: "https://doi.org/10.1249/mss.0000000000000863" },
    { label: "Deep-water running metabolic demands vs. treadmill (low-impact aerobic conditioning)", url: "https://www.jstage.jst.go.jp/article/ahs/18/2/18_2_31/_pdf" },
  ]},
  { group: "Water polo & aquatic strength (transferable)", items: [
    { label: "Botonis/Platanou — Physiological & tactical on-court demands of water polo (NSCA JSCR 2019)", url: "https://journals.lww.com/nsca-jscr/fulltext/2019/11000/physiological_and_tactical_on_court_demands_of.36.aspx" },
    { label: "Concurrent strength + HIIT in water polo (J Human Kinetics 2019)", url: "https://doi.org/10.2478/hukin-2019-0001" },
    { label: "Training loads, wellness & tapering for a water-polo tournament (2018)", url: "https://doi.org/10.2478/hukin-2018-0053" },
    { label: "Vanguard Aquatics — strength & power periodization for water polo", url: "https://vanguardaquatics.com/strength-and-power-training-for-water-polo-advanced-exercises-and-periodization/" },
  ]},
  { group: "Periodization, strength & peaking", items: [
    { label: "NSCA — Application of program design to training seasons", url: "https://www.nsca.com/education/articles/kinetic-select/application-of-program-design-to-training-seasons/" },
    { label: "NSCA — Tapering and peaking (hold intensity, cut volume 60–90%, 4–28 days)", url: "https://www.nsca.com/education/articles/kinetic-select/tapering-and-peaking/" },
    { label: "Block periodization, emphasis on strength-power (NSCA JSCR 2021)", url: "https://journals.lww.com/nsca-jscr/fulltext/2021/08000/periodization_and_block_periodization_in_sports_.39.aspx" },
    { label: "World Rugby Passport — resistance training for maximum strength", url: "https://passport.world.rugby/conditioning-for-rugby/introduction-to-conditioning-adult/general-conditioning/resistance-training-for-maximum-strength/" },
  ]},
  { group: "Breath-hold / apnea training & SAFETY", items: [
    { label: "RLSS UK (GS005) — Shallow water blackout, hyperventilation & breath-holding safety", url: "https://www.rlss.org.uk/shallow-water-blackout-hyperventilation-and-breath-holding-gs005" },
    { label: "StatPearls / NCBI — Shallow water (hypoxic) blackout", url: "https://www.ncbi.nlm.nih.gov/books/NBK554620/" },
    { label: "American Red Cross Aquatics — injury prevention: hyperventilation & breath-holding", url: "https://rcaquatic.wpenginepowered.com/guidelines-database/injury-prevention/" },
    { label: "CO₂ & O₂ tables — building breath-hold tolerance (Freediving Guides)", url: "https://freedivingguides.com/freediving-training/co2-tables/" },
    { label: "CO₂ vs O₂ tables — which & when (Freediving Base)", url: "https://freedivingbase.com/learn/breath-hold/co2-tables-vs-o2-tables/" },
  ]},
  { group: "General S&C references", items: [
    { label: "Joyce & Lewindon — High-Performance Training for Sports (Human Kinetics)", url: "https://us.humankinetics.com/blogs/excerpt/physical-and-physiological-demands-of-rugby" },
    { label: "Athlete's source: UWR 10-Month Strength Protocol (one input, not the sole source)", url: "" },
  ]},
];

/* =============================================================================
 * BREATH PROTOCOL GENERATORS (scaled to the athlete's static PB, seconds)
 * ========================================================================== */
const BREATH_SAFETY = {
  dry:  "DRY practice (seated/lying) — safe to do alone. Never hyperventilate; breathe calmly between rounds.",
  pool: "IN-WATER — TRAINED, ATTENTIVE BUDDY/COACH REQUIRED. Never breath-hold alone in water. One breath before submerging (no hyperventilation), surface at the urge to breathe.",
};
function fmtTime(sec) {
  sec = Math.round(sec || 0);
  const m = Math.floor(sec / 60), s = sec % 60;
  return m > 0 ? `${m}:${String(s).padStart(2, "0")}` : `${s}s`;
}
// CO2 table: constant hold ~50% PB, rest shrinks. DRY, solo-safe. (recovery breath)
function makeCO2Table(pbSec, rounds = 8) {
  const hold = Math.round(pbSec * 0.5);
  let rest = 120; const step = 15; const list = [];
  for (let i = 0; i < rounds; i++) { list.push({ round: i + 1, hold, rest: Math.max(15, rest) }); rest -= step; }
  return { kind: "CO₂ table", env: "dry", label: `CO₂ table — ${rounds} rounds`,
    detail: `Hold ${fmtTime(hold)} each round (~50% of your ${fmtTime(pbSec)} PB). Rest starts at 2:00 and drops 15s per round.`,
    rounds: list, safety: BREATH_SAFETY.dry };
}
// O2 table: fixed rest, holds grow to ~80% PB. DRY solo or POOL w/ buddy only. (calmness/capacity)
function makeO2Table(pbSec, rounds = 8) {
  const start = Math.round(pbSec * 0.4), end = Math.round(pbSec * 0.8), rest = 120; const list = [];
  for (let i = 0; i < rounds; i++) list.push({ round: i + 1, hold: Math.round(start + (end - start) * (i / (rounds - 1))), rest });
  return { kind: "O₂ table", env: "dry-or-supervised", label: `O₂ table — ${rounds} rounds`,
    detail: `Fixed 2:00 rest. Holds climb ${fmtTime(start)} → ${fmtTime(end)} (≤80% of your ${fmtTime(pbSec)} PB). Higher blackout risk than CO₂ work.`,
    rounds: list, safety: BREATH_SAFETY.dry + " In water: " + BREATH_SAFETY.pool };
}

/* ---- Warm-up (prepended to gym sessions via the engine) ------------------- */
const WARMUP = [
  { ex: "Row erg / bike", vol: "5 min", note: "Light — raise core temperature." },
  { ex: "World's Greatest Stretch", vol: "5 ea side", note: "Hips, T-spine, hamstrings." },
  { ex: "Band pull-apart + dislocate", vol: "2×15", note: "Shoulder prep for pressing & pulling." },
  { ex: "90/90 hip rotations", vol: "10 ea", note: "Hip IR/ER." },
  { ex: "Ramp-up sets", vol: "2–3", note: "Build to the first working load of the day." },
];

/* ---- Exercise alternatives ------------------------------------------------
 * 3–5 swap options per movement pattern. A block's exercise name is matched by
 * substring against `match` (first group wins, so groups are ordered specific →
 * general). Surfaced in the UI: tap an exercise in a strength session to reveal
 * its alternatives. Swaps keep the same pattern/stimulus — pick by equipment,
 * joint comfort, or preference; keep the prescribed sets/reps/load.
 */
const EXERCISE_ALTERNATIVES = [
  { label: "Conditioning", match: ["conditioning"], alts: [
    { name: "Bike / Row Intervals", cue: "e.g. 30s hard / 90s easy." },
    { name: "Repeated-Sprint Swim", cue: "6–8 × 25 yd — UWR-specific." },
    { name: "Ski-Erg Intervals", cue: "Upper-body-biased metabolic work." },
    { name: "Assault-Bike Sprints", cue: "Full-body; brutal but low-impact." },
    { name: "Zone-2 Easy Cardio", cue: "20–30 min nasal-breathing base." },
  ] },
  { label: "Rear-delt / cuff (Face Pull)", match: ["face pull"], alts: [
    { name: "Band Pull-Apart", cue: "High reps; rear delts + scapular control." },
    { name: "Reverse Pec-Deck / Rear-Delt Fly", cue: "Machine or DB, strict tempo." },
    { name: "Prone YTW Raises", cue: "On an incline bench; cuff + lower traps." },
    { name: "Cable Face Pull (kneeling)", cue: "Same pattern, different line of pull." },
  ] },
  { label: "Vertical pull", match: ["pull-up", "pull up", "pulldown", "chin-up", "chin up"], alts: [
    { name: "Lat Pulldown", cue: "Same pattern, easily scaled load." },
    { name: "Assisted / Banded Pull-Up", cue: "Match the target reps with a band." },
    { name: "Neutral-Grip Pull-Up", cue: "Shoulder-friendlier grip." },
    { name: "Straight-Arm Pulldown", cue: "Lat-focused if no bar to hang from." },
  ] },
  { label: "Horizontal pull (row)", match: ["row"], alts: [
    { name: "Chest-Supported DB Row", cue: "No lower-back load; strict." },
    { name: "Seated Cable Row", cue: "Constant tension; easy to load." },
    { name: "Single-Arm DB Row", cue: "Unilateral — fix left/right asymmetry." },
    { name: "Inverted / Ring Row", cue: "Bodyweight; scale by foot position." },
    { name: "Barbell / Pendlay Row", cue: "Heavy bilateral pull." },
  ] },
  { label: "Horizontal push", match: ["bench", "push-up", "push up", "dips", "floor press", "chest press"], alts: [
    { name: "DB Bench Press", cue: "Bigger ROM; shoulder-friendly." },
    { name: "Floor Press", cue: "Less shoulder stress; lockout focus." },
    { name: "Weighted Push-Up", cue: "Bodyweight; scale with a plate/band." },
    { name: "Incline DB/BB Press", cue: "Upper-chest bias." },
    { name: "Dips", cue: "Bodyweight push; add load when easy." },
  ] },
  { label: "Vertical push (overhead)", match: ["overhead press", "push press", "shoulder press", "ohp"], alts: [
    { name: "DB Shoulder Press", cue: "Seated or standing; joint-friendly." },
    { name: "Push Press", cue: "Add leg drive for heavier / more power." },
    { name: "Half-Kneeling Landmine Press", cue: "Shoulder-friendly pressing angle." },
    { name: "Z-Press", cue: "Seated on floor; strict, core-braced." },
    { name: "Arnold Press", cue: "Full-ROM DB variation." },
  ] },
  { label: "Adductor (Copenhagen)", match: ["copenhagen"], alts: [
    { name: "Side Plank (+ leg lift)", cue: "Lateral core; easy regression." },
    { name: "Copenhagen (bent-knee)", cue: "Shorter lever — easier version." },
    { name: "Cable/Band Hip Adduction", cue: "Isolated adductors." },
    { name: "Cossack Squat", cue: "Loaded adductor length + strength." },
  ] },
  { label: "Anti-rotation core (Pallof)", match: ["pallof"], alts: [
    { name: "Cable/Band Pallof Press", cue: "Standard anti-rotation hold." },
    { name: "Half-Kneeling Chop / Lift", cue: "Diagonal anti-rotation." },
    { name: "Bird-Dog", cue: "Bodyweight anti-rotation." },
    { name: "Suitcase Carry", cue: "Loaded anti-lateral-flexion." },
  ] },
  { label: "Jump / plyometric", match: ["box jump", "broad jump", "jump squat", "bound", "depth jump"], alts: [
    { name: "Box Jump", cue: "Land soft; reset every rep." },
    { name: "Broad Jump", cue: "Horizontal power." },
    { name: "Countermovement Vertical Jump", cue: "No box needed; max intent." },
    { name: "Hurdle Hops", cue: "Reactive; minimal ground contact." },
    { name: "Trap-Bar Jump", cue: "Light load, explode up." },
  ] },
  { label: "Single-leg", match: ["split squat", "lunge", "step-up", "step up", "pistol", "single-leg", "single leg"], alts: [
    { name: "Bulgarian Split Squat", cue: "Rear foot elevated; DB or BB." },
    { name: "Reverse Lunge", cue: "Knee-friendly; easy to load." },
    { name: "Step-Up", cue: "Scale by box height." },
    { name: "Walking Lunge", cue: "Add DBs; longer stride = more glute." },
    { name: "Single-Leg RDL", cue: "Hinge bias + balance." },
  ] },
  { label: "Squat (knee-dominant)", match: ["squat"], alts: [
    { name: "Front Squat", cue: "Upright torso; big core demand." },
    { name: "Back Squat", cue: "Most loadable." },
    { name: "Goblet Squat", cue: "Groove depth; easy to learn." },
    { name: "Safety-Bar Squat", cue: "Shoulder-friendly bar position." },
    { name: "Trap-Bar Squat", cue: "Hybrid squat/hinge; easy to load." },
  ] },
  { label: "Hip extension (bridge/thrust)", match: ["hip thrust", "glute bridge"], alts: [
    { name: "Barbell Hip Thrust", cue: "Loaded glute power." },
    { name: "Single-Leg Hip Thrust", cue: "Unilateral; no bar needed." },
    { name: "Glute Bridge (banded)", cue: "Bodyweight regression." },
    { name: "Cable Pull-Through", cue: "Hinge + glute finisher." },
    { name: "Kettlebell Swing", cue: "Ballistic hip extension." },
  ] },
  { label: "Ballistic hinge (swing)", match: ["swing"], alts: [
    { name: "Kettlebell Swing", cue: "Hip snap; posterior-chain power." },
    { name: "Dumbbell Swing", cue: "Use one DB if no KB." },
    { name: "Cable Pull-Through", cue: "Grooves the hinge pattern." },
    { name: "Kettlebell Clean", cue: "Power + grip." },
    { name: "Broad Jump", cue: "Alternative expression of hip power." },
  ] },
  { label: "Hip hinge (deadlift/RDL)", match: ["deadlift", "trap-bar", "romanian", "rdl", "speed pull", "good morning"], alts: [
    { name: "Romanian Deadlift", cue: "Hamstrings/glutes; controlled eccentric." },
    { name: "Trap-Bar Deadlift", cue: "Lower-back-friendly pull." },
    { name: "Conventional Deadlift", cue: "Max posterior-chain strength." },
    { name: "Single-Leg RDL", cue: "Unilateral balance + hamstrings." },
    { name: "Good Morning", cue: "Hinge under a lighter bar." },
  ] },
  { label: "Olympic / triple-extension", match: ["power clean", "clean", "snatch", "high pull"], alts: [
    { name: "Hang Power Clean", cue: "Triple-extension power from the hang." },
    { name: "DB Snatch", cue: "Lower skill; unilateral." },
    { name: "Kettlebell Swing", cue: "Low-skill power substitute." },
    { name: "Med-Ball Overhead Throw", cue: "Explosive; no barbell technique." },
    { name: "Clean High Pull", cue: "The pull without the catch." },
  ] },
  { label: "Throw / rotational power", match: ["med-ball", "medicine ball", "med ball", "slam", "rotational throw", "landmine rotation"], alts: [
    { name: "Med-Ball Slam", cue: "Overhead full-body power." },
    { name: "Med-Ball Rotational Throw", cue: "Hip-driven rotation into a wall." },
    { name: "Landmine Rotation", cue: "Controlled rotational power." },
    { name: "Cable Woodchop", cue: "Rotational, constant tension." },
    { name: "Rotational Scoop Toss", cue: "Explosive hip rotation." },
  ] },
  { label: "Anti-extension core", match: ["ab wheel", "dead bug", "hollow", "rollout", "plank", "leg raise", "knee raise"], alts: [
    { name: "Ab Wheel Rollout", cue: "Anti-extension; scale the ROM." },
    { name: "Dead Bug", cue: "Low-back-safe anti-extension." },
    { name: "Hollow-Body Hold", cue: "Whole-trunk rigidity." },
    { name: "Long-Lever Plank", cue: "Isometric brace; reach hands forward." },
    { name: "Hanging Leg/Knee Raise", cue: "Anti-extension + hip flexion." },
  ] },
  { label: "Loaded carry", match: ["carry", "farmer"], alts: [
    { name: "Farmer's Carry", cue: "Heavy — grip, core, traps." },
    { name: "Suitcase Carry", cue: "Unilateral anti-lateral-flexion." },
    { name: "Front-Rack Carry", cue: "Upright posture; core brace." },
    { name: "Overhead Carry", cue: "Shoulder stability under load." },
    { name: "Sled Push / Drag", cue: "Loaded carry-style conditioning." },
  ] },
];
function alternativesFor(name) {
  if (!name) return null;
  const n = String(name).toLowerCase();
  const g = EXERCISE_ALTERNATIVES.find((grp) => grp.match.some((m) => n.includes(m)));
  return g ? g : null;
}

/* =============================================================================
 * PHASES — 4-block macrocycle. Each phase defines weekly gym sessions by SLOT.
 * Slots: tue / thu / fri (Phase 4: tue / thu). Monday is full rest; Wed & Sun are
 * the fixed in-water days; Saturday is rest/light.
 *  Weekly theme (P1–P3): Tue = strength (+ recovery-breath), Thu = power +
 *  conditioning, Fri = strength (+ calmness-breath).
 * Session item: { name, sets, reps, rest, lift?, loadPct?, quality?, note? }
 *   lift ∈ squat|front_squat|deadlift|trap_bar|bench|ohp|row|pullup → suggests load
 *   quality "conditioning" marks non-lift metabolic work (kept out of load prefill)
 * ========================================================================== */
const PHASES = {
  p1: {
    label: "Phase 1 — Anatomical Adaptation", months: "Months 1–2", color: "#5b8def",
    loadNote: "60–72% 1RM · RPE 6–7 · build work capacity",
    goal: "Build connective-tissue tolerance, groove balanced push/pull patterns, lay an aerobic base, and start CO₂/relaxation breath work. Purposeful volume — not a deload.",
    days: {
      tue: { title: "Full-Body Strength A (+ recovery breath)", focus: "strength", duration: "60 min", items: [
        { name: "Goblet / Front Squat", sets: 3, reps: "10", rest: "90s", lift: "front_squat", loadPct: 0.65, note: "Groove depth before loading." },
        { name: "Bench Press", sets: 3, reps: "10", rest: "90s", lift: "bench", loadPct: 0.65, note: "Push. Alt: DB bench." },
        { name: "Chest-Supported DB Row", sets: 3, reps: "10", rest: "75s", note: "Pull (balances the press)." },
        { name: "Romanian Deadlift", sets: 3, reps: "10", rest: "90s", note: "3-sec eccentric; posterior chain." },
        { name: "Half-Kneeling DB Shoulder Press", sets: 3, reps: "10 ea", rest: "60s", note: "Push. Anti-arch core too." },
        { name: "Pull-Up / Lat Pulldown", sets: 3, reps: "8–10", rest: "75s", lift: "pullup", note: "Pull." },
        { name: "Pallof Press", sets: 3, reps: "10 ea", rest: "45s", note: "Anti-rotation core." },
      ]},
      thu: { title: "Power Intro + Conditioning", focus: "power", duration: "55 min", items: [
        { name: "Box Jump", sets: 4, reps: "5", rest: "90s", note: "Land soft; max height." },
        { name: "Med-Ball Slam", sets: 4, reps: "6", rest: "60s", note: "Full-body power." },
        { name: "DB Push Press", sets: 3, reps: "6", rest: "90s", note: "Triple-extension push power." },
        { name: "Kettlebell Swing", sets: 3, reps: "12", rest: "60s", note: "Hip power + posterior chain." },
        { name: "Conditioning — Bike/Row intervals", sets: 6, reps: "30s hard / 90s easy", rest: "—", quality: "conditioning", note: "Aerobic-power base. Keep form crisp." },
        { name: "Suitcase Carry", sets: 3, reps: "30m ea", rest: "60s", note: "Lateral core + grip." },
      ]},
      fri: { title: "Full-Body Strength B (+ calmness breath)", focus: "strength", duration: "60 min", items: [
        { name: "Trap-Bar Deadlift", sets: 3, reps: "8", rest: "2 min", lift: "trap_bar", loadPct: 0.65, note: "Alt: conventional DL." },
        { name: "Overhead Press", sets: 3, reps: "8", rest: "90s", lift: "ohp", loadPct: 0.65, note: "Push. Alt: DB press." },
        { name: "Barbell Row", sets: 3, reps: "8", rest: "90s", lift: "row", loadPct: 0.65, note: "Pull (balances the OHP)." },
        { name: "Bulgarian Split Squat", sets: 3, reps: "8 ea", rest: "75s", note: "Single-leg strength." },
        { name: "Dips / Push-Up", sets: 3, reps: "10", rest: "60s", note: "Push." },
        { name: "Face Pull", sets: 3, reps: "15", rest: "45s", note: "Pull + rear-delt / cuff health." },
        { name: "Dead Bug", sets: 3, reps: "8 ea", rest: "45s", note: "Anti-extension core." },
        { name: "Conditioning — Zone-2 finisher", sets: 1, reps: "15–20 min easy", rest: "—", quality: "conditioning", note: "Easy bike/swim/row; nasal-breathing aerobic base." },
      ]},
    },
  },

  p2: {
    label: "Phase 2 — Maximal Strength", months: "Months 3–4", color: "#e0592a",
    loadNote: "80–90% 1RM · 3–5 reps · long rest",
    goal: "Develop peak force with balanced heavy compounds (press + pull + squat + hinge). Maintain conditioning and CO₂ breath. Test key lifts at the start and end.",
    days: {
      tue: { title: "Upper-Body Strength (balanced) + recovery breath", focus: "strength", duration: "65 min", items: [
        { name: "Bench Press", sets: 5, reps: "3–5", rest: "3 min", lift: "bench", loadPct: 0.85, note: "Primary push. Alt: floor press." },
        { name: "Weighted Pull-Up", sets: 5, reps: "3–5", rest: "3 min", lift: "pullup", loadPct: 0.82, note: "Primary pull." },
        { name: "Overhead Press", sets: 4, reps: "5", rest: "2.5 min", lift: "ohp", loadPct: 0.80, note: "Push." },
        { name: "Barbell Row", sets: 4, reps: "5", rest: "2.5 min", lift: "row", loadPct: 0.80, note: "Pull (balances the OHP)." },
        { name: "Ab Wheel Rollout", sets: 3, reps: "8", rest: "90s", note: "Anti-extension core." },
      ]},
      thu: { title: "Power + Anaerobic Conditioning", focus: "power", duration: "60 min", items: [
        { name: "Hang Power Clean", sets: 5, reps: "3", rest: "3 min", note: "From the hang. Technique first. Alt: DB high pull." },
        { name: "Box Jump", sets: 4, reps: "4", rest: "2 min", note: "Max height." },
        { name: "Push Press", sets: 4, reps: "3", rest: "2 min", lift: "ohp", loadPct: 0.75, note: "Explosive push." },
        { name: "Conditioning — Repeated-sprint", sets: 2, reps: "6×25 yd (45s rest)", rest: "3 min", quality: "conditioning", note: "Swim or row. Mirrors UWR repeated-sprint demand." },
        { name: "Farmer's Carry", sets: 4, reps: "40m", rest: "90s", note: "Heavy — grip, core, traps." },
      ]},
      fri: { title: "Lower-Body Maximal Strength (+ calmness breath)", focus: "strength", duration: "65 min", items: [
        { name: "Front Squat", sets: 5, reps: "3–5", rest: "3 min", lift: "front_squat", loadPct: 0.85, note: "82–88% 1RM. Alt: safety-bar / back squat." },
        { name: "Deadlift", sets: 4, reps: "3", rest: "3 min", lift: "deadlift", loadPct: 0.87, note: "Primary strength indicator. Alt: trap-bar." },
        { name: "Bulgarian Split Squat", sets: 3, reps: "6 ea", rest: "2 min", note: "Loaded single-leg." },
        { name: "Hip Thrust", sets: 3, reps: "8", rest: "90s", note: "Glute power." },
        { name: "Copenhagen Plank", sets: 3, reps: "20s ea", rest: "60s", note: "Adductors — fin-kick strength." },
      ]},
    },
  },

  p3: {
    label: "Phase 3 — Power & Speed-Strength", months: "Months 5–7", color: "#e0a72a",
    loadNote: "70–82% 1RM · max intent · contrast pairs",
    goal: "Convert strength into explosive, repeatable power — bursting for the ball, winning grapples, fast direction changes. Peak repeated-sprint conditioning; progress to O₂/VHL breath (supervised in water).",
    days: {
      tue: { title: "Upper-Body Power (balanced) + recovery breath", focus: "power", duration: "60 min", items: [
        { name: "Push Press", sets: 5, reps: "3", rest: "3 min", lift: "ohp", loadPct: 0.75, note: "Push power." },
        { name: "Explosive Pull-Up", sets: 4, reps: "4", rest: "2.5 min", lift: "pullup", note: "Pull power — as fast as possible up." },
        { name: "Speed Bench Press", sets: 4, reps: "3", rest: "2 min", lift: "bench", loadPct: 0.65, note: "Fast concentric, controlled down." },
        { name: "Med-Ball Rotational Throw", sets: 3, reps: "6 ea", rest: "90s", note: "Hip-driven rotation — shots & battles." },
        { name: "Chest-Supported Row", sets: 3, reps: "6", rest: "90s", note: "Pull (keeps push/pull balanced)." },
      ]},
      thu: { title: "Full-Body Power + RSA / VHL Conditioning", focus: "power", duration: "65 min", items: [
        { name: "Hang Power Clean", sets: 4, reps: "3", rest: "3 min", note: "From the hang. Alt: DB snatch." },
        { name: "Broad Jump / Box Jump", sets: 4, reps: "3", rest: "2 min", note: "Horizontal & vertical power." },
        { name: "Trap-Bar Speed Pull", sets: 4, reps: "3", rest: "2.5 min", lift: "trap_bar", loadPct: 0.70, note: "~70% — move fast." },
        { name: "Conditioning — Repeated-sprint (± VHL)", sets: 2, reps: "8×20 yd", rest: "3 min", quality: "conditioning", note: "Supervised only: some reps as exhale-hold (VHL) — NOT hyperventilation (Woorons)." },
        { name: "Landmine Rotation", sets: 3, reps: "8 ea", rest: "90s", note: "Rotational power from the hips." },
      ]},
      fri: { title: "Lower-Body Power + core (+ calmness breath)", focus: "power", duration: "60 min", items: [
        { name: "Jump Squat", sets: 4, reps: "4", rest: "2.5 min", note: "Explode concentrically. BB or BW." },
        { name: "Front Squat (contrast)", sets: 4, reps: "3 heavy + 3 jumps", rest: "3 min", lift: "front_squat", loadPct: 0.80, note: "Heavy squat into jump squats." },
        { name: "Single-Leg Box Jump", sets: 3, reps: "4 ea", rest: "90s", note: "Land softly. Alt: lateral bound." },
        { name: "Romanian Deadlift (speed)", sets: 4, reps: "5", rest: "2 min", note: "Controlled down, fast up." },
        { name: "Hollow-Body Hold", sets: 3, reps: "30s", rest: "60s", note: "Trunk rigidity." },
      ]},
    },
  },

  p4: {
    label: "Phase 4 — Competition Peak & Maintenance", months: "Months 8–10", color: "#22b07d",
    loadNote: "2 short gym sessions/wk · intensity high, volume low",
    goal: "Show up fit and fresh. Gym drops to 2 short sessions; intensity stays high so strength/power hold. Sport performance and recovery for games take priority. Peak for tournaments here.",
    peak: true,
    days: {
      tue: { title: "Full-Body Strength (40-min cap) + light breath", focus: "strength", duration: "40 min", items: [
        { name: "Front Squat or Trap-Bar DL", sets: 4, reps: "4", rest: "2.5 min", lift: "front_squat", loadPct: 0.82, note: "Alternate weekly. Keep the loads." },
        { name: "Bench Press or Overhead Press", sets: 4, reps: "4", rest: "2.5 min", lift: "bench", loadPct: 0.80, note: "Push — alternate weekly." },
        { name: "Weighted Pull-Up", sets: 4, reps: "4", rest: "2.5 min", lift: "pullup", loadPct: 0.80, note: "Pull (balances the press)." },
        { name: "Pallof Press or Ab Wheel", sets: 2, reps: "10", rest: "60s", note: "Core maintenance." },
      ]},
      thu: { title: "Power Maintenance + Sharpener (30-min cap)", focus: "power", duration: "30 min", items: [
        { name: "Hang Power Clean or DB Snatch", sets: 3, reps: "3", rest: "2.5 min", note: "Speed & feel — not max effort." },
        { name: "Box Jump / Jump Squat", sets: 3, reps: "4", rest: "90s", note: "Neural activation." },
        { name: "Conditioning — Short sprint sharpener", sets: 4, reps: "15 yd", rest: "full", quality: "conditioning", note: "Full recovery — crisp, fast, no fatigue." },
      ]},
    },
  },
};

/* ---- BLOCKS (mesocycles): 8 + 8 + 12 + 16 = 44 weeks → Jul 2026 → late May 2027.
 * goals = emphasis 0–3 across the four goals + recovery (drives Full-Plan dots). */
const BLOCKS = [
  { id: "p1", phase: "p1", weeks: 8,  goals: { strength: 2, endurance: 2, breath: 2, power: 1, recovery: 2 }, summary: PHASES.p1.goal },
  { id: "p2", phase: "p2", weeks: 8,  goals: { strength: 3, endurance: 2, breath: 2, power: 2, recovery: 1 }, summary: PHASES.p2.goal },
  { id: "p3", phase: "p3", weeks: 12, goals: { strength: 2, endurance: 3, breath: 3, power: 3, recovery: 1 }, summary: PHASES.p3.goal },
  { id: "p4", phase: "p4", weeks: 16, goals: { strength: 2, endurance: 2, breath: 2, power: 2, recovery: 3 }, summary: PHASES.p4.goal },
];

/* ---- Fixed in-water sessions (committed weekly schedule) ------------------ */
const FIXED_SESSIONS = {
  sunday: {
    type: "inwater", fixed: true, focus: ["endurance", "breath"],
    title: "In-Water — UTL + Deep End Fitness", duration: "~3.5 hr",
    items: ["Underwater Torpedo League — 1.5 hr", "Deep End Fitness — 2 hr (supervised breath-hold conditioning)"],
    notes: "Highest-load day and your primary in-water apnea + endurance work — log your best breath-hold here. Monday is full rest to absorb it.",
  },
  wednesday: {
    type: "inwater", fixed: true, focus: ["endurance", "breath"], duration: "1 hr",
    notes: "Alternates weekly between UTL and UWR (engine picks by week number).",
  },
};

/* =============================================================================
 * PROGRESSION / TESTING / DELOAD / INJURY / NUTRITION (Research tab)
 * ========================================================================== */
const TESTING = [
  { when: "Start of Phase 1", type: "Baseline", what: "Establish 3–5RM on Bench, Front Squat, Deadlift, Overhead Press, and Weighted Pull-Up. Record a dry breath-hold PB and a repeated-sprint benchmark." },
  { when: "End of Phase 1", type: "Check", what: "Note load improvements; set Phase 2 percentages." },
  { when: "End of Phase 2", type: "Max-strength test", what: "Re-test 1RM/3RM on the primary lifts — your strength peak before converting to power." },
  { when: "End of Phase 3", type: "Power check", what: "Vertical jump, broad jump, max pull-ups in 30s, repeated-sprint test; re-test breath-hold." },
  { when: "End of Phase 4", type: "Final", what: "Compare to baseline; plan the next training year." },
];
const PROGRESSION = [
  { cat: "Compound lifts (push/pull/legs)", rule: "Add 2.5–5 kg (5–10 lb) when you hit all sets at the top of the rep range with good form." },
  { cat: "Single-leg work", rule: "Progress the variation before adding load (split squat → Bulgarian → step-up)." },
  { cat: "Power / Olympic lifts", rule: "Prioritise speed and bar path; add load only when the lift looks identical to a lighter set." },
  { cat: "Conditioning", rule: "Progress work:rest ratio and total reps before adding sessions. Keep top-end speed high." },
  { cat: "Core", rule: "Progress duration first, then add resistance (vest/band)." },
  { cat: "Breath-hold", rule: "Re-test PB every ~2 weeks. Progress CO₂ tables by shrinking rest; never chase a max hold when tired." },
];
const DELOAD = {
  text: "A deload week is auto-inserted every 4th week of a block and at phase transitions. During a deload: drop 1 set per exercise, reduce loads ~20%, keep the same movements. Do not skip them — adaptation consolidates here.",
  signs: "Unplanned deload triggers: persistent joint soreness, motivation loss, declining UWR performance, or disrupted sleep.",
};
const INJURY = [
  { issue: "Shoulder soreness", fix: "Reduce pressing volume for a week, keep pulling, add face pulls + external rotation, drop pull-up load ~30%." },
  { issue: "Lower-back tightness", fix: "Swap deadlifts for trap-bar or block RDLs; add hip-flexor + glute work." },
  { issue: "Knee pain", fix: "Swap squats for split squats (less compressive); add terminal knee extensions." },
  { issue: "General fatigue", fix: "Drop the Thursday session, add a rest day, keep Friday at reduced intensity." },
];
const NUTRITION = {
  prepost: [
    { when: "Pre-gym (60–90 min)", note: "Mixed meal: carbs + moderate protein (oats + eggs, or rice + chicken)." },
    { when: "Pre-UWR (2 hr)", note: "Easy carbs + small protein; avoid high fat/fibre (banana + Greek yoghurt)." },
    { when: "Post-training (≤45 min)", note: "30–40 g protein + carbs to refill glycogen." },
    { when: "Sunday (double day)", note: "+15–20% calories, carbs throughout, protein each meal." },
  ],
  recovery: [
    { factor: "Sleep", note: "7–9 hrs — the single biggest lever. Non-negotiable." },
    { factor: "Hydration", note: "3–4 L/day on training days (pool sweat is underestimated)." },
    { factor: "Protein", note: "1.8–2.2 g/kg bodyweight daily." },
    { factor: "Creatine", note: "5 g/day — strong evidence for strength/power (esp. Phases 2–3)." },
    { factor: "Omega-3", note: "1–3 g EPA+DHA/day — joint/shoulder support." },
  ],
};

/* ---- Narrative for the Research tab --------------------------------------- */
const PROTOCOL_TEXT = {
  overview: [
    "Underwater rugby is a 3-D, intermittent, high-intensity contact sport. Match data show mean heart rates ~156 bpm (>80% max), blood lactate ~7.9 mM, and oxygen saturation falling to ~93% (sometimes <85%) during deep apnea actions — so it taxes the anaerobic-glycolytic and aerobic systems while you hold your breath under contact. That is the design brief.",
    "This plan is built to develop all four of your goals — functional strength, endurance, recovery breath, and calmness — not just one. The two fixed in-water days (Sunday's UTL + Deep End, and Wednesday's UTL/UWR) already deliver a large sport-specific endurance and apnea stimulus; the three dryland days add balanced strength (pushing ≈ pulling), explosive power, targeted repeated-sprint and aerobic conditioning, and dry breath work. It draws on published UWR match physiology, water-polo and swimming S&C, NSCA periodization/tapering, freediving CO₂/O₂ tables, and Woorons' voluntary-hypoventilation research. The athlete's own strength protocol was one useful input, but strength here is deliberately balanced and conditioning/breath are first-class.",
    "The macrocycle is four block-periodized phases — Anatomical Adaptation → Maximal Strength → Power & Speed-Strength → Competition Peak & Maintenance — with a short taper auto-inserted before each of the four tune-ups and a full taper into Worlds. Intensity is held while volume is cut 60–90% during tapers (NSCA); that is what produces the peak. Monday is a full rest day; Saturday is rest or a light technique swim.",
  ],
  goalMapping: [
    { goal: "Functional strength", how: "Balanced full-body lifting across the week — bench & overhead press matched with pull-ups & rows, plus front squats, deadlifts, single-leg work, and anti-rotation/anti-extension core and grip carries for a goalie. Expert UWR players out-produce novices in max force and power." },
    { goal: "Endurance", how: "The Sunday (3.5 hr) and Wednesday (1 hr) in-water sessions are the aerobic/anaerobic engine; dryland adds a Zone-2 aerobic base (Phase 1) and repeated-sprint intervals (Phases 2–3) that mirror UWR's short, repeated, high-intensity efforts." },
    { goal: "Recovery breath", how: "Dry CO₂ tolerance tables (solo-safe) on the Tuesday session desensitize the urge to breathe so you recover faster on the surface between dives. Higher CO₂ tolerance also lowers the panic response under exertion." },
    { goal: "Calmness / breath-hold", how: "Box and diaphragmatic breathing (Friday), progressing to supervised O₂/VHL work in later phases, build composure and breath-hold capacity. Primary in-water apnea happens at Sunday's supervised Deep End session." },
  ],
  safety: [
    "NEVER breath-hold alone in water. Shallow-water (hypoxic) blackout gives no warning and is a leading cause of death in breath-hold sports — it can happen to fit swimmers at any depth (RLSS UK; NCBI StatPearls; American Red Cross).",
    "Never hyperventilate before a hold — it lowers CO₂, masks the urge to breathe, and is the key trigger for blackout. Take one normal breath before submerging and surface the moment you feel the urge.",
    "In-water breath-hold / VHL / hypoxic work is for the SUPERVISED Sunday Deep End session (trained coach, attentive buddy, emergency plan) — progressive, adequate ≥2-min recoveries, limited underwater distance, and only when fresh (not after hard swims).",
    "CO₂ tables done DRY (seated/lying) are safe alone. O₂ tables carry real blackout risk — keep them dry, or in-water only with a rescue-capable buddy, and cap the final hold at ~80% of PB. Never combine CO₂ and O₂ in one session; cap breath work at ~2–3×/week.",
    "This is a research-informed template for an experienced athlete — not individualized medical or coaching advice. Adjust to how you feel and consult a professional for pain, injury, or medical conditions.",
  ],
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = { APP, ATHLETE_DEFAULTS, TOURNAMENTS, PRINCIPLES, REFERENCES, PHASES, BLOCKS, FIXED_SESSIONS,
    WARMUP, TESTING, PROGRESSION, DELOAD, INJURY, NUTRITION, PROTOCOL_TEXT, makeCO2Table, makeO2Table, fmtTime };
}
