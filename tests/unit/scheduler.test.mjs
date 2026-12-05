import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CACHE_FORMAT, COTTAGE_SPOTS, MAX_WIGHTS, PERIODS, SCHEDULER_NPCS, SHIFTLESS_DEAD_AREAS, STORY_FORMS, TYMNAS_CHOICES,
  WIGHT_NIGHT_PERIODS, WIGHT_PATROL_POSTS, WIGHT_SHELTERS, WRAITH_STATES
} from "../../scripts/data/schedule.mjs";
import {
  clampWightCount, createRoller, dayKey, defaultForm, destination, findShiftlessDeadArea, formatHour12, hourOfDay,
  nightGroupSizes, periodForHour, planSchedule, planWightGroups, readCacheEntries, resolveTymnasRealm,
  scheduleCacheKey, shiftlessDeadHidden
} from "../../scripts/logic/scheduler.mjs";

/** Seeds tried for every randomized check. */
const SEEDS = [1, 2, 3, 42, 1234, 99999];

/** Hostile token disposition (CONST.TOKEN_DISPOSITIONS.HOSTILE). */
const HOSTILE = -1;

/** Neutral token disposition (CONST.TOKEN_DISPOSITIONS.NEUTRAL). */
const NEUTRAL = 0;

/** Story characters scheduled in the Shadeward realm whenever they are alive, in every period and story state. */
const SHADEWARD_RESIDENTS = ["Kryn", "Vivesna", "Lyranth", "Vostolas", "Usk", "Vaxillus"];

/**
 * A deterministic source of numbers in [0, 1) (mulberry32).
 * @param {number} seed
 * @returns {() => number}
 */
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A random source that fails the test if it is called; used to prove saved choices are replayed.
 * @returns {number}
 */
function noFreshDraws() {
  throw new Error("Unexpected fresh random draw");
}

/**
 * Every story state the dialog can produce, with all wights present and the cottage intact unless given.
 * @param {object} [overrides]
 * @returns {object[]}
 */
function allStories(overrides = {}) {
  const stories = [];
  for ( const tymnas of [TYMNAS_CHOICES.shadeward, TYMNAS_CHOICES.feyward] ) {
    for ( const form of Object.values(STORY_FORMS) ) {
      for ( const blocked of [false, true] ) {
        stories.push({ tymnas, form, blocked, wights: MAX_WIGHTS, cottage: false, ...overrides });
      }
    }
  }
  return stories;
}

/**
 * Plan a schedule with a seeded roller.
 * @param {object} options
 * @param {string} options.period
 * @param {object} options.story
 * @param {number} [options.seed]
 * @param {string[]} [options.dead]   NPC names whose actors are dead.
 * @param {boolean} [options.sylvariaPresent]
 * @returns {ReturnType<typeof planSchedule> & {decisions: Record<string, number>}}
 */
function plan({ period, story, seed = 1, dead = [], sylvariaPresent = false }) {
  const roller = createRoller({}, seededRandom(seed));
  const result = planSchedule({ period, story, isAlive: name => !dead.includes(name), roller, sylvariaPresent });
  return { ...result, decisions: roller.decisions };
}

/**
 * Placements of one NPC.
 * @param {object[]} placements
 * @param {string} name
 * @param {string} [realm]
 * @returns {object[]}
 */
function placementsOf(placements, name, realm) {
  return placements.filter(place => (place.name === name) && (!realm || (place.realm === realm)));
}

/**
 * A "floor|x|y" key for spot uniqueness checks.
 * @param {string|null} floor
 * @param {number[]} point
 * @returns {string}
 */
function spotKey(floor, [x, y]) {
  return `${floor}|${x}|${y}`;
}

/* -------------------------------------------- */

