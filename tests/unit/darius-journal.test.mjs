import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DARIUS_JOURNAL_ID, DARIUS_PAGE_LOCATIONS } from "../../scripts/data/darius-journal.mjs";
import { buildDariusIndexContent, contentLink } from "../../scripts/logic/darius-journal-index.mjs";

/** Foundry document ids are 16 alphanumeric characters. */
const DOCUMENT_ID_PATTERN = /^[a-zA-Z0-9]{16}$/;

/** Number of pages in Darius' journal that the party can find (all but the two GM-facing pages). */
const FINDABLE_PAGE_COUNT = 22;

/** Pages nothing in the adventure links to: Loss, Failure and Greed. */
const UNPLACED_PAGE_IDS = ["4eXFvTe08XJkAWEN", "39SRWnW4YJ1mJOHG", "9JuGnv0905WGAvnw"];

const PAGE_UUID = `JournalEntry.${DARIUS_JOURNAL_ID}.JournalEntryPage.COygy3SGDGKqgyQH`;
const LOCATION_UUID = "JournalEntry.LN4SCKh6mrBB5fCB.JournalEntryPage.q36GQVwjaBVBfeij#wardrobe";

/**
 * @param {object} [overrides]
 * @returns {string}
 */
function buildContent(overrides = {}) {
  return buildDariusIndexContent({
    rows: [{ pageUuid: PAGE_UUID, locations: [{ uuid: LOCATION_UUID, label: "R19e. The Yellow Room: Wardrobe" }] }],
    intro: "Intro",
    pageHeading: "Page",
    locationHeading: "Where",
    unknownLocation: "Unknown",
    ...overrides
  });
}

describe("DARIUS_PAGE_LOCATIONS", () => {
  it("lists every findable page once, by document id", () => {
    assert.equal(DARIUS_PAGE_LOCATIONS.size, FINDABLE_PAGE_COUNT);
    for ( const pageId of DARIUS_PAGE_LOCATIONS.keys() ) assert.match(pageId, DOCUMENT_ID_PATTERN);
  });

  it("gives a valid journal, page and anchor for each location", () => {
    for ( const [pageId, locations] of DARIUS_PAGE_LOCATIONS ) {
      for ( const location of locations ) {
        assert.match(location.journalId, DOCUMENT_ID_PATTERN, pageId);
        assert.match(location.pageId, DOCUMENT_ID_PATTERN, pageId);
        assert.notEqual(location.journalId, DARIUS_JOURNAL_ID, `${pageId} is found outside Darius' journal`);
        assert.match(location.anchor, /^[a-z0-9-]+$/, pageId);
      }
      assert.equal(new Set(locations).size, locations.length, `${pageId} lists a location twice`);
    }
  });

  it("has no locations only for the pages the adventure never places", () => {
    const unplaced = [...DARIUS_PAGE_LOCATIONS].filter(([, locations]) => !locations.length).map(([pageId]) => pageId);
    assert.deepEqual(unplaced.sort(), [...UNPLACED_PAGE_IDS].sort());
  });
});

describe("contentLink", () => {
  it("omits the label so Foundry shows the document name", () => {
    assert.equal(contentLink(PAGE_UUID), `@UUID[${PAGE_UUID}]`);
  });

  it("escapes HTML in labels", () => {
    assert.equal(contentLink(LOCATION_UUID, "In & Under"), `@UUID[${LOCATION_UUID}]{In &amp; Under}`);
  });

  it("rejects characters that would break the enricher", () => {
    assert.throws(() => contentLink("JournalEntry.a]b"));
    assert.throws(() => contentLink(PAGE_UUID, "a}b"));
  });
});

describe("buildDariusIndexContent", () => {
  it("links each page and where it is found", () => {
    const html = buildContent();
    assert.ok(html.startsWith("<p>Intro</p><table>"));
    assert.ok(html.includes("<th>Page</th><th>Where</th>"));
    assert.ok(html.includes(`<tr><td>@UUID[${PAGE_UUID}]</td><td>@UUID[${LOCATION_UUID}]{R19e. The Yellow Room: Wardrobe}</td></tr>`));
  });

  it("puts each of several locations on its own line", () => {
    const html = buildContent({ rows: [{ pageUuid: PAGE_UUID, locations: [
      { uuid: LOCATION_UUID, label: "First" }, { uuid: LOCATION_UUID, label: "Second" }
    ] }] });
    assert.ok(html.includes(`{First}<br>@UUID[${LOCATION_UUID}]{Second}`));
  });

  it("marks a page with no locations as not placed", () => {
    const html = buildContent({ rows: [{ pageUuid: PAGE_UUID, locations: [] }], unknownLocation: "Not <placed>" });
    assert.ok(html.includes("<td><em>Not &lt;placed&gt;</em></td>"));
  });

  it("keeps rows in the given order", () => {
    const second = PAGE_UUID.replace("COygy3SGDGKqgyQH", "TLUoZ2MReI8RzkEj");
    const html = buildContent({ rows: [{ pageUuid: second, locations: [] }, { pageUuid: PAGE_UUID, locations: [] }] });
    assert.ok(html.indexOf(second) < html.indexOf(PAGE_UUID));
  });
});
