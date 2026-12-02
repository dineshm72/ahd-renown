import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { levelProgress, MilestoneIndex } from "../../scripts/logic/milestones.mjs";

const JOURNAL = "journal000000001";
const PAGE = "page000000000001";
const OTHER_PAGE = "page000000000002";

/**
 * Build a milestone with defaults for the fields a test does not care about.
 * @param {object} data
 * @returns {object}
 */
function milestone(data) {
  return { completedBy: [], onlyThroughOutcomes: false, locations: [], ...data };
}

const MILESTONES = [
  milestone({
    id: "quest", number: 1, completedBy: ["quest-win", "quest-kill"], onlyThroughOutcomes: true,
    locations: [{ journalId: JOURNAL, pageId: PAGE, index: 1 }]
  }),
  milestone({
    id: "event", number: 2, completedBy: ["event-win"],
    locations: [{ journalId: JOURNAL, pageId: PAGE, index: 0 }]
  }),
  milestone({ id: "sylvaria", number: 3, completedBy: ["sylvaria-win"], excludes: ["kryn"] }),
  milestone({ id: "kryn", number: 4, completedBy: ["kryn-win"] }),
  milestone({ id: "manual-only", number: 5, locations: [{ journalId: JOURNAL, pageId: OTHER_PAGE, index: 0 }] })
];

const index = new MilestoneIndex(MILESTONES);

/**
 * @param {object} [state]
 * @param {string[]} [state.applied]
 * @param {string[]} [state.manual]
 * @param {Record<string, string>} [state.blocked]  Outcome id to the id of the outcome blocking it.
 * @returns {object}
 */
function state({ applied=[], manual=[], blocked={} }={}) {
  return {
    appliedEntryIds: new Set(applied),
    manualIds: new Set(manual),
    findEntryBlocker: entryId => (blocked[entryId] ? { id: blocked[entryId] } : null)
  };
}

describe("MilestoneIndex", () => {
  it("rejects duplicate ids and numbers and unknown exclusions", () => {
    assert.throws(() => new MilestoneIndex([milestone({ id: "a", number: 1 }), milestone({ id: "a", number: 2 })]), /Duplicate milestone id/);
    assert.throws(() => new MilestoneIndex([milestone({ id: "a", number: 1 }), milestone({ id: "b", number: 1 })]), /Duplicate milestone number/);
    assert.throws(() => new MilestoneIndex([milestone({ id: "a", number: 1, excludes: ["missing"] })]), /unknown milestone/);
  });

  it("lists milestones in number order and finds them by number", () => {
    assert.deepEqual(index.all.map(item => item.number), [1, 2, 3, 4, 5]);
    assert.equal(index.byNumber(4).id, "kryn");
  });

  it("lists a page's milestone paragraphs in page order, matching journal and page", () => {
    assert.deepEqual(index.forLocation(JOURNAL, PAGE).map(({ milestone: item }) => item.id), ["event", "quest"]);
    assert.deepEqual(index.forLocation("otherJournal0001", PAGE), []);
  });

  it("finds the milestones an outcome completes", () => {
    assert.deepEqual(index.completedByEntry("quest-kill").map(item => item.id), ["quest"]);
    assert.deepEqual(index.completedByEntry("unrelated"), []);
  });

  it("completes a milestone through any of its outcomes", () => {
    const status = index.status(index.get("quest"), state({ applied: ["quest-kill"] }));
    assert.equal(status.completed, true);
    assert.equal(status.manual, false);
    assert.deepEqual(status.linkedEntryIds, ["quest-kill"]);
  });

  it("completes a milestone marked manually, with or without outcomes", () => {
    assert.equal(index.status(index.get("manual-only"), state({ manual: ["manual-only"] })).completed, true);
    const both = index.status(index.get("quest"), state({ applied: ["quest-win"], manual: ["quest"] }));
    assert.equal(both.completed, true);
    assert.equal(both.manual, true);
  });

  it("is prevented by a completed milestone it excludes, in either direction", () => {
    assert.equal(index.status(index.get("kryn"), state({ applied: ["sylvaria-win"] })).blocker.milestone.id, "sylvaria");
    assert.equal(index.status(index.get("sylvaria"), state({ manual: ["kryn"] })).blocker.milestone.id, "kryn");
  });

  it("is prevented when it can only be earned through outcomes and all of them are prevented", () => {
    const blocked = { "quest-win": "quest-lose", "quest-kill": "quest-lose" };
    assert.equal(index.status(index.get("quest"), state({ blocked })).blocker.entry.id, "quest-lose");
    assert.equal(index.status(index.get("quest"), state({ blocked: { "quest-win": "quest-lose" } })).blocker, null);
  });

  it("is not prevented by blocked outcomes when it can also be earned in other ways", () => {
    assert.equal(index.status(index.get("event"), state({ blocked: { "event-win": "event-lose" } })).blocker, null);
  });

  it("ignores what prevents milestones when no blocker lookup is given", () => {
    const { appliedEntryIds, manualIds } = state({ applied: ["sylvaria-win"] });
    assert.equal(index.status(index.get("kryn"), { appliedEntryIds, manualIds }).blocker, null);
  });

  it("is never prevented once complete", () => {
    assert.equal(index.status(index.get("kryn"), state({ applied: ["sylvaria-win"], manual: ["kryn"] })).blocker, null);
  });

  it("collects the ids of completed milestones", () => {
    assert.deepEqual(index.completedIds(state({ applied: ["quest-win", "kryn-win"], manual: ["manual-only"] })),
      new Set(["quest", "kryn", "manual-only"]));
  });
});

describe("levelProgress", () => {
  const THRESHOLDS = [{ level: 6, total: 3 }, { level: 7, total: 7 }, { level: 8, total: 12 }];
  const STARTING_LEVEL = 5;

  it("starts at the starting level with the first threshold next", () => {
    assert.deepEqual(levelProgress(0, THRESHOLDS, STARTING_LEVEL), { points: 0, level: 5, next: { level: 6, total: 3, remaining: 3 } });
  });

  it("reaches a level exactly at its threshold", () => {
    assert.deepEqual(levelProgress(7, THRESHOLDS, STARTING_LEVEL), { points: 7, level: 7, next: { level: 8, total: 12, remaining: 5 } });
  });

  it("has no next level past the last threshold", () => {
    assert.deepEqual(levelProgress(15, THRESHOLDS, STARTING_LEVEL), { points: 15, level: 8, next: null });
  });
});
