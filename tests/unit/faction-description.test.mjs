import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ENTRIES } from "../../scripts/data/entries.mjs";
import { FACTIONS_BY_KEY, REALMS } from "../../scripts/data/factions.mjs";
import {
  buildFactionDescription, ENTRY_ATTRIBUTE, entryLink, keepExclusiveGroupsTogether, SECRET_BLOCK_ID
} from "../../scripts/logic/faction-description.mjs";

const BIOGRAPHY_UUID = "JournalEntry.Q2Ugx1bL0kbKlRXR.JournalEntryPage.xbxnzgARPDPigG4e";

/**
 * @param {string} key
 * @returns {string}
 */
function describeFaction(key) {
  return buildFactionDescription({
    faction: FACTIONS_BY_KEY.get(key),
    entries: ENTRIES,
    realms: Object.values(REALMS),
    biographyUuids: [BIOGRAPHY_UUID],
    heading: "Where Approval Changes"
  });
}

describe("entryLink", () => {
  it("links to the heading anchor when there is one", () => {
    const entry = ENTRIES.find(candidate => candidate.id === "the-descendant-see-it-through");
    assert.equal(entryLink(entry),
      `@UUID[JournalEntry.${entry.journalId}.JournalEntryPage.${entry.pageId}#available-solutions$1]{${entry.name}}`);
  });

  it("links to the page when there is no heading", () => {
    const entry = ENTRIES.find(candidate => candidate.anchor === null);
    assert.ok(entryLink(entry).startsWith(`@UUID[JournalEntry.${entry.journalId}.JournalEntryPage.${entry.pageId}]`));
  });
});

describe("buildFactionDescription", () => {
  it("lists every entry affecting the NPC once, with its signed delta", () => {
    const html = describeFaction("byscilla");
    const expected = ENTRIES.filter(entry => "byscilla" in entry.approval);
    assert.equal((html.match(/<li[\s>]/g) ?? []).length, expected.length);
    assert.ok(html.includes("{The Descendant: See It Through} (+5)"));
    assert.ok(html.includes("{The Descendant: Bite the Hand} (-10)"));
  });

  it("hides everything in a secret block that starts with the biography link", () => {
    const html = describeFaction("byscilla");
    assert.ok(html.startsWith(`<section class="secret" id="${SECRET_BLOCK_ID}"><p>@UUID[${BIOGRAPHY_UUID}]</p>`));
    assert.ok(html.endsWith("</section>"));
    assert.match(SECRET_BLOCK_ID, /^secret-/);
  });

  it("tags each listed outcome with its entry id for status marks", () => {
    const html = describeFaction("byscilla");
    assert.ok(html.includes(`<li ${ENTRY_ATTRIBUTE}="the-descendant-see-it-through">`));
  });

  it("links every biography page", () => {
    const html = buildFactionDescription({
      faction: FACTIONS_BY_KEY.get("usk"), entries: ENTRIES, realms: Object.values(REALMS),
      biographyUuids: ["JournalEntry.a.JournalEntryPage.one", "JournalEntry.a.JournalEntryPage.two"], heading: "H"
    });
    assert.ok(html.includes("<p>@UUID[JournalEntry.a.JournalEntryPage.one]</p><p>@UUID[JournalEntry.a.JournalEntryPage.two]</p>"));
  });

  it("lists outcomes in story order rather than data order", () => {
    const html = describeFaction("byscilla");
    const library = html.indexOf("{R04. Library: Clearing the Ruined Manor}");
    const descendant = html.indexOf("{The Descendant: See It Through}");
    assert.ok((library >= 0) && (descendant > library));
  });

  it("shows zero changes with a plus sign", () => {
    assert.ok(describeFaction("vivesna").includes("{Meeting Vivesna: Introduced by Usk} (+0)"));
  });

  it("only includes manors with entries", () => {
    const html = describeFaction("byscilla");
    assert.ok(html.includes("<h4>The Ruined Manor</h4>"));
    assert.ok(html.includes("<h4>The Shadeward Manor</h4>"), "Sororicide affects Byscilla");
    assert.ok(!html.includes("<h4>The Feyward Manor</h4>"));
  });

  it("covers every manor whose journals change Usk's approval", () => {
    const html = describeFaction("usk");
    const realmsWithUsk = new Set(ENTRIES.filter(entry => "usk" in entry.approval).map(entry => entry.realm));
    for ( const realm of Object.values(REALMS) ) {
      assert.equal(html.includes(`<h4>${realm.label}</h4>`), realmsWithUsk.has(realm.key), realm.key);
    }
  });
});

describe("keepExclusiveGroupsTogether", () => {
  const entry = (id, exclusive=[]) => ({ id, exclusive });

  it("moves later members of a group up to its first member and keeps the rest in order", () => {
    const entries = [entry("a", ["x"]), entry("b"), entry("c", ["x"]), entry("d"), entry("e", ["x"])];
    assert.deepEqual(keepExclusiveGroupsTogether(entries).map(item => item.id), ["a", "c", "e", "b", "d"]);
  });

  it("keeps groups linked through a shared member together", () => {
    const entries = [entry("a", ["x"]), entry("b"), entry("c", ["y"]), entry("d", ["x", "y"])];
    assert.deepEqual(keepExclusiveGroupsTogether(entries).map(item => item.id), ["a", "d", "c", "b"]);
  });

  it("arranges overlapping groups so that each is consecutive, moving as little as possible", () => {
    const entries = [entry("present", ["killed"]), entry("frame", ["response"]), entry("refuse", ["response", "killed"]),
      entry("tell", ["response", "killed"])];
    assert.deepEqual(keepExclusiveGroupsTogether(entries).map(item => item.id), ["present", "refuse", "tell", "frame"]);
  });

  it("lists every exclusive group of a real faction as consecutive items", () => {
    for ( const faction of FACTIONS_BY_KEY.values() ) {
      for ( const realm of faction.realms ) {
        const ordered = keepExclusiveGroupsTogether(ENTRIES.filter(item => (item.realm === realm) && (faction.key in item.approval)));
        const groups = new Set(ordered.flatMap(item => item.exclusive));
        for ( const group of groups ) {
          const positions = ordered.flatMap((item, index) => item.exclusive.includes(group) ? [index] : []);
          const span = positions.at(-1) - positions[0] + 1;
          const others = ordered.slice(positions[0], positions.at(-1) + 1).filter(item => !item.exclusive.includes(group));
          assert.ok(others.every(item => item.exclusive.length), `${faction.key} ${realm} ${group} has ${span - positions.length} ungrouped items inside`);
        }
      }
    }
  });
});
