import { FLAGS, MODULE_ID } from "./constants.mjs";
import { DARIUS_JOURNAL_ID, DARIUS_PAGE_LOCATIONS } from "./data/darius-journal.mjs";
import { buildDariusIndexContent } from "./logic/darius-journal-index.mjs";

/** Heading level of the index page's title, matching the journal's other pages. */
const INDEX_TITLE_LEVEL = 1;

/**
 * Fixed document id of the index page. A GM logged in from several browsers runs the setting's onChange in each of
 * them with the same user, so the server's id uniqueness is what keeps them from creating one page each.
 */
export const DARIUS_INDEX_PAGE_ID = "ahdRenownIndex01";

/**
 * The index pages this module created in a journal, including any made before the page had a fixed id.
 * @param {JournalEntry} journal
 * @returns {JournalEntryPage[]}
 */
function findIndexPages(journal) {
  return journal.pages.filter(page => page.getFlag(MODULE_ID, FLAGS.dariusIndex));
}

/**
 * Whether the journal already holds exactly the index pages the setting asks for.
 * @param {JournalEntry} journal
 * @param {boolean} enabled
 * @returns {boolean}
 */
function isInSync(journal, enabled) {
  const pages = findIndexPages(journal);
  return enabled ? ((pages.length === 1) && (pages[0].id === DARIUS_INDEX_PAGE_ID)) : !pages.length;
}

/* -------------------------------------------- */

/**
 * Describe where a Darius journal page is found, resolving each location's names from the world. A location whose
 * page is missing from the world is left out; one whose section heading is missing links to the page as a whole.
 * @param {ReadonlyArray<{journalId: string, pageId: string, anchor: string}>} locations
 * @returns {{uuid: string, label: string}[]}
 */
function resolveLocations(locations) {
  return locations.flatMap(({ journalId, pageId, anchor }) => {
    const page = game.journal.get(journalId)?.pages.get(pageId);
    if ( !page ) {
      console.warn(`${MODULE_ID} | Darius journal index: page ${journalId}.${pageId} not found in this world.`);
      return [];
    }
    const section = page.toc[anchor]?.text;
    if ( !section ) {
      console.warn(`${MODULE_ID} | Darius journal index: section "${anchor}" not found on "${page.name}".`);
      return [{ uuid: page.uuid, label: `${page.name} (${page.parent.name})` }];
    }
    const label = game.i18n.format("AHDRENOWN.DariusIndex.Location", {
      page: page.name, section, journal: page.parent.name
    });
    return [{ uuid: `${page.uuid}#${anchor}`, label }];
  });
}

/* -------------------------------------------- */

/**
 * Build the index page's HTML from the journal's pages in their current order.
 * @param {JournalEntry} journal
 * @returns {string}
 */
function buildIndexContent(journal) {
  const rows = journal.pages.contents
    .filter(page => DARIUS_PAGE_LOCATIONS.has(page.id))
    .sort((first, second) => first.sort - second.sort)
    .map(page => ({ pageUuid: page.uuid, locations: resolveLocations(DARIUS_PAGE_LOCATIONS.get(page.id)) }));
  return buildDariusIndexContent({
    rows,
    intro: game.i18n.localize("AHDRENOWN.DariusIndex.Intro"),
    pageHeading: game.i18n.localize("AHDRENOWN.DariusIndex.PageHeading"),
    locationHeading: game.i18n.localize("AHDRENOWN.DariusIndex.LocationHeading"),
    unknownLocation: game.i18n.localize("AHDRENOWN.DariusIndex.Unknown")
  });
}

/* -------------------------------------------- */

/**
 * Create or rebuild the GM-only index page at the top of Darius' journal, or delete it. Runs only for the active GM,
 * so a setting change seen by every client acts once.
 * @param {boolean} enabled  Whether the page should exist.
 * @returns {Promise<void>}
 */
export async function syncDariusJournalIndex(enabled) {
  if ( !game.users.activeGM?.isSelf ) return;
  const journal = game.journal.get(DARIUS_JOURNAL_ID);
  if ( !journal ) {
    if ( enabled ) ui.notifications.warn("AHDRENOWN.DariusIndex.NoJournal", { localize: true });
    return;
  }
  try {
    const unwanted = findIndexPages(journal).filter(page => !enabled || (page.id !== DARIUS_INDEX_PAGE_ID));
    if ( unwanted.length ) await journal.deleteEmbeddedDocuments("JournalEntryPage", unwanted.map(page => page.id));
    if ( !enabled ) return;
    const content = buildIndexContent(journal);
    const existing = journal.pages.get(DARIUS_INDEX_PAGE_ID);
    if ( existing ) {
      await existing.update({ "text.content": content });
      return;
    }
    const lowestSort = Math.min(0, ...journal.pages.map(page => page.sort));
    await journal.createEmbeddedDocuments("JournalEntryPage", [{
      _id: DARIUS_INDEX_PAGE_ID,
      name: game.i18n.localize("AHDRENOWN.DariusIndex.Name"),
      type: "text",
      sort: lowestSort - CONST.SORT_INTEGER_DENSITY,
      title: { show: true, level: INDEX_TITLE_LEVEL },
      text: { content },
      ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE },
      flags: { [MODULE_ID]: { [FLAGS.dariusIndex]: true } }
    }], { keepId: true });
  } catch(error) {
    if ( isInSync(journal, enabled) ) {
      console.debug(`${MODULE_ID} | Darius journal index already updated by another session.`, error);
      return;
    }
    console.error(`${MODULE_ID} | Failed to update the Darius journal index page.`, error);
    ui.notifications.error("AHDRENOWN.DariusIndex.Failed", { localize: true });
  }
}
