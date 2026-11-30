import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ENTRIES } from "../../scripts/data/entries.mjs";
import { FACTIONS_BY_KEY } from "../../scripts/data/factions.mjs";
import {
  approvalEquals, EntryIndex, sourceTitles, toRenownModifiers, variantLabel
} from "../../scripts/logic/entry-index.mjs";

const PAGE_ID = "page000000000001";

/**
 * Build a minimal entry for matching tests.
 * @param {string} id
 * @param {number} ordinal
 * @param {Record<string, number>} approval
 * @param {string[]} [exclusive]
 * @returns {object}
 */
function makeEntry(id, ordinal, approval, exclusive=[]) {
  return { id, name: id, journalId: "journal000000001", pageId: PAGE_ID, ordinal, approval, exclusive, repeatable: false };
}

describe("approvalEquals", () => {
  it("ignores key order", () => {
    assert.ok(approvalEquals({ kryn: 2, vivesna: -1 }, { vivesna: -1, kryn: 2 }));
  });

  it("detects differing values and keys", () => {
    assert.ok(!approvalEquals({ kryn: 2 }, { kryn: 3 }));
    assert.ok(!approvalEquals({ kryn: 2 }, { kryn: 2, usk: 1 }));
    assert.ok(!approvalEquals({ kryn: 2, usk: 1 }, { kryn: 2 }));
  });
});

describe("EntryIndex.matchMarkers", () => {
  const entries = [
    makeEntry("a", 0, { usk: 1 }),
    makeEntry("b", 1, { kryn: -10, vivesna: -10 }),
    makeEntry("c", 2, { kryn: -10, vivesna: -10 }),
    makeEntry("d", 3, { saedia: 2 })
  ];
  const index = new EntryIndex(entries);

  it("matches markers by position when values agree", () => {
    const result = index.matchMarkers(PAGE_ID, entries.map(entry => entry.approval));
    assert.deepEqual(result.map(entry => entry?.id), ["a", "b", "c", "d"]);
  });

  it("falls back to value matching when a marker has been inserted", () => {
    const markers = [{ usk: 1 }, { tymnas: 3 }, { kryn: -10, vivesna: -10 }, { kryn: -10, vivesna: -10 }, { saedia: 2 }];
    const result = index.matchMarkers(PAGE_ID, markers);
    assert.deepEqual(result.map(entry => entry?.id ?? null), ["a", null, "b", "c", "d"]);
  });

  it("keeps later markers matched when one has been removed", () => {
    const markers = [{ usk: 1 }, { kryn: -10, vivesna: -10 }, { saedia: 2 }];
    const result = index.matchMarkers(PAGE_ID, markers);
    assert.deepEqual(result.map(entry => entry?.id ?? null), ["a", "b", "d"]);
  });

  it("returns null for a marker whose values changed", () => {
    const markers = [{ usk: 2 }, { kryn: -10, vivesna: -10 }, { kryn: -10, vivesna: -10 }, { saedia: 2 }];
    const result = index.matchMarkers(PAGE_ID, markers);
    assert.deepEqual(result.map(entry => entry?.id ?? null), [null, "b", "c", "d"]);
  });

  it("returns null for every marker on an unknown page", () => {
    assert.deepEqual(index.matchMarkers("unknownpage00000", [{ usk: 1 }]), [null]);
  });

  it("matches every marker in the real data by position", () => {
    const realIndex = new EntryIndex(ENTRIES);
    const pageIds = new Set(ENTRIES.map(entry => entry.pageId));
    for ( const pageId of pageIds ) {
      const pageEntries = realIndex.forPage(pageId);
      const result = realIndex.matchMarkers(pageId, pageEntries.map(entry => entry.approval));
      assert.deepEqual(result.map(entry => entry.id), pageEntries.map(entry => entry.id), pageId);
    }
  });
});

