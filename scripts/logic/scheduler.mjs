import {
  CACHE_FORMAT, COTTAGE_SPOTS, MANOR_FLOORS, MAX_WIGHTS, PERIODS, SHIFTLESS_DEAD_AREAS, SHIFTLESS_DEAD_NAME_PATTERN,
  STORY_FORMS, TYMNAS_CHOICES, WIGHT_NIGHT_PERIODS, WIGHT_PATROL_POSTS, WIGHT_SHELTERS, WRAITH_STATES
} from "../data/schedule.mjs";

/** Hour at which the day's periods start (Dawn); earlier hours belong to the previous Night. */
const DAY_START_HOUR = 6;
const HOURS_PER_DAY = 24;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_DAY = 86400;

/** Weight a `choose` option gets when it does not give one. */
const DEFAULT_CHANCE = 50;

/** Token disposition of the Shiftless Dead (CONST.TOKEN_DISPOSITIONS.HOSTILE). */
const HOSTILE_DISPOSITION = -1;

/* -------------------------------------------- */
/*  Time                                        */
/* -------------------------------------------- */

/**
 * The hour of day (0-23) from Foundry's calendar components, or from raw world time when components are unavailable.
 * @param {{hour?: number}|undefined} components  `game.time.components`.
 * @param {number} worldTime                     `game.time.worldTime`, in seconds.
 * @returns {number}                             NaN when neither is usable.
 */
export function hourOfDay(components, worldTime) {
  if ( Number.isFinite(components?.hour) ) return components.hour;
  if ( !Number.isFinite(worldTime) ) return NaN;
  return Math.floor((((worldTime % SECONDS_PER_DAY) + SECONDS_PER_DAY) % SECONDS_PER_DAY) / SECONDS_PER_HOUR);
}

/**
 * The period an hour falls in.
 * @param {number} hour  0-23.
 * @returns {string|null} Period id, or null for an unusable hour.
 */
export function periodForHour(hour) {
  if ( !Number.isFinite(hour) ) return null;
  const shifted = hour < DAY_START_HOUR ? hour + HOURS_PER_DAY : hour;
  return PERIODS.find(period => (shifted >= period.start) && (shifted < period.end))?.id ?? null;
}

/**
 * Format an hour as a 12-hour clock time, e.g. 6 → "6:00 AM", 30 → "6:00 AM".
 * @param {number} hour
 * @returns {string}
 */
export function formatHour12(hour) {
  const normalized = ((hour % HOURS_PER_DAY) + HOURS_PER_DAY) % HOURS_PER_DAY;
  const noon = HOURS_PER_DAY / 2;
  return `${(normalized % noon) || noon}:00 ${normalized < noon ? "AM" : "PM"}`;
}

/**
 * The calendar day saved choices belong to.
 * @param {{year?: number, month?: number, dayOfMonth?: number}|undefined} components  `game.time.components`.
 * @param {number} worldTime  `game.time.worldTime`, in seconds.
 * @returns {string|number}   "year-month-day", or the day number since world time 0.
 */
export function dayKey(components, worldTime) {
  const { year, month, dayOfMonth } = components ?? {};
  if ( [year, month, dayOfMonth].every(Number.isFinite) ) return `${year}-${month}-${dayOfMonth}`;
  return Math.floor(worldTime / SECONDS_PER_DAY);
}

/* -------------------------------------------- */
/*  Saved Choices                               */
/* -------------------------------------------- */

/**
 * Key for one set of saved random choices. Wight count and cottage state are left out, so changing them does not
 * reroll everyone else (wight choices have their own keys inside the set).
 * @param {{day: string|number, period: string, story: {tymnas: string, form: string, blocked: boolean}}} options
 * @returns {string}
 */
export function scheduleCacheKey({ day, period, story }) {
  const { tymnas, form, blocked } = story;
  return `${CACHE_FORMAT}|${day}|${period}|${JSON.stringify({ tymnas, form, blocked })}`;
}

