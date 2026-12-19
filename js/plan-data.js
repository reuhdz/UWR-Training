/* =============================================================================
 * plan-data.js — UWR Training Tracker
 * A flexible, research-based training library for an experienced UWR athlete
 * (goalie/forward). There is no fixed calendar: each day defaults to REST and
 * the athlete logs one or more workouts by TYPE (strength / power / cardio /
 * muscle conditioning / UWR / DEF). Every type has a research-based template
 * with swap options, and every day offers dry CO₂ and O₂ breath tables scaled
 * to the athlete's static PB.
 *
 * Edit THIS file to change the templates. User-logged workouts live in
 * localStorage. Loaded as a plain <script> — everything here is a global const.
 * ========================================================================== */

const APP = {
  name: "UWR Training Tracker",
  version: "0.5.1",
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

/* ---- Tournaments (header countdown + Research tab). Exact Worlds date TBD
 * (May 2027) — edit when known. */
const TOURNAMENTS = [
  { date: "2026-08-13", name: "Tune-up #1",              tier: "tuneup",  note: "Early — train through, light sharpen." },
  { date: "2026-10-10", name: "Tune-up #2",              tier: "tuneup",  note: "Mini taper, then rebuild." },
  { date: "2026-12-12", name: "Tune-up #3",              tier: "tuneup",  note: "Mini taper, then reset." },
  { date: "2027-04-15", name: "Tune-up #4",              tier: "tuneup",  note: "Sharpen — dress rehearsal for Worlds." },
  { date: "2027-05-16", name: "CMAS Worlds — Spain 🇪🇸", tier: "target",  note: "TARGET PEAK. Full taper. Exact date TBD — edit me." },
];

/* ---- Key training principles (holistic, research-based) ------------------- */
const PRINCIPLES = [
  { title: "Rest is the default", text: "Every day starts as a rest day. Log what you actually did — one workout or several — and the tracker builds your history from that instead of from a fixed calendar." },
  { title: "Power first, while fresh", text: "Every strength template opens with a dynamic or rotational power set for the same body part. Explosive work done before fatiguing sets keeps velocity high, and a heavy set can then potentiate the next explosive effort (Seitz & Haff, 2016)." },
  { title: "Balance the splits across the week", text: "Chest & triceps, legs, and back & biceps together cover push, pull, squat and hinge. Aim for roughly as many pulling sets as pushing sets per week, and hit each muscle group about twice a week — weekly set volume drives strength and muscle gain (Schoenfeld et al., 2017)." },
  { title: "Power & repeated-sprint ability win UWR", text: "Match data show high heart rates and lactate with repeated breath-hold sprints. Explosive lifting, jumps and med-ball throws plus repeated-sprint cardio develop that ability." },
  { title: "Mostly easy, some very hard", text: "Endurance athletes improve most with ~80% of cardio at an easy, conversational intensity and ~20% hard (Seiler, 2010). UWR, UTL and DEF already supply a lot of hard work, so keep swims and runs easy on most days." },
  { title: "Breath is trained deliberately and safely", text: "Dry CO₂ tables build tolerance to the urge to breathe (faster surface recovery); dry O₂ tables build hypoxia tolerance and calm. Pick ONE table per session, never in water alone, never after hyperventilating." },
  { title: "Sport-specific: rotation, single-leg, core, grip", text: "UWR is a 3-D, one-leg-at-a-time contact sport. Rotational throws, split squats, anti-rotation core and loaded carries build the trunk stiffness and grip that win battles for the ball and the bottom." },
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
  { group: "Strength, power & workout design", items: [
    { label: "Suchomel et al. (2016) — The importance of muscular strength in athletic performance (Sports Med)", url: "https://doi.org/10.1007/s40279-016-0486-0" },
    { label: "Seitz & Haff (2016) — Post-activation potentiation of jump, sprint, throw & upper-body ballistic performance: meta-analysis (Sports Med)", url: "https://doi.org/10.1007/s40279-015-0415-7" },
    { label: "Schoenfeld et al. (2017) — Weekly resistance-training volume vs. muscle gain: dose-response meta-analysis (J Sports Sci)", url: "https://doi.org/10.1080/02640414.2016.1210197" },
    { label: "de Villarreal et al. (2009) — Plyometric training variables for vertical jump: meta-analysis (JSCR)", url: "https://doi.org/10.1519/JSC.0b013e318196b7c6" },
    { label: "Szymanski et al. (2007) — 12 weeks of medicine-ball training improves rotational power (JSCR)", url: "https://doi.org/10.1519/R-18415.1" },
    { label: "Klika & Jordan (2013) — High-intensity circuit training using body weight (ACSM Health & Fitness J)", url: "https://doi.org/10.1249/FIT.0b013e31828cb1e8" },
  ]},
  { group: "Conditioning: intensity distribution, repeated-sprint & hypoventilation", items: [
    { label: "Seiler (2010) — Best practice for training intensity & duration distribution in endurance athletes (IJSPP)", url: "https://doi.org/10.1123/ijspp.5.3.276" },
    { label: "Woorons et al. (2017) — Repeated-sprint training in hypoxia via VHL improves RSA in swimming (IJSPP)", url: "https://doi.org/10.1123/ijspp.2015-0674" },
    { label: "Woorons et al. (2016) — Hypoventilation training at supramaximal intensity improves swimming performance (MSSE)", url: "https://doi.org/10.1249/mss.0000000000000863" },
    { label: "Deep-water running metabolic demands vs. treadmill (low-impact aerobic conditioning)", url: "https://www.jstage.jst.go.jp/article/ahs/18/2/18_2_31/_pdf" },
  ]},
  { group: "Water polo & aquatic strength (transferable)", items: [
    { label: "Botonis/Platanou — Physiological & tactical on-court demands of water polo (NSCA JSCR 2019)", url: "https://journals.lww.com/nsca-jscr/fulltext/2019/11000/physiological_and_tactical_on_court_demands_of.36.aspx" },
    { label: "Concurrent strength + HIIT in water polo (J Human Kinetics 2019)", url: "https://doi.org/10.2478/hukin-2019-0001" },
    { label: "Vanguard Aquatics — strength & power periodization for water polo", url: "https://vanguardaquatics.com/strength-and-power-training-for-water-polo-advanced-exercises-and-periodization/" },
  ]},
  { group: "Periodization & peaking", items: [
    { label: "NSCA — Tapering and peaking (hold intensity, cut volume 60–90%, 4–28 days)", url: "https://www.nsca.com/education/articles/kinetic-select/tapering-and-peaking/" },
    { label: "World Rugby Passport — resistance training for maximum strength", url: "https://passport.world.rugby/conditioning-for-rugby/introduction-to-conditioning-adult/general-conditioning/resistance-training-for-maximum-strength/" },
  ]},
  { group: "Breath-hold / apnea training & SAFETY", items: [
    { label: "RLSS UK (GS005) — Shallow water blackout, hyperventilation & breath-holding safety", url: "https://www.rlss.org.uk/shallow-water-blackout-hyperventilation-and-breath-holding-gs005" },
    { label: "StatPearls / NCBI — Shallow water (hypoxic) blackout", url: "https://www.ncbi.nlm.nih.gov/books/NBK554620/" },
    { label: "American Red Cross Aquatics — injury prevention: hyperventilation & breath-holding", url: "https://rcaquatic.wpenginepowered.com/guidelines-database/injury-prevention/" },
    { label: "CO₂ & O₂ tables — building breath-hold tolerance (Freediving Guides)", url: "https://freedivingguides.com/freediving-training/co2-tables/" },
    { label: "CO₂ vs O₂ tables — which & when (Freediving Base)", url: "https://freedivingbase.com/learn/breath-hold/co2-tables-vs-o2-tables/" },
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
const BREATH_GUIDANCE = [
  "Do ONE table per session — CO₂ or O₂, not both back-to-back. If you want both on the same day, separate them by several hours.",
  "Alternate: CO₂ builds recovery breathing (shorter surface time between dives); O₂ builds breath-hold capacity and calm under hypoxia.",
  "Skip the table, or keep it to an easy CO₂ table, on days you already did UWR or DEF — they're heavy apnea days.",
  "Re-test your dry static PB every ~2 weeks and update it in ⚙️ Settings so the tables scale with you.",
];

/* ---- Warm-up (shown at the top of gym workouts) --------------------------- */
const WARMUP = [
  { ex: "Row erg / bike", vol: "5 min", note: "Light — raise core temperature." },
  { ex: "World's Greatest Stretch", vol: "5 ea side", note: "Hips, T-spine, hamstrings." },
  { ex: "Band pull-apart + dislocate", vol: "2×15", note: "Shoulder prep for pressing & pulling." },
  { ex: "Ramp-up sets", vol: "2–3", note: "Build to the first working load of the day." },
];

/* ---- Exercise alternatives ------------------------------------------------
 * 3–5 swap options per movement pattern. A workout item's name is matched by
 * substring against `match` (first group wins, so groups are ordered specific →
 * general). Items can also carry their own `alts` list, which takes priority.
 * Swaps keep the same pattern/stimulus — pick by equipment, joint comfort, or
 * preference; keep the prescribed sets/reps/load.
 */
const EXERCISE_ALTERNATIVES = [
  { label: "Rear-delt / cuff (Face Pull)", match: ["face pull"], alts: [
    { name: "Band Pull-Apart", cue: "High reps; rear delts + scapular control." },
    { name: "Reverse Pec-Deck / Rear-Delt Fly", cue: "Machine or DB, strict tempo." },
    { name: "Prone YTW Raises", cue: "On an incline bench; cuff + lower traps." },
    { name: "Cable Face Pull (kneeling)", cue: "Same pattern, different line of pull." },
  ] },
  { label: "Upper-body plyometric push", match: ["chest pass", "plyometric push", "clap push"], alts: [
    { name: "Plyometric Push-Up", cue: "Hands leave the floor; land soft." },
    { name: "Med-Ball Chest Pass (to wall)", cue: "Explosive two-hand pass; catch and reset." },
    { name: "Drop Push-Up (off low boxes)", cue: "Reactive — hands drop to floor and rebound." },
    { name: "Landmine Punch Throw", cue: "Explosive single-arm press off the back foot." },
  ] },
  { label: "Rotational push power", match: ["shot-put", "shot put", "landmine punch"], alts: [
    { name: "Med-Ball Rotational Shot-Put Throw", cue: "Load the back hip, rotate, punch through." },
    { name: "Landmine Rotational Press", cue: "Pivot the back foot; press across the body." },
    { name: "Cable Rotational Punch", cue: "Constant tension; fast hips, fast hand." },
    { name: "Single-Arm DB Push Press (split stance)", cue: "Lower-skill rotational push." },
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
  { label: "Biceps / elbow flexion", match: ["curl"], alts: [
    { name: "EZ-Bar Curl", cue: "Wrist-friendly bar." },
    { name: "Incline DB Curl", cue: "Long-length bias on the biceps." },
    { name: "Hammer Curl", cue: "Brachioradialis + grip — ball security." },
    { name: "Cable Curl", cue: "Constant tension." },
    { name: "Chin-Up (slow eccentric)", cue: "Compound biceps option." },
  ] },
  { label: "Triceps / elbow extension", match: ["pushdown", "triceps", "skull crusher", "close-grip"], alts: [
    { name: "Cable Rope Pushdown", cue: "Spread the rope at lockout." },
    { name: "Overhead Cable / DB Extension", cue: "Long-head bias (stretched position)." },
    { name: "EZ-Bar Skull Crusher", cue: "Lower behind the head for a bigger stretch." },
    { name: "Close-Grip Bench Press", cue: "Heavy compound triceps." },
    { name: "Diamond Push-Up", cue: "Bodyweight option." },
  ] },
  { label: "Chest fly / adduction", match: ["fly", "crossover"], alts: [
    { name: "Cable Crossover", cue: "Squeeze across midline." },
    { name: "DB Fly (flat or incline)", cue: "Control the stretch." },
    { name: "Pec-Deck", cue: "Machine — easy to go close to failure safely." },
    { name: "Svend Press", cue: "Plate squeeze; no equipment needed." },
  ] },
  { label: "Horizontal push", match: ["bench", "incline", "push-up", "push up", "dips", "floor press", "chest press"], alts: [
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
  ] },
  { label: "Adductor (Copenhagen)", match: ["copenhagen"], alts: [
    { name: "Side Plank (+ leg lift)", cue: "Lateral core; easy regression." },
    { name: "Copenhagen (bent-knee)", cue: "Shorter lever — easier version." },
    { name: "Cable/Band Hip Adduction", cue: "Isolated adductors." },
    { name: "Cossack Squat", cue: "Loaded adductor length + strength." },
  ] },
  { label: "Calf / ankle (fin kick)", match: ["calf"], alts: [
    { name: "Single-Leg Calf Raise (DB)", cue: "Full stretch at the bottom, pause at top." },
    { name: "Seated Calf Raise", cue: "Soleus bias — bent knee." },
    { name: "Pogo Hops", cue: "Reactive ankle stiffness." },
    { name: "Tibialis Raise", cue: "Balances the calves; ankle health." },
  ] },
  { label: "Anti-rotation core (Pallof)", match: ["pallof"], alts: [
    { name: "Cable/Band Pallof Press", cue: "Standard anti-rotation hold." },
    { name: "Half-Kneeling Chop / Lift", cue: "Diagonal anti-rotation." },
    { name: "Bird-Dog", cue: "Bodyweight anti-rotation." },
    { name: "Suitcase Carry", cue: "Loaded anti-lateral-flexion." },
  ] },
  { label: "Lateral / rotational jump", match: ["lateral bound", "skater", "rotational jump", "180"], alts: [
    { name: "Lateral Bound (stick the landing)", cue: "Frontal-plane power; hold 2s on landing." },
    { name: "180° Rotational Jump", cue: "Jump, turn in the air, land balanced." },
    { name: "Skater Hops", cue: "Continuous side-to-side, quick contacts." },
    { name: "Med-Ball Rotational Scoop Toss", cue: "Hip-driven rotation from a squat." },
  ] },
  { label: "Jump / plyometric", match: ["box jump", "broad jump", "jump squat", "bound", "depth jump", "trap-bar jump"], alts: [
    { name: "Box Jump", cue: "Land soft; reset every rep." },
    { name: "Broad Jump", cue: "Horizontal power." },
    { name: "Countermovement Vertical Jump", cue: "No box needed; max intent." },
    { name: "Hurdle Hops", cue: "Reactive; minimal ground contact." },
    { name: "Trap-Bar Jump", cue: "Light load (~20–30% DL), explode up." },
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
    { name: "Leg Press", cue: "No spinal load; push close to failure safely." },
  ] },
  { label: "Hip extension (bridge/thrust)", match: ["hip thrust", "glute bridge"], alts: [
    { name: "Barbell Hip Thrust", cue: "Loaded glute power." },
    { name: "Single-Leg Hip Thrust", cue: "Unilateral; no bar needed." },
    { name: "Glute Bridge (banded)", cue: "Bodyweight regression." },
    { name: "Cable Pull-Through", cue: "Hinge + glute finisher." },
  ] },
  { label: "Ballistic hinge (swing)", match: ["swing"], alts: [
    { name: "Kettlebell Swing", cue: "Hip snap; posterior-chain power." },
    { name: "Dumbbell Swing", cue: "Use one DB if no KB." },
    { name: "Cable Pull-Through", cue: "Grooves the hinge pattern." },
    { name: "Kettlebell Clean", cue: "Power + grip." },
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
  { label: "Throw / rotational power", match: ["med-ball", "medicine ball", "med ball", "slam", "rotational throw", "landmine rotation", "woodchop", "scoop toss"], alts: [
    { name: "Med-Ball Slam", cue: "Overhead full-body power." },
    { name: "Med-Ball Rotational Throw", cue: "Hip-driven rotation into a wall." },
    { name: "Landmine Rotation", cue: "Controlled rotational power." },
    { name: "Cable Woodchop (fast)", cue: "Rotational, constant tension." },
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
 * WORKOUT TYPES — what the athlete can log on any day.
 * Category → one or more types. Each type has a template (`items`):
 *   { name, sets?, reps?, scheme?, rest?, lift?, loadPct?, kind, note?, alts? }
 *   kind ∈ power | main | accessory | core | drill | conditioning
 *     "power" marks the dynamic / rotational power set(s) done first while fresh.
 *     "drill"/"conditioning" are non-lift work (kept out of set/rep prefill).
 *   lift ∈ squat|front_squat|deadlift|trap_bar|bench|ohp|row|pullup → suggests load
 *   alts overrides the pattern-matched EXERCISE_ALTERNATIVES for that item.
 *   logAs ∈ lifts | session — which log-form shape the template pre-fills.
 * ========================================================================== */
const WORKOUT_CATEGORIES = [
  { id: "strength",     label: "Strength",            icon: "🏋️", focus: "strength" },
  { id: "power",        label: "Power",               icon: "⚡",  focus: "power" },
  { id: "cardio",       label: "Cardio",              icon: "🫀", focus: "endurance" },
  { id: "conditioning", label: "Muscle Conditioning", icon: "🔁", focus: "conditioning" },
  { id: "uwr",          label: "UWR",                 icon: "🤿", focus: "sport" },
  { id: "def",          label: "DEF",                 icon: "🌊", focus: "breath" },
  { id: "breath",       label: "Breath table",        icon: "🫁", focus: "breath", hidden: true },
];

const WORKOUT_TYPES = [
  /* ---------------------------------------------------------------- STRENGTH */
  { id: "strength_chest_triceps", category: "strength", label: "Chest & Triceps", logAs: "lifts",
    title: "Strength — Chest & Triceps", duration: "60–70 min",
    why: "Explosive upper-body pushes (chest pass, rotational shot-put) go first while you're fresh, then a heavy press for maximal strength, then hypertrophy-range pressing and triceps work. Rotational pushing mirrors shoving off opponents and driving the ball one-handed.",
    items: [
      { name: "Med-Ball Chest Pass", sets: 4, reps: "5", rest: "60s", kind: "power", note: "DYNAMIC — explosive two-hand pass into a wall; 3–5 kg ball. Max intent every rep." },
      { name: "Med-Ball Rotational Shot-Put Throw", sets: 3, reps: "5 ea", rest: "60s", kind: "power", note: "ROTATIONAL — load the back hip, rotate and punch through. Chest + triceps + trunk." },
      { name: "Bench Press", sets: 4, reps: "5", rest: "2.5–3 min", lift: "bench", loadPct: 0.80, kind: "main", note: "Primary press. Leave 1–2 reps in reserve." },
      { name: "Incline DB Press", sets: 3, reps: "8–10", rest: "90s", kind: "accessory", note: "Upper-chest bias; full stretch." },
      { name: "Weighted Dips", sets: 3, reps: "6–10", rest: "90s", kind: "accessory", note: "Chest + triceps. Bodyweight until 3×10 is easy, then add load." },
      { name: "Cable Fly", sets: 2, reps: "12–15", rest: "60s", kind: "accessory", note: "Controlled stretch; squeeze across the midline." },
      { name: "Overhead Triceps Extension", sets: 3, reps: "10–12", rest: "60s", kind: "accessory", note: "Long-head bias. Cable or DB." },
      { name: "Triceps Rope Pushdown", sets: 2, reps: "12–15", rest: "45s", kind: "accessory", note: "Finisher — spread the rope at lockout." },
    ] },
  { id: "strength_legs", category: "strength", label: "Legs", logAs: "lifts",
    title: "Strength — Legs", duration: "60–70 min",
    why: "Vertical and rotational jumps first (fast, fresh), then a heavy squat, a hinge, single-leg strength, and adductor/calf work for fin kicking. The rotational jump trains the hip turn you use to change direction and spin off a defender.",
    items: [
      { name: "Box Jump", sets: 4, reps: "4", rest: "90s", kind: "power", note: "DYNAMIC — max height, land soft, step down. Quality over fatigue." },
      { name: "180° Rotational Jump", sets: 3, reps: "4 ea way", rest: "60s", kind: "power", note: "ROTATIONAL — jump, turn 180° in the air, stick the landing. Hips and trunk drive the turn." },
      { name: "Back Squat", sets: 4, reps: "5", rest: "3 min", lift: "squat", loadPct: 0.80, kind: "main", note: "Primary leg strength. Alt: front squat (~85% of these loads)." },
      { name: "Romanian Deadlift", sets: 3, reps: "8", rest: "2 min", lift: "deadlift", loadPct: 0.60, kind: "main", note: "3-sec lowering; hamstrings and glutes." },
      { name: "Bulgarian Split Squat", sets: 3, reps: "8 ea", rest: "90s", kind: "accessory", note: "Single-leg strength — UWR is played one leg at a time." },
      { name: "Copenhagen Plank", sets: 3, reps: "20s ea", rest: "60s", kind: "core", note: "Adductors — fin-kick strength and groin resilience." },
      { name: "Single-Leg Calf Raise", sets: 3, reps: "12 ea", rest: "45s", kind: "accessory", note: "Full stretch, 1-sec pause at top. Ankle stiffness for kicking." },
    ] },
  { id: "strength_back_biceps", category: "strength", label: "Back & Biceps", logAs: "lifts",
    title: "Strength — Back & Biceps", duration: "60–70 min",
    why: "Overhead slams and fast rotational woodchops first train the explosive pull-down and twist you use to rip the ball free; then heavy vertical and horizontal pulls, rear-delt health, and biceps/grip for ball security.",
    items: [
      { name: "Med-Ball Overhead Slam", sets: 4, reps: "6", rest: "60s", kind: "power", note: "DYNAMIC — lats drive the ball down as hard as possible." },
      { name: "Cable Woodchop (fast, high-to-low)", sets: 3, reps: "6 ea", rest: "60s", kind: "power", note: "ROTATIONAL — explosive pull-and-rotate, controlled return. Alt: med-ball rotational throw." },
      { name: "Weighted Pull-Up", sets: 4, reps: "5", rest: "2.5 min", lift: "pullup", loadPct: 0.80, kind: "main", note: "Primary vertical pull." },
      { name: "Barbell Row", sets: 4, reps: "6", rest: "2 min", lift: "row", loadPct: 0.75, kind: "main", note: "Primary horizontal pull. Flat back, pull to the lower ribs." },
      { name: "Single-Arm DB Row", sets: 3, reps: "10 ea", rest: "75s", kind: "accessory", note: "Fix left/right asymmetry; full stretch." },
      { name: "Face Pull", sets: 3, reps: "15", rest: "45s", kind: "accessory", note: "Rear delts and rotator cuff — shoulder health." },
      { name: "EZ-Bar Curl", sets: 3, reps: "8–10", rest: "60s", kind: "accessory", note: "Biceps strength." },
      { name: "Hammer Curl", sets: 2, reps: "12", rest: "45s", kind: "accessory", note: "Brachioradialis and grip — holding the ball under contact." },
    ] },

  /* ------------------------------------------------------------------- POWER */
  { id: "power_upper", category: "power", label: "Upper Body", logAs: "lifts",
    title: "Power — Upper Body", duration: "45–55 min",
    why: "Low reps, full rest, maximal intent. Contrast pairs (heavy-ish push press → plyometric push-up) use post-activation potentiation to boost the explosive set (Seitz & Haff, 2016). Push and pull power are balanced.",
    items: [
      { name: "Push Press", sets: 5, reps: "3", rest: "2.5 min", lift: "ohp", loadPct: 0.75, kind: "main", note: "Dip-drive — leg drive into a fast lockout." },
      { name: "Plyometric Push-Up", sets: 4, reps: "5", rest: "90s", kind: "power", note: "Contrast with the push press: do these ~30s after each push-press set." },
      { name: "Explosive Pull-Up", sets: 4, reps: "4", rest: "2 min", lift: "pullup", kind: "power", note: "As fast as possible up, 2-sec lower. Bodyweight or light load." },
      { name: "Med-Ball Rotational Throw", sets: 3, reps: "5 ea", rest: "75s", kind: "power", note: "Hip-driven side throw into a wall — shots and battles." },
      { name: "Speed Bench Press", sets: 4, reps: "3", rest: "90s", lift: "bench", loadPct: 0.60, kind: "power", note: "Fast concentric, controlled lowering." },
      { name: "Chest-Supported Row", sets: 3, reps: "6", rest: "90s", kind: "accessory", note: "Explosive pull, slow lowering — keeps push/pull balanced." },
    ] },
  { id: "power_lower", category: "power", label: "Lower Body", logAs: "lifts",
    title: "Power — Lower Body", duration: "45–55 min",
    why: "Jumps, bounds and loaded jumps develop rate of force development — bursting off the bottom and accelerating to the ball. Plyometric programs of ~10 weeks, ≥15 sessions and combined jump types give the best vertical-jump gains (de Villarreal et al., 2009).",
    items: [
      { name: "Trap-Bar Jump", sets: 4, reps: "4", rest: "2 min", lift: "trap_bar", loadPct: 0.25, kind: "power", note: "Light load, max height. Land soft." },
      { name: "Front Squat (contrast)", sets: 4, reps: "3", rest: "3 min", lift: "front_squat", loadPct: 0.80, kind: "main", note: "Pair with the broad jumps below ~30s later." },
      { name: "Broad Jump", sets: 4, reps: "3", rest: "with squat", kind: "power", note: "Contrast set — horizontal power after the heavy squat." },
      { name: "Lateral Bound", sets: 3, reps: "4 ea", rest: "75s", kind: "power", note: "Stick each landing for 2s — frontal-plane power." },
      { name: "Single-Leg Box Jump", sets: 3, reps: "3 ea", rest: "75s", kind: "power", note: "Low box; land on the same leg." },
      { name: "Kettlebell Swing", sets: 3, reps: "10", rest: "60s", kind: "power", note: "Hip snap; posterior-chain power." },
    ] },
  { id: "power_full", category: "power", label: "Full Body", logAs: "lifts",
    title: "Power — Full Body", duration: "50–60 min",
    why: "Triple-extension (clean), loaded jumps, throws and rotation — power that transfers through the whole chain, like a burst from the bottom into a two-handed ball battle.",
    items: [
      { name: "Hang Power Clean", sets: 5, reps: "3", rest: "2.5 min", kind: "power", note: "Technique first. Alt: DB snatch or KB swing." },
      { name: "Box Jump", sets: 4, reps: "3", rest: "90s", kind: "power", note: "Max height, full reset between reps." },
      { name: "Push Press", sets: 4, reps: "3", rest: "2 min", lift: "ohp", loadPct: 0.72, kind: "power", note: "Explosive push from the legs." },
      { name: "Med-Ball Rotational Scoop Toss", sets: 3, reps: "5 ea", rest: "75s", kind: "power", note: "From a half-squat, rotate and throw — hips first." },
      { name: "Trap-Bar Speed Pull", sets: 4, reps: "3", rest: "2 min", lift: "trap_bar", loadPct: 0.65, kind: "main", note: "~65% — move the bar as fast as possible." },
      { name: "Landmine Rotation", sets: 3, reps: "6 ea", rest: "60s", kind: "core", note: "Rotational power from the hips; arms stay long." },
    ] },

  /* ------------------------------------------------------------------ CARDIO */
  { id: "cardio_utl", category: "cardio", label: "UTL", logAs: "session",
    title: "Cardio — UTL (Underwater Torpedo League)", duration: "60–90 min",
    why: "Game play gives high-intensity, intermittent breath-hold work very similar to UWR. Count it as a HARD session in your weekly 80/20 split (Seiler, 2010).",
    safety: "In-water breath-hold ONLY with attentive buddies/lifeguard — never alone; no hyperventilation.",
    items: [
      { name: "Warm-up swim", scheme: "10 min", kind: "drill", note: "Easy freestyle + fin kick; a few relaxed surface dives.",
        alts: [{ name: "Easy fin kick on back", cue: "If shoulders are tired." }, { name: "Dry mobility + 200 yd easy swim", cue: "Short on pool time." }] },
      { name: "Skills / passing", scheme: "15–20 min", kind: "drill", note: "Torpedo passing and catching, positioning, turns.",
        alts: [{ name: "Partner passing on the surface", cue: "Lower apnea load." }, { name: "Underwater turns & spins", cue: "Agility + breath control." }] },
      { name: "Game play / scrimmage", scheme: "30–60 min", kind: "conditioning", note: "Log total minutes and how it felt.",
        alts: [{ name: "Fin-sprint intervals", cue: "If no game: 8–12 × 25 yd hard, 45s rest." }, { name: "Small-sided drills", cue: "2v2 / 3v3 keep-away." }] },
      { name: "Cool-down", scheme: "5–10 min", kind: "drill", note: "Easy swim + slow nasal breathing to bring HR down." },
    ] },
  { id: "cardio_swim", category: "cardio", label: "Swimming", logAs: "session",
    title: "Cardio — Swimming", duration: "40–60 min",
    why: "Mostly easy aerobic volume with a short block of fast repeats builds the engine behind repeated sprints without adding much fatigue. Breathe on every stroke cycle — no hypoxic sets unless supervised.",
    safety: "No breath-hold or hypoxic swimming alone. VHL (exhale-hold) sprints only with a coach/buddy watching.",
    items: [
      { name: "Warm-up", scheme: "300–400 yd", kind: "drill", note: "Easy freestyle, mix in backstroke and kick." },
      { name: "Aerobic main set", scheme: "4 × 200 yd @ easy–moderate, 20s rest", kind: "conditioning", note: "Conversational effort (Zone 2).",
        alts: [{ name: "Continuous 15–20 min swim", cue: "Steady, nasal-calm effort." }, { name: "8 × 100 yd with fins", cue: "Leg-dominant aerobic work for fin kicking." }, { name: "Deep-water running 20 min", cue: "Low-impact aerobic option." }] },
      { name: "Speed set", scheme: "8 × 25 yd fast, 40s rest", kind: "conditioning", note: "Repeated-sprint ability — UWR-specific.",
        alts: [{ name: "6 × 25 yd fin sprints", cue: "Max speed with fins." }, { name: "VHL sprints (supervised only)", cue: "4–6 × 25 yd breathing every 5th–7th stroke (Woorons)." }] },
      { name: "Kick set", scheme: "6 × 50 yd fin kick", kind: "conditioning", note: "Fin-kick endurance; streamline on your back or front.",
        alts: [{ name: "Vertical kicking", cue: "4 × 30s hands-up in the deep end." }, { name: "Kickboard flutter kick", cue: "No fins available." }] },
      { name: "Cool-down", scheme: "200 yd easy", kind: "drill", note: "Relaxed, long exhales." },
    ] },
  { id: "cardio_run", category: "cardio", label: "Running", logAs: "session",
    title: "Cardio — Running", duration: "30–50 min",
    why: "Running adds aerobic volume out of the pool. Keep most runs easy (Zone 2) and use one interval session a week at most — the rest of your week already has plenty of high-intensity apnea work.",
    items: [
      { name: "Warm-up", scheme: "8–10 min", kind: "drill", note: "Easy jog + leg swings, A-skips, strides." },
      { name: "Option A — Zone-2 run", scheme: "30–40 min", kind: "conditioning", note: "Conversational pace, nasal breathing if you can. Default choice.",
        alts: [{ name: "Bike or rower Zone 2", cue: "Lower impact." }, { name: "Incline treadmill walk", cue: "Recovery-friendly aerobic work." }] },
      { name: "Option B — Intervals", scheme: "6 × 3 min hard / 2 min easy", kind: "conditioning", note: "~85–90% max HR. Max once a week.",
        alts: [{ name: "10 × 30s hill sprints, walk down", cue: "Power-endurance." }, { name: "Assault-bike 10 × 20s / 40s", cue: "Low-impact HIIT." }] },
      { name: "Cool-down", scheme: "5 min", kind: "drill", note: "Easy jog/walk + calf and hip-flexor stretch." },
    ] },

  /* ------------------------------------------------------ MUSCLE CONDITIONING */
  { id: "conditioning_circuit", category: "conditioning", label: "Circuit", logAs: "session",
    title: "Muscle Conditioning — Circuit", duration: "30–40 min",
    why: "High-intensity circuit training alternates muscle groups with short rest so heart rate stays high while each muscle recovers — muscular endurance and fitness in little time (Klika & Jordan, 2013). Repeating work under rising fatigue mimics late-game battles.",
    items: [
      { name: "Format", scheme: "40s work / 20s rest · 3–4 rounds · 90s between rounds", kind: "drill", note: "Go hard but keep good form. Log rounds completed." },
      { name: "Kettlebell Swing", scheme: "40s", kind: "conditioning", note: "Posterior chain + heart rate." },
      { name: "Push-Up", scheme: "40s", kind: "conditioning", note: "Chest/triceps endurance." },
      { name: "Goblet Squat", scheme: "40s", kind: "conditioning", note: "Legs." },
      { name: "Renegade Row", scheme: "40s", kind: "conditioning", note: "Back + anti-rotation core.",
        alts: [{ name: "Inverted / Ring Row", cue: "Bodyweight pull." }, { name: "Band Row", cue: "No dumbbells needed." }] },
      { name: "Reverse Lunge", scheme: "40s", kind: "conditioning", note: "Alternate legs — single-leg endurance." },
      { name: "Med-Ball Slam", scheme: "40s", kind: "conditioning", note: "Full-body power endurance." },
      { name: "Plank Shoulder Taps", scheme: "40s", kind: "conditioning", note: "Anti-rotation core.",
        alts: [{ name: "Pallof Press", cue: "Standing anti-rotation." }, { name: "Dead Bug", cue: "Low-back friendly." }] },
      { name: "Burpee", scheme: "40s", kind: "conditioning", note: "Finisher.",
        alts: [{ name: "Mountain Climber", cue: "Lower impact." }, { name: "Jumping Jack", cue: "Easiest option." }, { name: "Row-erg sprint", cue: "No jumping." }] },
    ] },

  /* --------------------------------------------------------------------- UWR */
  { id: "uwr", category: "uwr", label: "UWR", logAs: "session",
    title: "UWR — Practice / Game", duration: "60–90 min",
    why: "The sport itself — 3-D, intermittent, high-intensity contact under breath-hold (HR ~156 bpm, lactate ~7.9 mM in matches). It's both your hardest conditioning and your main apnea stimulus; count it as a HARD day.",
    safety: "Never breath-hold alone in water. Surface at the urge to breathe; no hyperventilation between dives.",
    items: [
      { name: "Warm-up", scheme: "10 min", kind: "drill", note: "Easy swim, fin kick, a few relaxed dives to the bottom." },
      { name: "Skills", scheme: "15–20 min", kind: "drill", note: "Passing, ball carries, tackles/turnovers, goal-keeping positioning.",
        alts: [{ name: "Partner ball-strip drills", cue: "Grip and rotation under contact." }, { name: "Goalie positioning reps", cue: "Position-specific." }] },
      { name: "Scrimmage / game", scheme: "30–60 min", kind: "conditioning", note: "Log total minutes and your role (goalie/forward).",
        alts: [{ name: "Fin-sprint repeats", cue: "If no scrimmage: 8–16 × 25 yd hard, 45s rest." }, { name: "Small-sided games", cue: "2v2 / 3v3 — more touches." }] },
      { name: "Cool-down", scheme: "5–10 min", kind: "drill", note: "Easy swim + recovery breathing on the surface." },
    ] },

  /* --------------------------------------------------------------------- DEF */
  { id: "def", category: "def", label: "DEF", logAs: "session",
    title: "DEF — Deep End Fitness", duration: "~2 hr",
    why: "Supervised breath-hold conditioning — your safest place for in-water apnea, underwater carries, and VHL work. Record your best hold here.",
    safety: "DEF work is ONLY done under the DEF coach's supervision with buddies — never repeat these drills alone.",
    items: [
      { name: "Breathe-up & dry warm-up", scheme: "10–15 min", kind: "drill", note: "Slow relaxed breathing — NOT hyperventilation." },
      { name: "Water confidence / static holds", scheme: "per coach", kind: "drill", note: "Supervised statics; log your best.",
        alts: [{ name: "Face-down floating holds", cue: "Easier relaxation option." }] },
      { name: "Underwater carries / pushes", scheme: "per coach", kind: "conditioning", note: "Loaded work along the bottom — power under apnea." },
      { name: "Dynamic apnea / VHL swims", scheme: "per coach", kind: "conditioning", note: "Progressive distances with full recovery between reps." },
      { name: "Recovery breathing", scheme: "5–10 min", kind: "drill", note: "Recovery breaths (hook breathing) after each rep; calm finish." },
    ] },

  /* --------------------------------------------------------- BREATH (logged from the daily tables) */
  { id: "breath_co2", category: "breath", label: "CO₂ table", logAs: "breath", title: "Breath — CO₂ table (dry)", items: [] },
  { id: "breath_o2",  category: "breath", label: "O₂ table",  logAs: "breath", title: "Breath — O₂ table (dry)",  items: [] },
];

/* Log entries saved by older versions used coarse types — keep them readable. */
const LEGACY_TYPE_LABELS = {
  strength: { label: "Strength", focus: "strength" },
  conditioning: { label: "Conditioning", focus: "conditioning" },
  breath: { label: "Breath", focus: "breath" },
  inwater: { label: "In-water", focus: "sport" },
  recovery: { label: "Recovery", focus: "recovery" },
  other: { label: "Other", focus: "recovery" },
};

/* =============================================================================
 * PROGRESSION / TESTING / DELOAD / INJURY / NUTRITION (Research tab)
 * ========================================================================== */
const TESTING = [
  { when: "Now", type: "Baseline", what: "Establish 3–5RM on Bench, Back Squat, Deadlift, Overhead Press, and Weighted Pull-Up. Record a dry breath-hold PB and a repeated-sprint benchmark. Enter them in ⚙️ Settings." },
  { when: "Every ~2 weeks", type: "Breath-hold", what: "Re-test your dry static PB when fresh and update it — the CO₂/O₂ tables rescale automatically." },
  { when: "Every 6–8 weeks", type: "Strength & power check", what: "Re-test the main lifts (or estimate from logged sets — see Stats e1RM), plus vertical/broad jump and max pull-ups." },
  { when: "4–6 weeks before Worlds", type: "Final check", what: "Last hard test; after that hold intensity and cut volume into the taper." },
];
const PROGRESSION = [
  { cat: "Compound lifts", rule: "Add 5–10 lb when you hit all sets at the top of the rep range with good form." },
  { cat: "Single-leg work", rule: "Progress the variation before adding load (split squat → Bulgarian → step-up)." },
  { cat: "Power / plyometrics / throws", rule: "Every rep at max intent; stop the set when speed drops. Add load or height only when reps look as fast as before." },
  { cat: "Cardio", rule: "Build easy volume first (~80% easy / ~20% hard). Progress intervals by reps or shorter rest before adding sessions." },
  { cat: "Muscle-conditioning circuit", rule: "Add a round, then extend work to 45s / rest to 15s." },
  { cat: "Breath tables", rule: "CO₂: shrink the starting rest by 5–10s once all rounds feel controlled. O₂: re-test PB rather than forcing longer holds." },
];
const DELOAD = {
  text: "Every 4–6 weeks, take an easier week: about half the sets, ~20% lighter, same movements. Also cut volume 40–60% in the 1–2 weeks before a tournament while keeping intensity (NSCA tapering).",
  signs: "Take one early if you notice persistent joint soreness, motivation loss, declining UWR performance, or disrupted sleep.",
};
const INJURY = [
  { issue: "Shoulder soreness", fix: "Reduce pressing volume for a week, keep pulling, add face pulls + external rotation, drop pull-up load ~30%." },
  { issue: "Lower-back tightness", fix: "Swap deadlifts for trap-bar or block RDLs; add hip-flexor + glute work." },
  { issue: "Knee pain", fix: "Swap squats for split squats (less compressive); swap jumps for med-ball throws; add terminal knee extensions." },
  { issue: "General fatigue", fix: "Log extra rest days, swap a power session for a Zone-2 swim, and skip breath tables until you feel fresh." },
];
const NUTRITION = {
  prepost: [
    { when: "Pre-gym (60–90 min)", note: "Mixed meal: carbs + moderate protein (oats + eggs, or rice + chicken)." },
    { when: "Pre-UWR / DEF (2 hr)", note: "Easy carbs + small protein; avoid high fat/fibre (banana + Greek yoghurt)." },
    { when: "Post-training (≤45 min)", note: "30–40 g protein + carbs to refill glycogen." },
    { when: "Double days", note: "+15–20% calories, carbs throughout, protein each meal." },
  ],
  recovery: [
    { factor: "Sleep", note: "7–9 hrs — the single biggest lever. Non-negotiable." },
    { factor: "Hydration", note: "3–4 L/day on training days (pool sweat is underestimated)." },
    { factor: "Protein", note: "1.8–2.2 g/kg bodyweight daily." },
    { factor: "Creatine", note: "5 g/day — strong evidence for strength/power." },
    { factor: "Omega-3", note: "1–3 g EPA+DHA/day — joint/shoulder support." },
  ],
};

/* ---- Narrative for the Research tab --------------------------------------- */
const PROTOCOL_TEXT = {
  overview: [
    "Underwater rugby is a 3-D, intermittent, high-intensity contact sport. Match data show mean heart rates ~156 bpm (>80% max), blood lactate ~7.9 mM, and oxygen saturation falling to ~93% (sometimes <85%) during deep apnea actions — so it taxes the anaerobic and aerobic systems while you hold your breath under contact. That is the design brief.",
    "Instead of a fixed calendar, the tracker gives you a research-based workout for each type of training — strength (chest & triceps, legs, back & biceps), power (upper, lower, full body), cardio (UTL, swimming, running), muscle-conditioning circuits, UWR and DEF — and you log whatever you did on a day. Days with nothing logged count as rest.",
    "Every strength workout opens with dynamic and rotational power sets for the same body part (med-ball passes and shot-put throws for chest, jumps and rotational jumps for legs, slams and woodchops for back), done first while fresh. Heavy compound lifts follow for maximal strength, then accessory work for muscle and joint health.",
    "Breath work is offered every day as a dry CO₂ table (recovery breathing) and a dry O₂ table (breath-hold capacity and calm), both scaled to your static PB. Choose one per session.",
  ],
  goalMapping: [
    { goal: "Functional strength", how: "The three strength splits cover push, pull, squat, hinge, single-leg and grip. Aim to log each about once or twice a week; expert UWR players out-produce novices in max force and power." },
    { goal: "Power", how: "A power set opens every strength workout, plus dedicated upper / lower / full-body power sessions with contrast pairs, jumps, Olympic lifts and rotational throws." },
    { goal: "Endurance", how: "UWR, UTL and DEF are the hard, sport-specific engine; easy swims and runs add aerobic base, and circuits build muscular endurance. Keep roughly 80% of cardio easy." },
    { goal: "Recovery breath", how: "Dry CO₂ tables desensitize the urge to breathe so you recover faster on the surface between dives and panic less under exertion." },
    { goal: "Calmness / breath-hold", how: "Dry O₂ tables and supervised DEF statics build breath-hold capacity and composure under hypoxia." },
  ],
  safety: [
    "NEVER breath-hold alone in water. Shallow-water (hypoxic) blackout gives no warning and is a leading cause of death in breath-hold sports — it can happen to fit swimmers at any depth (RLSS UK; NCBI StatPearls; American Red Cross).",
    "Never hyperventilate before a hold — it lowers CO₂, masks the urge to breathe, and is the key trigger for blackout. Take one normal breath before submerging and surface the moment you feel the urge.",
    "In-water breath-hold / VHL / hypoxic work belongs in SUPERVISED sessions (DEF coach, attentive buddy, emergency plan) — progressive, with ≥2-min recoveries, and only when fresh.",
    "The daily CO₂ and O₂ tables are DRY (seated or lying down). CO₂ tables are safe alone. O₂ tables carry real blackout risk — keep them dry, never in water without a rescue-capable buddy, and cap the final hold at ~80% of PB. Don't do both tables back-to-back in one session.",
    "This is a research-informed template for an experienced athlete — not individualized medical or coaching advice. Adjust to how you feel and consult a professional for pain, injury, or medical conditions.",
  ],
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = { APP, ATHLETE_DEFAULTS, TOURNAMENTS, PRINCIPLES, REFERENCES, WORKOUT_CATEGORIES, WORKOUT_TYPES, LEGACY_TYPE_LABELS,
    WARMUP, TESTING, PROGRESSION, DELOAD, INJURY, NUTRITION, PROTOCOL_TEXT, BREATH_GUIDANCE, EXERCISE_ALTERNATIVES,
    alternativesFor, makeCO2Table, makeO2Table, fmtTime };
}