describe("EntryIndex variants", () => {
  const primary = makeEntry("full", 0, { vaxillus: 4, saedia: -4 }, ["choice"]);
  const variant = { ...makeEntry("partial", 0, { vaxillus: 4 }, ["choice"]), variantOf: "full" };
  const index = new EntryIndex([variant, primary]);

  it("matches buttons only to primary entries", () => {
    assert.deepEqual(index.matchMarkers(PAGE_ID, [{ vaxillus: 4, saedia: -4 }]).map(entry => entry?.id), ["full"]);
    assert.deepEqual(index.matchMarkers(PAGE_ID, [{ vaxillus: 4 }]), [null]);
  });

  it("offers the primary and its variants in data order", () => {
    assert.deepEqual(index.withVariants(primary).map(entry => entry.id), ["partial", "full"]);
  });

  it("makes variants mutually exclusive with their primary", () => {
    assert.equal(index.findBlocker(variant, ["full"])?.id, "full");
  });

  it("rejects variants of unknown entries", () => {
    assert.throws(() => new EntryIndex([{ ...variant, variantOf: "missing" }]));
  });
});

describe("EntryIndex.findBlocker", () => {
  const index = new EntryIndex([
    makeEntry("kill", 0, { usk: -1 }, ["outcome", "killed"]),
    makeEntry("spare", 1, { usk: 1 }, ["outcome"]),
    makeEntry("frame", 2, { kryn: -1 }, ["response"]),
    makeEntry("refuse", 3, { kryn: 1 }, ["response", "killed"]),
    makeEntry("free", 4, { saedia: 1 })
  ]);

  it("blocks entries sharing a group with an applied entry", () => {
    assert.equal(index.findBlocker(index.get("spare"), ["kill"])?.id, "kill");
  });

  it("supports entries in several groups", () => {
    assert.equal(index.findBlocker(index.get("refuse"), ["kill"])?.id, "kill");
    assert.equal(index.findBlocker(index.get("refuse"), ["frame"])?.id, "frame");
    assert.equal(index.findBlocker(index.get("frame"), ["kill"]), null);
  });

  it("never blocks an entry on itself or when it has no groups", () => {
    assert.equal(index.findBlocker(index.get("kill"), ["kill"]), null);
    assert.equal(index.findBlocker(index.get("free"), ["kill", "spare"]), null);
  });

  it("rejects duplicate ids", () => {
    assert.throws(() => new EntryIndex([makeEntry("x", 0, { usk: 1 }), makeEntry("x", 1, { usk: 1 })]));
  });
});

describe("EntryIndex pairwise exclusions and implications", () => {
  const index = new EntryIndex([
    { ...makeEntry("masterwork", 0, { lyranth: 5 }), excludes: ["blamed", "kryn"] },
    { ...makeEntry("blamed", 1, { vivesna: -10 }, ["revelation"]), implies: ["kryn"] },
    makeEntry("talked", 2, { vivesna: -6 }, ["revelation"]),
    makeEntry("kryn", 3, { kryn: 4 }),
    makeEntry("cure", 4, { vivesna: 3 })
  ]);

  it("blocks in both directions from one side's list", () => {
    assert.equal(index.findBlocker(index.get("blamed"), ["masterwork"])?.id, "masterwork");
    assert.equal(index.findBlocker(index.get("masterwork"), ["blamed"])?.id, "blamed");
    assert.equal(index.findBlocker(index.get("kryn"), ["masterwork"])?.id, "masterwork");
  });

  it("does not make the excluded entries exclusive with each other", () => {
    assert.equal(index.findBlocker(index.get("kryn"), ["blamed"]), null);
    assert.equal(index.findBlocker(index.get("cure"), ["blamed", "masterwork"]), null);
  });

  it("combines pairwise exclusions with groups", () => {
    assert.equal(index.findBlocker(index.get("talked"), ["blamed"])?.id, "blamed");
  });

  it("lists implied entries", () => {
    assert.deepEqual(index.impliedBy(index.get("blamed")).map(entry => entry.id), ["kryn"]);
    assert.deepEqual(index.impliedBy(index.get("talked")), []);
  });

  it("lists exclusive group members", () => {
    assert.deepEqual(index.exclusiveGroup("revelation").map(entry => entry.id), ["blamed", "talked"]);
    assert.deepEqual(index.exclusiveGroup("missing"), []);
  });

  it("rejects references to unknown entries", () => {
    assert.throws(() => new EntryIndex([{ ...makeEntry("a", 0, { usk: 1 }), excludes: ["missing"] }]));
    assert.throws(() => new EntryIndex([{ ...makeEntry("a", 0, { usk: 1 }), implies: ["missing"] }]));
  });
});