/**
 * Read the saved-choice entries for a day. Entries are stored as an array because Foundry expands dots in flag
 * property names; older saves stored keys as nested objects, which are flattened back into dotted keys.
 * @param {{day?: string|number, entries?: Array|object}|null|undefined} cache  Saved cache.
 * @param {string|number} day
 * @returns {Array<{key: string, decisions: Record<string, number>}>}  Copies, safe to modify.
 */
export function readCacheEntries(cache, day) {
  if ( cache?.day !== day ) return [];
  if ( Array.isArray(cache.entries) ) return structuredClone(cache.entries);
  const entries = [];
  const visit = (node, prefix) => {
    if ( !node || (typeof node !== "object") ) return;
    const items = Object.entries(node);
    if ( items.length && items.every(([, value]) => typeof value === "number") ) {
      entries.push({ key: prefix, decisions: structuredClone(node) });
      return;
    }
    for ( const [key, value] of items ) visit(value, prefix ? `${prefix}.${key}` : key);
  };
  visit(cache.entries, "");
  return entries;
}

/**
 * Random choices that are remembered: each key draws a number once, so a saved plan can be replayed.
 * @param {Record<string, number>} decisions  Saved draws, extended in place with new ones.
 * @param {() => number} [random]             Source of numbers in [0, 1).
 */
export function createRoller(decisions, random = Math.random) {
  const roll = key => decisions[key] ??= random();
  const chance = (key, probability) => roll(key) < probability;
  /**
   * Pick one option, weighted by its `chance` (default 50); options with no chance are skipped.
   * @template {{chance?: number}} T
   * @param {string} key
   * @param {T[]} options
   * @returns {T}
   */
  const choose = (key, options) => {
    const eligible = options.filter(option => (option.chance ?? DEFAULT_CHANCE) > 0);
    const total = eligible.reduce((sum, option) => sum + (option.chance ?? DEFAULT_CHANCE), 0);
    let remaining = roll(key) * total;
    return eligible.find(option => (remaining -= option.chance ?? DEFAULT_CHANCE) < 0) ?? eligible.at(-1);
  };
  /**
   * A shuffled copy of a list.
   * @template T
   * @param {T[]} list
   * @param {string} key
   * @returns {T[]}
   */
  const shuffled = (list, key) => list.map((value, index) => ({ value, order: roll(`${key}-${index}`) }))
    .sort((a, b) => a.order - b.order).map(entry => entry.value);
  return { decisions, roll, chance, choose, shuffled };
}

/* -------------------------------------------- */
/*  Story State                                 */
/* -------------------------------------------- */

/**
 * The Elscieth / Sylvaria form the dialog starts on.
 * @param {object} options
 * @param {string} [options.savedForm]          Form saved by the last apply.
 * @param {boolean} options.sylvariaPresent     A Sylvaria token is on a managed scene.
 * @param {number} [options.sylvariaHp]         Sylvaria actor's current HP.
 * @param {boolean} options.elsciethPresent     An Elscieth token is on a managed scene.
 * @returns {string}
 */
export function defaultForm({ savedForm, sylvariaPresent, sylvariaHp, elsciethPresent }) {
  if ( savedForm ) return savedForm;
  if ( sylvariaPresent ) return sylvariaHp <= 0 ? STORY_FORMS.slain : STORY_FORMS.sylvaria;
  return elsciethPresent ? STORY_FORMS.elscieth : STORY_FORMS.sylvaria;
}

/**
 * Tymnas's realm for this run.
 * @param {string} choice              Dialog choice (TYMNAS_CHOICES).
 * @param {boolean} seenInFeyward      A Tymnas token is on a Feyward scene.
 * @param {string} [savedRealm]        Realm saved by the last apply.
 * @returns {string}                   "Shadeward" or "Feyward".
 */
export function resolveTymnasRealm(choice, seenInFeyward, savedRealm) {
  if ( choice !== TYMNAS_CHOICES.auto ) return choice;
  if ( seenInFeyward ) return TYMNAS_CHOICES.feyward;
  return savedRealm ?? TYMNAS_CHOICES.shadeward;
}

/**
 * Clamp a dialog wight count to 0-MAX_WIGHTS; anything unreadable counts as 0.
 * @param {unknown} value
 * @returns {number}
 */
export function clampWightCount(value) {
  return Math.max(0, Math.min(MAX_WIGHTS, Math.round(Number(value) || 0)));
}

