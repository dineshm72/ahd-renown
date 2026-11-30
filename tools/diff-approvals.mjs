/**
 * Developer tool: compare the approval buttons in an installed copy of A House Divided with scripts/data/entries.mjs.
 *
 * Use it after an AHD update to find what entries.mjs needs to change. It reads the adventure from your own licensed
 * installation at run time and reports only page names, page IDs and approval values; it contains and prints no
 * adventure text. Entries are curated by hand (exclusive groups, renames, variants, placements), so apply the
 * reported differences to entries.mjs by hand rather than regenerating it.
 *
 * Run it as a GM in the browser console of a world with A House Divided and this module (installed from the
 * repository, since release packages leave out tools/) enabled:
 *
 *   const { runApprovalDiff } = await import("/modules/ahd-renown/tools/diff-approvals.mjs");
 *   await runApprovalDiff();
 *
 * The pure functions below are also unit tested in Node.
 */
import { ENTRIES } from "../scripts/data/entries.mjs";
import { EntryIndex } from "../scripts/logic/entry-index.mjs";

/** AHD's approval marker in journal text: `%APPROVAL%npc,delta[,npc,delta...]%`. */
const APPROVAL_MARKER_PATTERN = /%APPROVAL%([^%]+)%/g;

/** Package id and pack type of the adventure to compare against. */
const AHD_MODULE_ID = "house-divided";
const ADVENTURE_DOCUMENT_NAME = "Adventure";

/** Pages whose markers only demonstrate the approval system and are deliberately not entries ("The Approval System"). */
const EXAMPLE_PAGE_IDS = new Set(["WqZYuB8H66TiCGYH"]);

/**
 * Read the approval values of every approval marker in a page's HTML, in document order.
 * @param {string} html
 * @returns {Record<string, number>[]}
 */
export function parseApprovalMarkers(html) {
  return Array.from(String(html ?? "").matchAll(APPROVAL_MARKER_PATTERN), ([, body]) => {
    const parts = body.split(",").map(part => part.trim());
    if ( parts.length % 2 ) throw new Error(`Malformed approval marker "${body}"`);
    const approval = {};
    for ( let index = 0; index < parts.length; index += 2 ) {
      const delta = Number(parts[index + 1]);
      if ( !parts[index] || !Number.isFinite(delta) ) throw new Error(`Malformed approval marker "${body}"`);
      approval[parts[index]] = delta;
    }
    return approval;
  });
}

/* -------------------------------------------- */

/**
 * @typedef {object} ApprovalPage
 * @property {string} journalId
 * @property {string} pageId
 * @property {string} name       Page title, for the report.
 * @property {string} html       Page text.
 */

/**
 * @typedef {object} ApprovalDiff
 * @property {{pageId: string, page: string, position: number, approval: Record<string, number>}[]} added
 *   Markers that match no entry: new buttons, or buttons whose values changed.
 * @property {{id: string, name: string, pageId: string, ordinal: number}[]} removed
 *   Entries that match no marker: buttons that were removed, moved to another page, or whose values changed.
 * @property {{id: string, name: string, ordinal: number, position: number}[]} renumbered
 *   Matched entries whose `ordinal` no longer equals the marker's position on the page.
 * @property {{id: string, name: string, journalId: string, pageId: string}[]} rehomed
 *   Matched entries whose page now belongs to a different journal.
 * @property {number} matched    Number of markers that matched an entry.
 */

/**
 * Compare approval markers on adventure pages with the entries generated from them.
 * Hand-added entries (no `ordinal`, or `variantOf`) have no marker and are ignored.
 * @param {ReadonlyArray<ApprovalPage>} pages
 * @param {ReadonlyArray<object>} entries
 * @returns {ApprovalDiff}
 */
export function diffApprovals(pages, entries) {
  const index = new EntryIndex(entries);
  const diff = { added: [], removed: [], renumbered: [], rehomed: [], matched: 0 };
  const matchedIds = new Set();
  for ( const page of pages ) {
    const markers = parseApprovalMarkers(page.html);
    index.matchMarkers(page.pageId, markers).forEach((entry, position) => {
      if ( !entry ) {
        diff.added.push({ pageId: page.pageId, page: page.name, position, approval: markers[position] });
        return;
      }
      diff.matched++;
      matchedIds.add(entry.id);
      if ( entry.ordinal !== position ) {
        diff.renumbered.push({ id: entry.id, name: entry.name, ordinal: entry.ordinal, position });
      }
      if ( entry.journalId !== page.journalId ) {
        diff.rehomed.push({ id: entry.id, name: entry.name, journalId: page.journalId, pageId: page.pageId });
      }
    });
  }
  for ( const entry of entries ) {
    if ( (entry.ordinal === null) || entry.variantOf || matchedIds.has(entry.id) ) continue;
    diff.removed.push({ id: entry.id, name: entry.name, pageId: entry.pageId, ordinal: entry.ordinal });
  }
  return diff;
}

/* -------------------------------------------- */

/**
 * Read every journal page of the installed A House Divided adventure and log how it differs from entries.mjs.
 * Must run in Foundry, as a GM.
 * @returns {Promise<ApprovalDiff>}
 */
export async function runApprovalDiff() {
  const ahd = game.modules.get(AHD_MODULE_ID);
  if ( !ahd?.active ) throw new Error(`${AHD_MODULE_ID} is not active in this world`);
  const packs = game.packs.filter(pack => (pack.metadata.packageName === AHD_MODULE_ID)
    && (pack.documentName === ADVENTURE_DOCUMENT_NAME));
  if ( !packs.length ) throw new Error(`No ${ADVENTURE_DOCUMENT_NAME} pack found in ${AHD_MODULE_ID}`);
  const pages = [];
  for ( const pack of packs ) {
    for ( const adventure of await pack.getDocuments() ) {
      for ( const journal of adventure.journal ) {
        for ( const page of journal.pages ) {
          if ( EXAMPLE_PAGE_IDS.has(page.id) ) continue;
          pages.push({ journalId: journal.id, pageId: page.id, name: page.name, html: page.text?.content ?? "" });
        }
      }
    }
  }
  const diff = diffApprovals(pages, ENTRIES);
  console.log(`A House Divided ${ahd.version}: ${pages.length} pages, ${diff.matched} approval buttons match entries.mjs`);
  for ( const [label, rows] of Object.entries({
    "Buttons with no entry (new, or values changed)": diff.added,
    "Entries with no button (removed, moved to another page, or values changed)": diff.removed,
    "Entries whose ordinal changed": diff.renumbered,
    "Entries whose page moved to another journal": diff.rehomed
  }) ) {
    if ( !rows.length ) continue;
    console.log(label);
    console.table(rows.map(row => ("approval" in row) ? { ...row, approval: JSON.stringify(row.approval) } : row));
  }
  return diff;
}