describe("EntryIndex requirements", () => {
  const index = new EntryIndex([
    makeEntry("love", 0, { chirneros: 5 }, ["quest"]),
    makeEntry("release", 1, { elscieth: 5 }, ["quest"]),
    makeEntry("defeat", 2, { elscieth: 3 }, ["quest"]),
    { ...makeEntry("possessions", 3, { elscieth: 2 }), requires: ["release", "defeat"] },
    { ...makeEntry("after-possessions", 4, { saedia: 2 }), requires: ["possessions"] },
    { ...makeEntry("loop-a", 5, { usk: 1 }), requires: ["loop-b"] },
    { ...makeEntry("loop-b", 6, { usk: 1 }), requires: ["loop-a"] }
  ]);

  it("lists the required entries until one of them is applied", () => {
    assert.deepEqual(index.findUnmetRequirements(index.get("possessions"), []).map(entry => entry.id), ["release", "defeat"]);
    assert.deepEqual(index.findUnmetRequirements(index.get("possessions"), ["defeat"]), []);
    assert.deepEqual(index.findUnmetRequirements(index.get("love"), []), []);
  });

  it("does not block an entry whose requirements can still be met", () => {
    assert.equal(index.findBlocker(index.get("possessions"), []), null);
  });

  it("blocks an entry once every requirement is locked out, naming what locked out the first", () => {
    assert.equal(index.findBlocker(index.get("possessions"), ["love"])?.id, "love");
    assert.equal(index.findBlocker(index.get("after-possessions"), ["love"])?.id, "love", "through a chain");
  });

  it("stops on circular requirements", () => {
    assert.equal(index.findBlocker(index.get("loop-a"), []), null);
  });

  it("rejects requirements on unknown entries", () => {
    assert.throws(() => new EntryIndex([{ ...makeEntry("a", 0, { usk: 1 }), requires: ["missing"] }]));
  });
});

describe("sourceTitles and variantLabel", () => {
  it("names each quest once, in order", () => {
    assert.deepEqual(sourceTitles([
      { name: "Reverie's End: Convince" }, { name: "Reverie's End: Force" }, { name: "S14. Dining Hall: Crossing a Line" }
    ]), ["Reverie's End", "S14. Dining Hall"]);
  });

  it("takes a variant's trailing parenthetical", () => {
    assert.equal(variantLabel({ name: "Destroy Something Beautiful: Kill the Bramblefly (Discovered by the Fey)" }),
      "Discovered by the Fey");
    assert.equal(variantLabel({ name: "Severance: Assist and Defend Lyranth in Battle" }), null);
  });
});

describe("EntryIndex placements", () => {
  const otherPage = "page000000000002";
  const placed = {
    ...makeEntry("usk", null, { vivesna: 0 }, ["meeting"]),
    placements: [{ pageId: PAGE_ID, heading: "If Introduced by Usk", after: 1 }, { pageId: otherPage, heading: "Run", after: 3 }]
  };
  const index = new EntryIndex([placed, makeEntry("polite", 0, { vivesna: 1 }, ["meeting"])]);

  it("never matches outcomes without an AHD button to markers", () => {
    assert.deepEqual(index.forPage(PAGE_ID).map(entry => entry.id), ["polite"]);
    assert.deepEqual(index.matchMarkers(PAGE_ID, [{ vivesna: 0 }]), [null]);
  });

  it("lists placements per page", () => {
    assert.deepEqual(index.placementsForPage(PAGE_ID).map(({ entry, placement }) => [entry.id, placement.after]), [["usk", 1]]);
    assert.deepEqual(index.placementsForPage(otherPage).map(({ placement }) => placement.heading), ["Run"]);
    assert.deepEqual(index.placementsForPage("unknownpage00000"), []);
  });

  it("applies exclusive groups to placed outcomes", () => {
    assert.equal(index.findBlocker(index.get("polite"), ["usk"])?.id, "usk");
  });
});

describe("toRenownModifiers", () => {
  it("maps AHD NPC ids to faction identifiers", () => {
    assert.deepEqual(toRenownModifiers({ sprites: -10, saedia: -6 }, FACTIONS_BY_KEY), [
      { faction: "the-sprites", value: -10 },
      { faction: "saedia", value: -6 }
    ]);
  });

  it("throws for an unknown NPC", () => {
    assert.throws(() => toRenownModifiers({ nobody: 1 }, FACTIONS_BY_KEY));
  });
});