/**
 * Visibility the Shiftless Dead tokens get for a wraith state.
 * @param {string} wraithState  WRAITH_STATES value.
 * @returns {boolean|null}      true to hide, false to show, null to leave alone (dead).
 */
export function shiftlessDeadHidden(wraithState) {
  if ( wraithState === WRAITH_STATES.hidden ) return true;
  if ( wraithState === WRAITH_STATES.alive ) return false;
  return null;
}

/**
 * The Shiftless Dead location a token belongs to, if it is one of their hostile wraiths, specters or shadows.
 * @param {{sceneName: string, levelName?: string, name: string, disposition: number, x: number, y: number}} token
 * @returns {object|null}  The matching SHIFTLESS_DEAD_AREAS entry.
 */
export function findShiftlessDeadArea({ sceneName, levelName, name, disposition, x, y }) {
  if ( (disposition !== HOSTILE_DISPOSITION) || !SHIFTLESS_DEAD_NAME_PATTERN.test(name) ) return null;
  return SHIFTLESS_DEAD_AREAS.find(area => (area.scene === sceneName) && (area.level === levelName)
    && (x >= area.x[0]) && (x < area.x[1]) && (y >= area.y[0]) && (y < area.y[1])) ?? null;
}

/* -------------------------------------------- */
/*  Manor Wights                                */
/* -------------------------------------------- */

/**
 * Night patrol group sizes: as many pairs as possible, at most one group per post, sizes differing by at most 1.
 * For example 10 → [3, 3, 2, 2], 3 → [3], 1 → [1].
 * @param {number} count
 * @returns {number[]}
 */
export function nightGroupSizes(count) {
  const groups = Math.max(1, Math.min(WIGHT_PATROL_POSTS.length, Math.floor(count / 2)));
  return evenSizes(count, groups);
}

/**
 * Split a count into a number of groups whose sizes differ by at most 1, larger groups first.
 * @param {number} count
 * @param {number} groups
 * @returns {number[]}
 */
function evenSizes(count, groups) {
  return Array.from({ length: groups }, (_, index) => Math.floor(count / groups) + (index < count % groups ? 1 : 0));
}

/**
 * Plan where the Manor Wights go. They are always placed hidden.
 * - Day, cottage intact: random spots inside the Groundskeeper's Cottage.
 * - Day, cottage destroyed: groups of 2-4 in dark manor rooms, one group per room where possible.
 * - Night (Dinner on): patrol groups at a random subset of the patrol posts.
 * @param {object} options
 * @param {number} options.count               Wights remaining (1-MAX_WIGHTS).
 * @param {boolean} options.cottageDestroyed
 * @param {boolean} options.night
 * @param {ReturnType<typeof createRoller>} options.roller
 * @param {(key: string, data?: object) => void} options.warn
 * @returns {Array<{floor: string|null, label: string, pts: number[][], reason: string}>}
 */
export function planWightGroups({ count, cottageDestroyed, night, roller, warn }) {
  const key = `wight-${night ? "night" : "day"}-${cottageDestroyed ? "destroyed" : "intact"}-${count}`;
  if ( night ) {
    const sizes = nightGroupSizes(count);
    const posts = roller.shuffled(WIGHT_PATROL_POSTS, `${key}-posts`).slice(0, sizes.length);
    return sizes.map((size, index) => {
      const [floor, label, pts] = posts[index];
      return { floor, label, pts: pts.slice(0, size), reason: "Night patrol (hidden)" };
    });
  }
  if ( !cottageDestroyed ) {
    return [{
      floor: null, label: "R34. Groundskeeper's Cottage — inside",
      pts: roller.shuffled(COTTAGE_SPOTS, `${key}-cottage`).slice(0, count), reason: "Resting in the cottage (hidden)"
    }];
  }
  let sizes = [1];
  if ( count > 1 ) {
    const fewest = Math.ceil(count / 4);
    const most = Math.floor(count / 2);
    sizes = evenSizes(count, fewest + Math.floor(roller.roll(`${key}-groups`) * (most - fewest + 1)));
  }
  const rooms = WIGHT_SHELTERS.map(([floor, room, pts]) => ({ floor, room, left: [...pts], used: false }));
  const groups = [];
  sizes.forEach((size, index) => {
    let pool = rooms.filter(room => !room.used && (room.left.length >= size));
    if ( !pool.length ) pool = rooms.filter(room => room.left.length >= size);
    if ( !pool.length ) {
      warn("WightRoom", { size });
      return;
    }
    const room = pool[Math.floor(roller.roll(`${key}-room-${index}`) * pool.length)];
    room.used = true;
    const picked = room.left.map((pt, spot) => ({ pt, order: roller.roll(`${key}-spot-${index}-${spot}`) }))
      .sort((a, b) => a.order - b.order).slice(0, size).map(entry => entry.pt);
    room.left = room.left.filter(pt => !picked.includes(pt));
    groups.push({ floor: room.floor, label: room.room, pts: picked, reason: "Sheltering in the manor (hidden)" });
  });
  return groups;
}