describe("schedule data", () => {
  it("periods cover the day without gaps, starting at Dawn", () => {
    assert.equal(PERIODS[0].id, "Dawn");
    for ( let index = 1; index < PERIODS.length; index++ ) {
      assert.equal(PERIODS[index].start, PERIODS[index - 1].end, `${PERIODS[index].id} starts where the previous ends`);
    }
    assert.equal(PERIODS.at(-1).end - PERIODS[0].start, 24);
  });

  it("wight night periods are real periods", () => {
    const ids = PERIODS.map(period => period.id);
    for ( const id of WIGHT_NIGHT_PERIODS ) assert.ok(ids.includes(id), id);
  });

  it("the cottage has a distinct spot for every wight", () => {
    assert.equal(COTTAGE_SPOTS.length, MAX_WIGHTS);
    assert.equal(new Set(COTTAGE_SPOTS.map(spot => spotKey(null, spot))).size, COTTAGE_SPOTS.length);
  });

  it("every patrol post holds the largest night group on distinct spots", () => {
    const largest = Math.max(...Array.from({ length: MAX_WIGHTS }, (_, index) => Math.max(...nightGroupSizes(index + 1))));
    for ( const [floor, label, spots] of WIGHT_PATROL_POSTS ) {
      assert.ok(spots.length >= largest, `${label} has ${spots.length} spots`);
      assert.equal(new Set(spots.map(spot => spotKey(floor, spot))).size, spots.length, `${label} spots are distinct`);
    }
  });

  it("patrol posts and shelters use only manor floors or the grounds", () => {
    for ( const [floor] of [...WIGHT_PATROL_POSTS, ...WIGHT_SHELTERS] ) {
      assert.ok([null, "First Floor", "Second Floor", "Attic"].includes(floor), String(floor));
    }
  });

  it("Shiftless Dead areas have ordered bounds", () => {
    for ( const area of SHIFTLESS_DEAD_AREAS ) {
      assert.ok(area.x[0] < area.x[1], `${area.label} x`);
      assert.ok(area.y[0] < area.y[1], `${area.label} y`);
    }
  });
});

/* -------------------------------------------- */

describe("time", () => {
  it("hourOfDay prefers calendar components", () => {
    assert.equal(hourOfDay({ hour: 13 }, 0), 13);
  });

  it("hourOfDay falls back to world time, wrapping negative values", () => {
    assert.equal(hourOfDay(undefined, (2 * 86400) + (7 * 3600) + 59), 7);
    assert.equal(hourOfDay({}, -3600), 23);
    assert.ok(Number.isNaN(hourOfDay(undefined, undefined)));
  });

  it("periodForHour matches period boundaries and wraps Night past midnight", () => {
    const expected = {
      0: "Night", 5: "Night", 6: "Dawn", 7: "Dawn", 8: "Morning", 10: "Morning", 11: "Court", 12: "Lunch",
      13: "Lunch", 14: "Afternoon", 17: "Afternoon", 18: "Dinner", 19: "Dinner", 20: "Late evening",
      21: "Late evening", 22: "Night", 23: "Night"
    };
    for ( const [hour, period] of Object.entries(expected) ) assert.equal(periodForHour(Number(hour)), period, hour);
    assert.equal(periodForHour(NaN), null);
  });

  it("formatHour12 formats noon, midnight and hours past 24", () => {
    assert.equal(formatHour12(0), "12:00 AM");
    assert.equal(formatHour12(6), "6:00 AM");
    assert.equal(formatHour12(12), "12:00 PM");
    assert.equal(formatHour12(13), "1:00 PM");
    assert.equal(formatHour12(30), "6:00 AM");
  });

  it("dayKey uses the calendar date, or the day number without one", () => {
    assert.equal(dayKey({ year: 1492, month: 3, dayOfMonth: 7 }, 0), "1492-3-7");
    assert.equal(dayKey({ year: 1492 }, (3 * 86400) + 5), 3);
    assert.equal(dayKey(undefined, 86399), 0);
  });
});

/* -------------------------------------------- */

