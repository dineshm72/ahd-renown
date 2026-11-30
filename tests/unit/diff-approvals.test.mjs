import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ENTRIES } from "../../scripts/data/entries.mjs";
import { diffApprovals, parseApprovalMarkers } from "../../tools/diff-approvals.mjs";

/**
 * @param {Record<string, number>} approval
 * @returns {string}
 */
function marker(approval) {
  return `<p>%APPROVAL%${Object.entries(approval).flat().join(",")}%</p>`;
}

/**
 * Rebuild adventure pages containing exactly the markers that entries.mjs was generated from.
 * @returns {{journalId: string, pageId: string, name: string, html: string}[]}
 */
function pagesFromEntries() {
  const pages = new Map();
  const buttons = ENTRIES.filter(entry => (entry.ordinal !== null) && !entry.variantOf)
    .sort((first, second) => first.ordinal - second.ordinal);
  for ( const entry of buttons ) {
    const page = pages.get(entry.pageId) ?? { journalId: entry.journalId, pageId: entry.pageId, name: entry.pageId, html: "" };
    page.html += marker(entry.approval);
    pages.set(entry.pageId, page);
  }
  return Array.from(pages.values());
}

describe("parseApprovalMarkers", () => {
  it("reads every marker in order, with one or more NPCs", () => {
    assert.deepEqual(parseApprovalMarkers("<p>a %APPROVAL%usk,2% b %APPROVAL%vivesna,-1,kryn,+3%</p>"),
      [{ usk: 2 }, { vivesna: -1, kryn: 3 }]);
  });

  it("returns nothing for pages without markers", () => {
    assert.deepEqual(parseApprovalMarkers("<p>No approval here</p>"), []);
    assert.deepEqual(parseApprovalMarkers(undefined), []);
  });

  it("rejects malformed markers", () => {
    assert.throws(() => parseApprovalMarkers("%APPROVAL%usk%"), /Malformed/);
    assert.throws(() => parseApprovalMarkers("%APPROVAL%usk,lots%"), /Malformed/);
  });
});

describe("diffApprovals", () => {
  it("finds no differences against the markers entries.mjs was generated from", () => {
    const diff = diffApprovals(pagesFromEntries(), ENTRIES);
    assert.deepEqual({ ...diff, matched: 0 }, { added: [], removed: [], renumbered: [], rehomed: [], matched: 0 });
    assert.equal(diff.matched, ENTRIES.filter(entry => (entry.ordinal !== null) && !entry.variantOf).length);
  });

  it("reports a new button and renumbers the entries after it", () => {
    const pages = pagesFromEntries();
    const page = pages.find(candidate => candidate.pageId === ENTRIES[0].pageId);
    page.html = marker({ usk: 9 }) + page.html;
    const diff = diffApprovals(pages, ENTRIES);
    assert.deepEqual(diff.added, [{ pageId: page.pageId, page: page.name, position: 0, approval: { usk: 9 } }]);
    assert.equal(diff.renumbered.length, parseApprovalMarkers(page.html).length - 1);
    assert.deepEqual(diff.removed, []);
  });

  it("reports a button whose values changed as both a new button and an entry without one", () => {
    const pages = pagesFromEntries();
    const entry = ENTRIES.find(candidate => candidate.ordinal === 0);
    const page = pages.find(candidate => candidate.pageId === entry.pageId);
    page.html = page.html.replace(marker(entry.approval), marker({ usk: 99 }));
    const diff = diffApprovals(pages, ENTRIES);
    assert.deepEqual(diff.added.map(row => row.approval), [{ usk: 99 }]);
    assert.deepEqual(diff.removed.map(row => row.id), [entry.id]);
  });

  it("reports entries on pages that no longer exist, and pages that moved to another journal", () => {
    const pages = pagesFromEntries();
    const [gone, moved] = pages;
    moved.journalId = "elsewhere";
    const diff = diffApprovals(pages.filter(page => page !== gone), ENTRIES);
    assert.deepEqual(diff.removed.map(row => row.pageId), parseApprovalMarkers(gone.html).map(() => gone.pageId));
    assert.ok(diff.rehomed.length && diff.rehomed.every(row => row.journalId === "elsewhere"));
  });

  it("ignores hand-added entries that have no button", () => {
    const diff = diffApprovals(pagesFromEntries(), ENTRIES);
    for ( const entry of ENTRIES.filter(candidate => (candidate.ordinal === null) || candidate.variantOf) ) {
      assert.ok(!diff.removed.some(row => row.id === entry.id), entry.id);
    }
  });
});