/* -------------------------------------------- */
/*  Schedule                                    */
/* -------------------------------------------- */

/**
 * A scene-independent destination. `sceneName` and `levelName` are resolved to documents by the caller.
 * @typedef {object} ScheduleDestination
 * @property {string} realm      "Feyward", "Shadeward" or "Ruined".
 * @property {string} sceneName
 * @property {string} levelName
 * @property {string} floor      Same as levelName; kept for readability where floors matter.
 * @property {string} area       Short area name for the report.
 * @property {number} x
 * @property {number} y
 * @property {string} label
 */

/**
 * Build a destination from an AHD-style alias: "<Floor> (<Realm>)" for a manor floor, otherwise a scene name whose
 * level shares its name. The Dreaming Grove has a Ground level (the sprite village) and an Upper Platforms level.
 * @param {string} alias
 * @param {number} x
 * @param {number} y
 * @param {string} label
 * @returns {ScheduleDestination}
 */
export function destination(alias, x, y, label) {
  const realm = alias.includes("Feyward") ? "Feyward" : alias.includes("Ruined") ? "Ruined" : "Shadeward";
  const floor = alias.split(" (")[0];
  const isFloor = MANOR_FLOORS.includes(floor);
  const grove = alias.startsWith("The Dreaming Grove");
  const levelName = isFloor ? floor : grove ? (((x === 2800) && (y === 2600)) ? "Ground" : "Upper Platforms") : alias;
  return {
    realm, sceneName: isFloor ? `The ${realm} Manor` : alias, levelName, floor: levelName,
    area: grove ? "Dreaming Grove" : levelName, x, y, label
  };
}

/**
 * Plan every scheduled placement for a period. Pure: actors, tokens and scenes are resolved by the caller.
 * Statement order matters: each random draw is made the first time its key is used, so reordering changes which
 * saved numbers feed which decisions.
 * @param {object} options
 * @param {string} options.period   PERIODS id.
 * @param {{tymnas: string, form: string, blocked: boolean, wights: number, cottage: boolean}} options.story
 * @param {(name: string) => boolean} options.isAlive  Whether an NPC's actor exists with HP above 0.
 * @param {ReturnType<typeof createRoller>} options.roller
 * @param {boolean} options.sylvariaPresent  A Sylvaria token is already on a managed scene.
 * @returns {{placements: object[], statusRows: object[], warnings: Array<{key: string, data: object}>}}
 *   `placements` carry a destination plus name, slot, reason, and for wights `hidden` and `group`.
 *   `statusRows` are report rows for NPCs not placed; rows with `keepTokens` also mean that NPC's existing tokens in
 *   that realm stay where they are.
 */
