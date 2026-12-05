/**
 * Static data for the NPC scheduler: which actors it moves, when, and where. Coordinates are token top-left corners
 * on AHD's scenes (grid size 200). Location labels and reasons are schedule content shown in the preview and chat
 * report, written in the style of AHD's journal headings.
 */

/**
 * Version stamp included in every saved-choice cache key. Changing it discards the choices already saved for the
 * day. It matches the "AHD Scheduler" world macro this scheduler replaced, so its saved choices carry over.
 */
export const CACHE_FORMAT = "2026-12-04.1|3";

/**
 * Scheduled NPCs: scheduler name (also the token name it creates and matches) → AHD NPC actor name.
 * Only actors of type "npc" are matched, so Faction actors with the same names are never moved.
 * @type {Readonly<Record<string, string>>}
 */
export const SCHEDULER_NPCS = Object.freeze({
  "Usk": "Usk",
  "Kryn": "Kryn Corvinarus",
  "Vivesna": "Vivesna Corvinarus",
  "Lyranth": "Lyranth the Sculptor",
  "Tymnas": "Tymnas",
  "Vostolas": "Vostolas the Archivist",
  "Vaxillus": "Vaxillus Loumaal",
  "Chirneros": "Chirneros",
  "Elscieth": "Elscieth",
  "Saedia": "Saedia",
  "Wretched Hound": "Wretched Hound",
  "Sylvaria": "Sylvaria",
  "Manor Wight": "Manor Wight"
});

/** NPCs placed as creatures or groups rather than as story characters; HP 0 does not keep their old tokens. */
export const NON_CHARACTER_NPCS = Object.freeze(["Sylvaria", "Wretched Hound", "Manor Wight"]);

/**
 * Times of day. `id` is also part of the saved-choice cache key. Hours run from `start` up to `end`; Night runs past
 * midnight, so its end is given as 30 (6 AM the next day).
 * @type {ReadonlyArray<Readonly<{id: string, start: number, end: number}>>}
 */
export const PERIODS = Object.freeze([
  { id: "Dawn", start: 6, end: 8 },
  { id: "Morning", start: 8, end: 11 },
  { id: "Court", start: 11, end: 12 },
  { id: "Lunch", start: 12, end: 14 },
  { id: "Afternoon", start: 14, end: 18 },
  { id: "Dinner", start: 18, end: 20 },
  { id: "Late evening", start: 20, end: 22 },
  { id: "Night", start: 22, end: 30 }
].map(period => Object.freeze(period)));

/** Periods from sundown on, when the Manor Wights leave their shelter to patrol. */
export const WIGHT_NIGHT_PERIODS = Object.freeze(["Dinner", "Late evening", "Night"]);

/** The scenes the scheduler manages, by realm. In the Ruined realm only Manor Wight tokens are touched. */
export const REALM_SCENES = Object.freeze({
  Feyward: Object.freeze(["The Feyward Manor", "Grounds (Feyward)", "The Dreaming Grove (Feyward)"]),
  Shadeward: Object.freeze(["The Shadeward Manor", "Grounds (Shadeward)", "The Dreadful Grove (Shadeward)"]),
  Ruined: Object.freeze(["The Ruined Manor", "Grounds (Ruined)"])
});

/**
 * Realm order in the preview and chat report, matching the options dialog; "Both" holds rows that apply to every
 * realm.
 */
export const REPORT_REALMS = Object.freeze(["Ruined", "Feyward", "Shadeward", "Both"]);

/**
 * Scenes chosen by id because another AHD scene has the same name (the Environmental Vignettes copy of the Ruined
 * Manor). Adventure import preserves ids.
 */
export const SCENE_IDS = Object.freeze({ "The Ruined Manor": "zA8TGJrK0CHBM0VO" });

/** Manor scene levels; other destinations name a grounds or grove scene whose level shares the scene's name. */
export const MANOR_FLOORS = Object.freeze(["First Floor", "Second Floor", "Attic"]);

/** The scene whose world flag stores the scheduler's story state, saved choices, and undo backup. */
export const STATE_SCENE_NAME = "The Shadeward Manor";

/** Story states of the Shiftless Dead (the "Greenhouse Wraiths" option). */
export const WRAITH_STATES = Object.freeze({
  hidden: "hidden",
  alive: "alive",
  dead: "dead"
});