describe("saved choices", () => {
  const story = { tymnas: "Shadeward", form: STORY_FORMS.sylvaria, blocked: false };

  it("scheduleCacheKey ignores wight count and cottage state", () => {
    const base = scheduleCacheKey({ day: 3, period: "Dawn", story });
    assert.ok(base.startsWith(`${CACHE_FORMAT}|3|Dawn|`));
    assert.equal(scheduleCacheKey({ day: 3, period: "Dawn", story: { ...story, wights: 4, cottage: true } }), base);
  });

  it("scheduleCacheKey changes with day, period and story", () => {
    const base = scheduleCacheKey({ day: 3, period: "Dawn", story });
    assert.notEqual(scheduleCacheKey({ day: 4, period: "Dawn", story }), base);
    assert.notEqual(scheduleCacheKey({ day: 3, period: "Night", story }), base);
    assert.notEqual(scheduleCacheKey({ day: 3, period: "Dawn", story: { ...story, blocked: true } }), base);
  });

  it("readCacheEntries returns nothing for another day", () => {
    assert.deepEqual(readCacheEntries({ day: 2, entries: [{ key: "a", decisions: { x: 0.5 } }] }, 3), []);
    assert.deepEqual(readCacheEntries(null, 3), []);
  });

  it("readCacheEntries returns copies of array entries", () => {
    const cache = { day: 3, entries: [{ key: "a", decisions: { x: 0.5 } }] };
    const entries = readCacheEntries(cache, 3);
    assert.deepEqual(entries, cache.entries);
    entries[0].decisions.x = 0.9;
    assert.equal(cache.entries[0].decisions.x, 0.5);
  });

  it("readCacheEntries flattens keys that Foundry expanded at dots", () => {
    const cache = { day: 3, entries: { "2026-12-04": { "1|3|3|Dawn": { "saedia-tour": 0.25, "lyranth-refuge": 0.5 } } } };
    assert.deepEqual(readCacheEntries(cache, 3), [
      { key: "2026-12-04.1|3|3|Dawn", decisions: { "saedia-tour": 0.25, "lyranth-refuge": 0.5 } }
    ]);
  });
});

/* -------------------------------------------- */

describe("createRoller", () => {
  it("draws each key once and reuses it", () => {
    let calls = 0;
    const roller = createRoller({}, () => ++calls / 10);
    assert.equal(roller.roll("a"), 0.1);
    assert.equal(roller.roll("a"), 0.1);
    assert.equal(roller.roll("b"), 0.2);
    assert.deepEqual(roller.decisions, { a: 0.1, b: 0.2 });
  });

  it("replays saved draws without new random numbers", () => {
    const roller = createRoller({ a: 0.7 }, noFreshDraws);
    assert.equal(roller.chance("a", 0.5), false);
    assert.equal(roller.chance("a", 0.8), true);
  });

  it("choose weights options and skips zero-chance options", () => {
    const options = [{ id: "first", chance: 1 }, { id: "never", chance: 0 }, { id: "last", chance: 1 }];
    assert.equal(createRoller({ k: 0.2 }).choose("k", options).id, "first");
    assert.equal(createRoller({ k: 0.6 }).choose("k", options).id, "last");
    assert.equal(createRoller({ k: 0 }).choose("k", [{ id: "a" }, { id: "b" }]).id, "a");
  });

  it("shuffled returns a deterministic permutation", () => {
    const list = [1, 2, 3, 4, 5];
    const first = createRoller({}, seededRandom(7));
    const shuffled = first.shuffled(list, "s");
    assert.deepEqual([...shuffled].sort(), list);
    assert.deepEqual(createRoller(first.decisions, noFreshDraws).shuffled(list, "s"), shuffled);
    assert.deepEqual(list, [1, 2, 3, 4, 5]);
  });
});

/* -------------------------------------------- */

describe("story state", () => {
  it("defaultForm prefers the saved form", () => {
    assert.equal(defaultForm({ savedForm: STORY_FORMS.slain, sylvariaPresent: false, elsciethPresent: true }), STORY_FORMS.slain);
  });

  it("defaultForm reads Sylvaria's token and HP, then Elscieth's token", () => {
    assert.equal(defaultForm({ sylvariaPresent: true, sylvariaHp: 0, elsciethPresent: false }), STORY_FORMS.slain);
    assert.equal(defaultForm({ sylvariaPresent: true, sylvariaHp: 300, elsciethPresent: true }), STORY_FORMS.sylvaria);
    assert.equal(defaultForm({ sylvariaPresent: false, elsciethPresent: true }), STORY_FORMS.elscieth);
    assert.equal(defaultForm({ sylvariaPresent: false, elsciethPresent: false }), STORY_FORMS.sylvaria);
  });

  it("resolveTymnasRealm honours explicit choices, then tokens, then the saved realm", () => {
    assert.equal(resolveTymnasRealm(TYMNAS_CHOICES.shadeward, true, "Feyward"), "Shadeward");
    assert.equal(resolveTymnasRealm(TYMNAS_CHOICES.feyward, false, "Shadeward"), "Feyward");
    assert.equal(resolveTymnasRealm(TYMNAS_CHOICES.auto, true, "Shadeward"), "Feyward");
    assert.equal(resolveTymnasRealm(TYMNAS_CHOICES.auto, false, "Feyward"), "Feyward");
    assert.equal(resolveTymnasRealm(TYMNAS_CHOICES.auto, false, undefined), "Shadeward");
  });

  it("clampWightCount rounds and clamps, treating junk as zero", () => {
    assert.equal(clampWightCount("3.6"), 4);
    assert.equal(clampWightCount(-2), 0);
    assert.equal(clampWightCount(99), MAX_WIGHTS);
    assert.equal(clampWightCount("abc"), 0);
    assert.equal(clampWightCount(null), 0);
  });

  it("shiftlessDeadHidden hides, shows, or leaves tokens alone", () => {
    assert.equal(shiftlessDeadHidden(WRAITH_STATES.hidden), true);
    assert.equal(shiftlessDeadHidden(WRAITH_STATES.alive), false);
    assert.equal(shiftlessDeadHidden(WRAITH_STATES.dead), null);
  });
});