export function planSchedule({ period, story, isAlive, roller, sylvariaPresent }) {
  const { chance, choose } = roller;
  const plan = new Map();
  const statusRows = [];
  const warnings = [];
  const warn = (key, data = {}) => {
    if ( !warnings.some(w => (w.key === key) && (JSON.stringify(w.data) === JSON.stringify(data))) ) {
      warnings.push({ key, data });
    }
  };
  const loc = (realm, floor, x, y, label) => destination(`${floor} (${realm})`, x, y, label);
  const S = (floor, x, y, label) => loc("Shadeward", floor, x, y, label);
  const F = (floor, x, y, label) => loc("Feyward", floor, x, y, label);
  const tree = (x = 4800, y = 4000) => destination("The Dreaming Grove (Feyward)", x, y, "F38. Dreaming Tree — upper platform");
  const put = (name, place, reason = "Scheduled", slot = "") => {
    if ( !isAlive(name) ) return;
    plan.set(`${name}|${place.realm}|${slot}`, { ...place, name, slot, reason });
  };
  const near = (name, host, dx, dy, reason) => {
    if ( !host ) return warn("MeetingHost", { name });
    put(name, { ...host, x: host.x + dx, y: host.y + dy }, reason);
  };
  const get = (name, realm = "Shadeward") => plan.get(`${name}|${realm}|`);
  const keep = (name, realm, reason) => statusRows.push({ npc: name, realm, status: "Kept", label: reason, keepTokens: true });

  const dawn = period === "Dawn";
  const morning = period === "Morning";
  const court = period === "Court";
  const lunch = period === "Lunch";
  const afternoon = period === "Afternoon";
  const dinner = period === "Dinner";
  const late = period === "Late evening";
  const night = period === "Night";

  // Base placements, followed by shared meeting decisions. One token per NPC per realm.
  put("Kryn", dinner ? S("First Floor", 8400, 3000, "S14. Dining Hall — dinner")
    : court ? S("Second Floor", 5800, 4000, "S20. Lord's Chambers — court")
      : lunch || late ? S("Second Floor", 5400, 3400, "S20. North balcony")
        : S("Second Floor", 3000, 3200, "S21. Master Bedroom — breakfast / desk / rest"));
  put("Vivesna", dinner ? S("First Floor", 8200, 3200, "S14. Dining Hall — dinner")
    : dawn || night ? S("Second Floor", 3000, 3800, "S21. Master Bedroom")
      : morning || court || lunch ? S("Attic", 4800, 5400, "S30. Solarium")
        : S("First Floor", 3000, 5200, "S07. Workshop — visiting Lyranth"));
  put("Lyranth", night && chance("lyranth-refuge", .25) ? S("Attic", 3200, 5400, "S28a. Sculptor's Refuge")
    : S("First Floor", 3200, 5200, "S07. Workshop"));
  const nightOutcome = night ? choose("vostolas-night-joint", [
    { kind: "office-alone", chance: 25 }, { kind: "office-vaxillus", chance: 25 },
    { kind: "quarters", chance: 25 }, { kind: "library", chance: 25 }
  ]).kind : null;
  put("Vostolas", dawn || morning || (nightOutcome === "library") ? S("First Floor", 4200, 8600, "S04. Library")
    : nightOutcome === "quarters" ? S("Attic", 8200, 4200, "S29. Archivist's Quarters")
      : S("First Floor", 3400, 6600, "S05. Vostolas's Office"),
  night ? nightOutcome === "office-vaxillus" ? "Office with Vaxillus (25%)" : nightOutcome === "office-alone"
    ? "Office alone (25%)" : nightOutcome === "quarters" ? "Resting in quarters (25%)" : "Library (25%)" : "Scheduled");
  if ( morning ) {
    put("Vivesna", chance("vivesna-morning-solarium", .5) ? S("Attic", 4800, 5400, "S30. Solarium — tending plants")
      : S("First Floor", 4800, 2800, "S11. Veranda — lounging"), "Morning: solarium / veranda, 50% each");
  }

  put("Usk", night || dawn ? S("Attic", 3800, 3800, "S27. Butler's Quarters")
    : court ? S("Second Floor", 5600, 4400, "S20. Lord's Chambers — briefing Kryn")
      : late ? S("Grounds", 5800, 7785, "S33. Northern Courtyard — patrol")
        : S("First Floor", 6600, 3600, "S12. Kitchen — meal service"));
  put("Vaxillus", dawn ? S("First Floor", 6800, 5400, "S13. Staff Room")
    : morning || court ? S("Second Floor", 8000, 8400, "S25. Vaxillus's Room")
      : lunch ? S("First Floor", 7200, 3600, "S12. Kitchen")
        : afternoon ? S("First Floor", 3600, 3000, "S09. Trophy Room")
          : dinner ? S("First Floor", 8600, 3400, "S14. Dining Hall — dinner")
            : S("Second Floor", 6800, 7000, "S24. Dance Hall Mezzanine"));
  if ( story.tymnas === TYMNAS_CHOICES.shadeward ) {
    put("Tymnas", dawn || morning || night || (story.blocked && court) || (story.blocked && lunch)
      ? S("Grounds", 3200, 5800, "S35. Groundskeeper's Cottage")
      : court || lunch ? S("Grounds", 8000, 6400, "S34. Grand Greenhouse")
        : S("Grounds", 7000, 5000, "Grounds — tending paths / walking"));
  } else {
    // AHD's biography gives no post-rescue routine; this is a deliberately modest adaptation.
    put("Tymnas", afternoon || late ? F("Grounds", 7000, 5000, "Feyward grounds — tending paths")
      : F("Grounds", 8000, 7000, "F34. Grand Greenhouse — freed Tymnas"), "Post-rescue adaptation");
  }
  const woodfellowVisit = F("First Floor", 3800, 8400, "F04. Library — visiting Woodfellow");
  const saediaMorning = [
    { d: woodfellowVisit, chance: 25 },
    { d: F("Grounds", 8200, 6400, "F34. Grand Greenhouse"), chance: 25 },
    { d: F("Grounds", 3000, 2800, "F36c. Glade of the Gladiators"), chance: 25 },
    { d: destination("The Dreaming Grove (Feyward)", 2800, 2600, "F37a. Sprite Village"), chance: 25 }
  ];
  put("Saedia", dawn || morning ? choose("saedia-tour", saediaMorning).d
    : court || lunch ? F("First Floor", 3200, 5200, "F07. Seneschal's Office")
      : afternoon ? woodfellowVisit
        : night ? tree(5200, 3800)
          : choose("saedia-evening", [
            { d: F("Grounds", 5400, 7200, "Grounds — mingling"), chance: 34 },
            { d: F("First Floor", 4600, 6800, "F06. Makeshift Theater"), chance: 33 },
            { d: F("Grounds", 8200, 6400, "F34. Grand Greenhouse"), chance: 33 }
          ]).d);
  if ( story.form === STORY_FORMS.elscieth ) {
    put("Chirneros", dawn || night ? F("Second Floor", 2800, 3400, "F21. Master Bedroom")
      : morning || dinner || late ? F("Grounds", 5200, 8800, "F33. Northern Courtyard — guard inspection")
        : court || lunch ? F("Grounds", 3000, 2800, "F36c. Glade of the Gladiators")
          : tree());
    put("Elscieth", afternoon ? tree(5200, 3800)
      : dawn || night ? F("Second Floor", 3400, 3600, "F21. Master Bedroom")
        : F("Second Floor", 5200, 3400, "F18. Lord's Chambers / balcony"),
    "Meals follow Chirneros; other activities are an adaptation");
  } else put("Chirneros", tree(), story.form === STORY_FORMS.slain ? "Mourning Sylvaria" : "Remains beside Sylvaria");

  // Midday lunch: one shared 50% decision, rather than incompatible independent rolls.
  if ( lunch ) {
    if ( chance("shared-lunch-balcony", .5) ) near("Vivesna", get("Kryn"), 400, 0, "Lunch with Kryn (shared 50% decision)");
    else near("Vaxillus", get("Vivesna"), 200, 400, "Lunch with Vivesna in the solarium");
  }
  if ( afternoon ) {
    const appointment = choose("afternoon-joint", [
      { kind: "food", chance: 40 }, { kind: "kryn", chance: 25 }, { kind: "work", chance: 35 }
    ]).kind;
    if ( appointment === "food" ) near("Vostolas", get("Lyranth"), -200, 200, "Brings food to Lyranth (40% total)");
    else if ( appointment === "kryn" ) near("Kryn", get("Vostolas"), 200, 0, "Visits Vostolas in his office (25% total)");
    if ( chance("usk-tymnas-afternoon", .4) && (story.tymnas === TYMNAS_CHOICES.shadeward) ) {
      put("Tymnas", S("Grounds", 3200, 5800, "S35. Groundskeeper's Cottage"), "Late lunch / tea with Usk");
      near("Usk", get("Tymnas"), -200, 200, "Visits Tymnas (40%); cottage after their conversation");
    } else {
      put("Vivesna", S("First Floor", 6600, 4200, "S12. Kitchen"), "Overseeing dinner preparations with Usk");
    }
  }
  // The visit only happens during court, so it does not override the shared lunch decision.
  if ( (court || lunch) && (story.tymnas === TYMNAS_CHOICES.shadeward) && !story.blocked
    && chance("vivesna-tymnas-visit", .4) ) {
    if ( court ) near("Vivesna", get("Tymnas"), 200, 0, "Visits Tymnas in the greenhouse (40%)");
  }
  if ( late ) {
    // One shared outcome gives exact total visit probabilities and keeps every host present.
    const evening = choose("evening-joint", [
      { kind: "chess", chance: 25 }, { kind: "wine", chance: 10 },
      { kind: "studio-visit", chance: 30 }, { kind: "studio-alone", chance: 35 }
    ]).kind;
    if ( (evening === "chess") || (evening === "studio-alone") ) near("Vivesna", get("Kryn"), 400, 0, "Balcony with Kryn (60% total)");
    if ( evening === "chess" ) {
      put("Vostolas", S("Attic", 8200, 4200, "S29. Archivist's Quarters"), "Chess with Lyranth (25% total)");
      near("Lyranth", get("Vostolas"), 400, 0, "Chess with Vostolas (25% total)");
    } else {
      put("Vostolas", choose("vostolas-evening-nonchess", [
        { d: S("First Floor", 3400, 6600, "S05. Vostolas's Office"), chance: 40 },
        { d: S("First Floor", 4200, 8600, "S04. Library"), chance: 35 }
      ]).d, "Evening: office 40%, library 35% of all evenings");
      if ( evening === "wine" ) {
        put("Vivesna", S("Attic", 4800, 5400, "S30. Solarium — wine with Lyranth"), "Wine with Lyranth (10% total)");
        near("Lyranth", get("Vivesna"), 200, 0, "Wine with Vivesna (10% total)");
      } else if ( evening === "studio-visit" ) {
        put("Vivesna", S("First Floor", 3000, 5200, "S07. Workshop"), "Visits Lyranth (30% total)");
        put("Lyranth", S("First Floor", 3200, 5200, "S07. Workshop"), "Hosting Vivesna (30% total)");
      } else put("Lyranth", S("First Floor", 3200, 5200, "S07. Workshop"), "Working alone (35% total)");
    }
    const balcony = choose("vaxillus-balcony", [
      { d: S("Second Floor", 2800, 5800, "S17. Western landing / balcony"), chance: 1 },
      { d: S("Second Floor", 5800, 8400, "S22. Foyer Balcony"), chance: 1 },
      { d: S("Second Floor", 6800, 7000, "S24. Dance Hall Mezzanine"), chance: 1 }
    ]).d;
    put("Vaxillus", balcony, "After-dinner balcony / target practice");
    if ( chance("usk-tymnas-evening", .25) && (story.tymnas === TYMNAS_CHOICES.shadeward) ) {
      put("Tymnas", S("Grounds", 3200, 5800, "S35. Groundskeeper's Cottage"), "Evening tea / beer with Usk");
      near("Usk", get("Tymnas"), -200, 200, "Evening visit to Tymnas (25%)");
    }
  }
  if ( dinner && chance("vaxillus-leaves-dinner", .6) ) {
    put("Vaxillus", S("Second Floor", 6800, 7000, "S24. Dance Hall Mezzanine"), "Left dinner early (60%)");
  }
  if ( night ) {
    if ( nightOutcome === "office-vaxillus" ) near("Vaxillus", get("Vostolas"), 0, -200, "Office visit with Vostolas (25% total)");
    else if ( chance("vaxillus-night-solo-shoot", 1 / 3) ) {
      put("Vaxillus", S("Second Floor", 6800, 7000, "S24. Dance Hall Mezzanine"), "Target practice (25% total)");
    }
    else put("Vaxillus", S("Grounds", 6400, 7000, "S33. Courtyard fountain — making bolts"), "Gathering / making crossbow bolts (50% total)");
  }
  if ( (story.form === STORY_FORMS.elscieth) && night ) {
    near("Chirneros", get("Elscieth", "Feyward"), -600, -200, "Dinner with Elscieth, then rest");
  }
  if ( story.blocked ) warn("TymnasAvoidsGreenhouse");
  warn("VisualCheck");
  // Saedia joins the household at night after redemption.
  if ( night ) {
    if ( story.form === STORY_FORMS.elscieth ) {
      const elscieth = get("Elscieth", "Feyward");
      const chirneros = get("Chirneros", "Feyward");
      if ( elscieth ) near("Saedia", elscieth, 200, 0, "With redeemed Elscieth and Chirneros");
      else if ( chirneros ) near("Saedia", chirneros, 800, 200, "Keeping Chirneros company");
    } else put("Saedia", tree(5200, 3800), "Near Chirneros on the upper Dreaming Tree platform");
  }
  // Feyward Usk follows Saedia by day and uses his own quarters at night.
  if ( night ) put("Usk", F("Attic", 3800, 4000, "F27. Butler's Quarters"));
  else near("Usk", get("Saedia", "Feyward"), 200, -200, "Following Saedia");
  const vaxillus = get("Vaxillus");
  const houndsNorthSouth = vaxillus?.label.startsWith("S14. Dining Hall") || ((vaxillus?.floor === "Second Floor")
    && (((vaxillus.x === 6800) && (vaxillus.y === 7000)) || ((vaxillus.x === 2800) && (vaxillus.y === 5800))));
  const houndOffsets = houndsNorthSouth ? [["1", 0, -200], ["2", 0, 200]] : [["1", 200, 200], ["2", -200, -200]];
  if ( vaxillus ) {
    for ( const [slot, dx, dy] of houndOffsets ) {
      put("Wretched Hound", { ...vaxillus, x: vaxillus.x + dx, y: vaxillus.y + dy }, "Accompanying Vaxillus", slot);
    }
  }

  // Manor Wights (Ruined realm), always placed hidden so the GM reveals them only when wanted.
  if ( story.wights > 0 ) {
    const groups = planWightGroups({
      count: story.wights, cottageDestroyed: story.cottage, night: WIGHT_NIGHT_PERIODS.includes(period), roller, warn
    });
    let slot = 0;
    groups.forEach((group, index) => {
      for ( const [x, y] of group.pts ) {
        const place = group.floor ? loc("Ruined", group.floor, x, y, group.label)
          : destination("Grounds (Ruined)", x, y, group.label);
        put("Manor Wight", { ...place, hidden: true, group: index + 1 }, group.reason, String(++slot));
      }
    });
  } else {
    statusRows.push({ npc: "Manor Wight", realm: "Ruined", status: "Not placed", label: "None remaining: existing wight tokens removed" });
  }

  // Keep existing Sylvaria placements where the selected form allows it.
  if ( story.form === STORY_FORMS.sylvaria ) {
    if ( sylvariaPresent ) keep("Sylvaria", "Feyward", "Existing dragon placement retained");
    else put("Sylvaria", tree(5200, 3800), "Restore selected dragon form");
  } else if ( story.form === STORY_FORMS.slain ) keep("Sylvaria", "Feyward", "Slain: existing remains left in place");
  // A dead Elscieth already has a "kept" row.
  if ( !get("Elscieth", "Feyward") && isAlive("Elscieth") ) {
    statusRows.push({
      npc: "Elscieth", realm: "Feyward", status: "Not placed",
      label: story.form === STORY_FORMS.slain ? "Not placed — Sylvaria is slain" : "Not placed — Sylvaria is the active form"
    });
  }
  if ( story.form === STORY_FORMS.elscieth ) {
    statusRows.push({ npc: "Sylvaria", realm: "Feyward", status: "Not placed", label: "Not placed — redeemed as Elscieth" });
  }
  return { placements: Array.from(plan.values()), statusRows, warnings };
}