/** Elscieth / Sylvaria story forms. */
export const STORY_FORMS = Object.freeze({
  sylvaria: "sylvaria",
  elscieth: "elscieth",
  slain: "slain"
});

/** Tymnas's realm choices; "auto" keeps the saved realm, or Feyward once he has been seen there. */
export const TYMNAS_CHOICES = Object.freeze({
  auto: "auto",
  shadeward: "Shadeward",
  feyward: "Feyward"
});

/** Most Manor Wights the scheduler places (AHD's Groundskeeper's Cottage houses ten). */
export const MAX_WIGHTS = 10;

/**
 * Most tokens of one NPC expected in one realm; more are reported so the GM can remove stray copies.
 * NPCs not listed allow one.
 */
export const MAX_TOKENS_PER_REALM = Object.freeze({ "Wretched Hound": 2, "Manor Wight": MAX_WIGHTS });

/**
 * The Shiftless Dead: a wraith, specter, shadow and 3-4 shadow servants at each of three locations. They are matched
 * as hostile tokens with one of these names inside an area; the household's own shadow servants are neutral.
 * `x` and `y` are [min, max) ranges for the token's top-left corner.
 */
export const SHIFTLESS_DEAD_AREAS = Object.freeze([
  { scene: "The Shadeward Manor", level: "Second Floor", label: "S19b. Northeast Guest Room", x: [8000, 9200], y: [2600, 3600] },
  { scene: "The Shadeward Manor", level: "Attic", label: "S27. Butler's Quarters", x: [2800, 4400], y: [3200, 4600] },
  { scene: "Grounds (Shadeward)", level: "Grounds (Shadeward)", label: "S34. The Grand Greenhouse", x: [7400, 9400], y: [5200, 6800] }
].map(area => Object.freeze(area)));

/** Token names belonging to the Shiftless Dead encounters. */
export const SHIFTLESS_DEAD_NAME_PATTERN = /wraith|specter|spectre|shadow/i;

/** Spots inside the Groundskeeper's Cottage (Grounds (Ruined)), against its interior walls. */
export const COTTAGE_SPOTS = Object.freeze([[2600, 6000], [2600, 5000], [3400, 5000], [2600, 5600], [4000, 5600],
  [4000, 6000], [3600, 6000], [3600, 5800], [3400, 5600], [4000, 5000]]);

/**
 * Night patrol posts in the Ruined realm: [manor floor, or null for Grounds (Ruined); label; spots]. Each post has
 * room for the largest night group (see `nightGroupSizes`); spots were checked against walls.
 */
export const WIGHT_PATROL_POSTS = Object.freeze([
  [null, "Fountain — center of the grounds", [[5600, 7600], [5800, 7600], [6000, 7600], [6200, 7600]]],
  ["First Floor", "R03. Hallways — central intersection", [[5600, 5800], [5600, 6000], [6200, 5800], [6200, 6000]]],
  ["First Floor", "R01. Entryway — outside the front door", [[5800, 8800], [6000, 8800], [5600, 8800], [6200, 8800]]],
  ["Second Floor", "R16e. Eastern Hallway", [[7000, 5800], [7200, 5800], [7000, 6000], [7200, 6000]]]
]);

/** Closet spots shared by the first- and second-floor Right Closets. */
const CLOSET_SPOTS = [[6200, 6200], [6400, 6200], [6600, 6200], [6200, 6400], [6400, 6400], [6600, 6400]];

/** Dark Ruined Manor rooms where wights shelter by day once their cottage is destroyed: [floor, room, spots]. */
export const WIGHT_SHELTERS = Object.freeze([
  ["First Floor", "Right Closet", CLOSET_SPOTS],
  ["First Floor", "Storage Room", [[4400, 6400], [4600, 6400], [4800, 6400], [4400, 6600], [4600, 6600], [4800, 6600]]],
  ["First Floor", "Left Secret Passage", [[5000, 7200], [5000, 7400]]],
  ["First Floor", "Right Secret Passage", [[6800, 6600], [6800, 6800], [6800, 7000], [6800, 7200]]],
  ["First Floor", "Staff Closet", [[7400, 5400], [7600, 5400], [7400, 5600], [7600, 5600]]],
  ["Second Floor", "Right Closet", CLOSET_SPOTS],
  ["Second Floor", "Lord's Bathroom", [[6600, 4600], [6800, 4600], [7000, 4600]]]
]);