/* -------------------------------------------- */

describe("findShiftlessDeadArea", () => {
  const greenhouse = SHIFTLESS_DEAD_AREAS.find(area => area.label.startsWith("S34"));
  const inside = { sceneName: greenhouse.scene, levelName: greenhouse.level, x: greenhouse.x[0], y: greenhouse.y[0] };

  it("matches hostile wraiths, specters and shadows inside an area", () => {
    for ( const name of ["Wraith", "Specter", "Shadow", "Shadow Servant"] ) {
      assert.equal(findShiftlessDeadArea({ ...inside, name, disposition: HOSTILE }), greenhouse, name);
    }
  });

  it("ignores neutral household shadow servants and other creatures", () => {
    assert.equal(findShiftlessDeadArea({ ...inside, name: "Shadow Servant", disposition: NEUTRAL }), null);
    assert.equal(findShiftlessDeadArea({ ...inside, name: "Manor Wight", disposition: HOSTILE }), null);
  });

  it("treats area maxima as exclusive and requires the right scene and level", () => {
    const token = { ...inside, name: "Wraith", disposition: HOSTILE };
    assert.equal(findShiftlessDeadArea({ ...token, x: greenhouse.x[1] }), null);
    assert.equal(findShiftlessDeadArea({ ...token, y: greenhouse.y[1] }), null);
    assert.equal(findShiftlessDeadArea({ ...token, sceneName: "Grounds (Feyward)" }), null);
    assert.equal(findShiftlessDeadArea({ ...token, levelName: "Attic" }), null);
  });
});

/* -------------------------------------------- */

describe("Manor Wights", () => {
  it("nightGroupSizes makes as many pairs as there are posts for", () => {
    const expected = [[1], [2], [3], [2, 2], [3, 2], [2, 2, 2], [3, 2, 2], [2, 2, 2, 2], [3, 2, 2, 2], [3, 3, 2, 2]];
    expected.forEach((sizes, index) => assert.deepEqual(nightGroupSizes(index + 1), sizes, `${index + 1} wights`));
  });

  for ( const seed of SEEDS ) {
    for ( let count = 1; count <= MAX_WIGHTS; count++ ) {
      it(`places ${count} wight(s) on distinct spots (seed ${seed})`, () => {
        for ( const night of [false, true] ) {
          for ( const cottageDestroyed of [false, true] ) {
            const warnings = [];
            const groups = planWightGroups({
              count, cottageDestroyed, night, roller: createRoller({}, seededRandom(seed)), warn: key => warnings.push(key)
            });
            const context = `night=${night} destroyed=${cottageDestroyed}`;
            assert.deepEqual(warnings, [], context);
            const spots = groups.flatMap(group => group.pts.map(point => spotKey(group.floor, point)));
            assert.equal(spots.length, count, context);
            assert.equal(new Set(spots).size, count, `${context} distinct`);
            if ( night ) {
              assert.deepEqual(groups.map(group => group.pts.length), nightGroupSizes(count), context);
              assert.equal(new Set(groups.map(group => group.label)).size, groups.length, `${context} distinct posts`);
            } else if ( !cottageDestroyed ) {
              assert.equal(groups.length, 1, context);
              assert.equal(groups[0].floor, null, context);
              for ( const point of groups[0].pts ) assert.ok(COTTAGE_SPOTS.includes(point), context);
            } else if ( count > 1 ) {
              for ( const group of groups ) assert.ok((group.pts.length >= 2) && (group.pts.length <= 4), context);
            }
          }
        }
      });
    }
  }

  it("replays the same wight groups from saved draws", () => {
    const options = { count: 7, cottageDestroyed: true, night: false, warn: () => {} };
    const first = createRoller({}, seededRandom(5));
    const groups = planWightGroups({ ...options, roller: first });
    assert.deepEqual(planWightGroups({ ...options, roller: createRoller(first.decisions, noFreshDraws) }), groups);
  });
});

