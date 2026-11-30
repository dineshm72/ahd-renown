import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ENTRIES } from "../../scripts/data/entries.mjs";
import { FACTIONS, REALMS } from "../../scripts/data/factions.mjs";
import { PAGES, STORY_ORDER } from "../../scripts/data/story-order.mjs";
import { factionEntryOrder, factionPageOrder, sortByPageOrder } from "../../scripts/logic/story-order.mjs";

/**
 * Ids of entries in the order an NPC's description lists them.
 * @param {string} factionKey
 * @returns {string[]}
 */
function orderedIds(factionKey) {
  return factionEntryOrder(ENTRIES, factionKey, Object.keys(REALMS)).map(entry => entry.id);
}

/**
 * Assert that every id appears before every later id in a list.
 * @param {string[]} list
 * @param {string[]} ids
 */
function assertSequence(list, ids) {
  const positions = ids.map(id => {
    const position = list.indexOf(id);
    assert.ok(position >= 0, `${id} is listed`);
    return position;
  });
  assert.deepEqual(positions, positions.toSorted((a, b) => a - b), ids.join(" < "));
}

describe("story order data", () => {
  it("lists each page an NPC has outcomes on exactly once per manor, and no other pages", () => {
    for ( const faction of FACTIONS ) {
      for ( const realm of Object.keys(REALMS) ) {
        const expected = new Set(ENTRIES
          .filter(entry => (entry.realm === realm) && Object.hasOwn(entry.approval, faction.key))
          .map(entry => entry.pageId));
        const listed = factionPageOrder(faction.key, realm);
        assert.equal(new Set(listed).size, listed.length, `${faction.key}/${realm} has no duplicates`);
        assert.deepEqual(new Set(listed), expected, `${faction.key}/${realm}`);
      }
    }
  });

  it("only names known NPCs, manors, and pages", () => {
    const factionKeys = new Set(FACTIONS.map(faction => faction.key));
    for ( const [factionKey, realms] of Object.entries(STORY_ORDER) ) {
      assert.ok(factionKeys.has(factionKey), factionKey);
      for ( const [realm, pageKeys] of Object.entries(realms) ) {
        assert.ok(realm in REALMS, `${factionKey}/${realm}`);
        for ( const pageKey of pageKeys ) assert.ok(pageKey in PAGES, `${factionKey}/${realm}/${pageKey}`);
      }
    }
  });

  it("maps every page key to a distinct page", () => {
    const pageIds = Object.values(PAGES);
    assert.equal(new Set(pageIds).size, pageIds.length);
  });

  it("puts Byscilla's In a Mirror, Darkly second last and The Descendant last in the Ruined Manor", () => {
    const ruined = factionEntryOrder(ENTRIES, "byscilla", ["ruined"]).map(entry => entry.name.split(":")[0]);
    assert.deepEqual(ruined.slice(-3), ["In a Mirror, Darkly", "The Descendant", "The Descendant"]);
  });

  it("orders Kryn's outcomes from the Dining Hall to Patricide", () => {
    const kryn = factionEntryOrder(ENTRIES, "kryn", ["shadeward"]).map(entry => entry.name.split(":")[0]);
    assert.equal(kryn[0], "S14. Dining Hall");
    assert.deepEqual(Array.from(new Set(kryn)).slice(0, 3), ["S14. Dining Hall", "The Shiftless Dead", "The Shadow Hunt"]);
    assert.deepEqual(Array.from(new Set(kryn)).slice(-3), ["Trimming the Will", "Sororicide", "Patricide"]);
  });

  it("orders Vaxillus' outcomes from the rooms through Trimming the Will", () => {
    assertSequence(orderedIds("vaxillus"), [
      "s16-parlor-damaging-the-dance-hall-doors",
      "s14-dining-hall-crossing-a-line",
      "lyranths-masterpiece-reporting-lyranth",
      "the-shadow-hunt-cracking-the-shell",
      "destroy-something-beautiful-hell-never-know-the-difference",
      "that-bastard-son-telling-mom-approval-6-or-higher",
      "widowmaker-tell-vivesna",
      "trimming-the-will-attempt-to-warn-vivesna"
    ]);
  });

  it("starts Vivesna's outcomes with the rooms and puts The Shadow Hunt between Severance and That Bastard Son", () => {
    const vivesna = orderedIds("vivesna");
    assertSequence(vivesna, [
      "s14-dining-hall-crossing-a-line",
      "s16-parlor-damaging-the-dance-hall-doors",
      "s30-the-solarium-voidgazing",
      "meeting-vivesna-introduced-by-usk",
      "severance-assist-and-defend-lyranth-in-battle",
      "the-shadow-hunt-breaking-the-bastard",
      "that-bastard-son-telling-mom-approval-5-or-less"
    ]);
  });

  it("starts Lyranth with the Sculptor's Refuge and Tymnas with Meeting Tymnas then Keeper's Crescent", () => {
    assert.equal(orderedIds("lyranth")[0], "s28a-sculptors-refuge-whats-in-the-box");
    assert.deepEqual(orderedIds("tymnas").slice(0, 3), [
      "meeting-tymnas-everyone-accepts-hospitality",
      "meeting-tymnas-someone-refuses-hospitality",
      "keepers-crescent-defeat-the-scorncrow"
    ]);
  });

  it("puts The Sprites' A Meal to Die For before A Spritely Stew", () => {
    const sprites = factionEntryOrder(ENTRIES, "sprites", ["feyward"]).map(entry => entry.name.split(":")[0]);
    assert.ok(sprites.lastIndexOf("A Meal To Die For") < sprites.indexOf("A Spritely Stew"));
  });
});

describe("sortByPageOrder", () => {
  const entries = [
    { id: "a1", pageId: "A" }, { id: "b1", pageId: "B" }, { id: "x1", pageId: "X" },
    { id: "a2", pageId: "A" }, { id: "b2", pageId: "B" }
  ];

  it("groups by page order and keeps data order within a page", () => {
    assert.deepEqual(sortByPageOrder(entries, ["B", "A", "X"]).map(entry => entry.id), ["b1", "b2", "a1", "a2", "x1"]);
  });

  it("puts entries on unlisted pages last, in data order", () => {
    assert.deepEqual(sortByPageOrder(entries, ["B"]).map(entry => entry.id), ["b1", "b2", "a1", "x1", "a2"]);
  });

  it("does not modify its input", () => {
    const copy = [...entries];
    sortByPageOrder(entries, ["B", "A"]);
    assert.deepEqual(entries, copy);
  });
});