/* -------------------------------------------- */

describe("destination", () => {
  it("maps a manor floor alias to its realm's manor scene", () => {
    assert.deepEqual(destination("Attic (Feyward)", 1, 2, "label"), {
      realm: "Feyward", sceneName: "The Feyward Manor", levelName: "Attic", floor: "Attic", area: "Attic", x: 1, y: 2,
      label: "label"
    });
    assert.equal(destination("First Floor (Ruined)", 0, 0, "").sceneName, "The Ruined Manor");
  });

  it("maps a grounds alias to the scene of the same name", () => {
    const place = destination("Grounds (Shadeward)", 0, 0, "");
    assert.equal(place.realm, "Shadeward");
    assert.equal(place.sceneName, "Grounds (Shadeward)");
    assert.equal(place.levelName, "Grounds (Shadeward)");
  });

  it("puts the sprite village on the Dreaming Grove's Ground level and the tree on its Upper Platforms", () => {
    assert.equal(destination("The Dreaming Grove (Feyward)", 2800, 2600, "").levelName, "Ground");
    assert.equal(destination("The Dreaming Grove (Feyward)", 4800, 4000, "").levelName, "Upper Platforms");
    assert.equal(destination("The Dreaming Grove (Feyward)", 4800, 4000, "").area, "Dreaming Grove");
  });
});

/* -------------------------------------------- */

describe("planSchedule", () => {
  for ( const { id: period } of PERIODS ) {
    it(`places every living NPC once per realm (${period})`, () => {
      for ( const seed of SEEDS ) {
        for ( const story of allStories() ) {
          const { placements, warnings } = plan({ period, story, seed });
          const context = `${period} seed=${seed} ${JSON.stringify(story)}`;
          const keys = placements.map(place => `${place.name}|${place.realm}|${place.slot}`);
          assert.equal(new Set(keys).size, keys.length, context);
          for ( const name of SHADEWARD_RESIDENTS ) {
            assert.equal(placementsOf(placements, name, "Shadeward").length, 1, `${context} ${name}`);
          }
          assert.equal(placementsOf(placements, "Usk", "Feyward").length, 1, `${context} Feyward Usk`);
          assert.equal(placementsOf(placements, "Saedia", "Feyward").length, 1, `${context} Saedia`);
          assert.equal(placementsOf(placements, "Chirneros", "Feyward").length, 1, `${context} Chirneros`);
          assert.equal(placementsOf(placements, "Tymnas").length, 1, `${context} Tymnas`);
          assert.equal(placementsOf(placements, "Tymnas")[0].realm, story.tymnas, `${context} Tymnas realm`);
          assert.equal(placementsOf(placements, "Wretched Hound").length, 2, `${context} hounds`);
          assert.equal(placementsOf(placements, "Elscieth").length, story.form === STORY_FORMS.elscieth ? 1 : 0, context);
          assert.equal(placementsOf(placements, "Manor Wight", "Ruined").length, MAX_WIGHTS, `${context} wights`);
          for ( const wight of placementsOf(placements, "Manor Wight") ) assert.equal(wight.hidden, true, context);
          assert.ok(!warnings.some(warning => warning.key === "MeetingHost"), `${context} ${JSON.stringify(warnings)}`);
          assert.ok(warnings.some(warning => warning.key === "VisualCheck"), context);
          assert.equal(warnings.some(warning => warning.key === "TymnasAvoidsGreenhouse"), story.blocked, context);
        }
      }
    });
  }

  it("keeps Tymnas out of the greenhouse when it is blocked", () => {
    for ( const period of ["Court", "Lunch"] ) {
      for ( const seed of SEEDS ) {
        const story = { tymnas: "Shadeward", form: STORY_FORMS.sylvaria, blocked: true, wights: 0, cottage: false };
        const { placements } = plan({ period, story, seed });
        const tymnas = placementsOf(placements, "Tymnas")[0];
        assert.ok(!tymnas.label.includes("Greenhouse"), `${period} ${tymnas.label}`);
        const vivesna = placementsOf(placements, "Vivesna", "Shadeward")[0];
        assert.ok(!vivesna.reason.includes("Visits Tymnas"), `${period} ${vivesna.reason}`);
      }
    }
  });

  it("places hounds beside Vaxillus", () => {
    for ( const { id: period } of PERIODS ) {
      const story = { tymnas: "Shadeward", form: STORY_FORMS.sylvaria, blocked: false, wights: 0, cottage: false };
      const { placements } = plan({ period, story });
      const vaxillus = placementsOf(placements, "Vaxillus")[0];
      for ( const hound of placementsOf(placements, "Wretched Hound") ) {
        assert.equal(hound.sceneName, vaxillus.sceneName, period);
        assert.equal(hound.levelName, vaxillus.levelName, period);
        assert.equal(Math.abs(hound.x - vaxillus.x) + Math.abs(hound.y - vaxillus.y) > 0, true, period);
      }
    }
  });

  it("does not place dead NPCs, and warns when a meeting host is missing", () => {
    const story = { tymnas: "Shadeward", form: STORY_FORMS.elscieth, blocked: false, wights: 0, cottage: false };
    const { placements, warnings } = plan({ period: "Night", story, dead: ["Elscieth", "Vaxillus"] });
    assert.equal(placementsOf(placements, "Elscieth").length, 0);
    assert.equal(placementsOf(placements, "Vaxillus").length, 0);
    assert.equal(placementsOf(placements, "Wretched Hound").length, 0);
    assert.ok(warnings.some(warning => (warning.key === "MeetingHost") && (warning.data.name === "Chirneros")));
    assert.equal(placementsOf(placements, "Saedia").length, 1, "Saedia falls back to Chirneros");
  });

  it("reports no wights, and keeps or restores Sylvaria by form", () => {
    const base = { tymnas: "Shadeward", blocked: false, wights: 0, cottage: false };
    const sylvaria = plan({ period: "Dawn", story: { ...base, form: STORY_FORMS.sylvaria }, sylvariaPresent: true });
    assert.ok(sylvaria.statusRows.some(row => (row.npc === "Manor Wight") && (row.status === "Not placed")));
    assert.ok(sylvaria.statusRows.some(row => (row.npc === "Sylvaria") && row.keepTokens));
    assert.equal(placementsOf(sylvaria.placements, "Sylvaria").length, 0);
    const restored = plan({ period: "Dawn", story: { ...base, form: STORY_FORMS.sylvaria } });
    assert.equal(placementsOf(restored.placements, "Sylvaria")[0].levelName, "Upper Platforms");
    const slain = plan({ period: "Dawn", story: { ...base, form: STORY_FORMS.slain } });
    assert.ok(slain.statusRows.some(row => (row.npc === "Sylvaria") && row.keepTokens));
    const redeemed = plan({ period: "Dawn", story: { ...base, form: STORY_FORMS.elscieth } });
    assert.ok(redeemed.statusRows.some(row => (row.npc === "Sylvaria") && !row.keepTokens));
  });

  it("only places NPCs the scheduler knows", () => {
    const known = Object.keys(SCHEDULER_NPCS);
    for ( const { id: period } of PERIODS ) {
      for ( const story of allStories() ) {
        for ( const place of plan({ period, story }).placements ) assert.ok(known.includes(place.name), place.name);
      }
    }
  });

  it("replays a saved plan exactly, without new random draws", () => {
    for ( const { id: period } of PERIODS ) {
      for ( const story of allStories({ cottage: true }) ) {
        const first = plan({ period, story, seed: 11 });
        const replay = planSchedule({
          period, story, isAlive: () => true, roller: createRoller(structuredClone(first.decisions), noFreshDraws),
          sylvariaPresent: false
        });
        assert.deepEqual(replay.placements, first.placements, period);
      }
    }
  });

  it("changing the wight count does not reroll the household", () => {
    const story = { tymnas: "Shadeward", form: STORY_FORMS.sylvaria, blocked: false, cottage: false };
    const withoutWights = plan({ period: "Late evening", story: { ...story, wights: 0 }, seed: 3 });
    const replay = planSchedule({
      period: "Late evening", story: { ...story, wights: 4 }, isAlive: () => true,
      roller: createRoller(structuredClone(withoutWights.decisions), seededRandom(8)), sylvariaPresent: false
    });
    const household = places => places.filter(place => place.name !== "Manor Wight");
    assert.deepEqual(household(replay.placements), household(withoutWights.placements));
  });
});
