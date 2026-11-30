import { PAGES, STORY_ORDER } from "../data/story-order.mjs";

/**
 * Sort entries by the position of their page in a page order. Entries on the same page, and entries on pages missing
 * from the order (which go last), keep their relative order.
 * @param {ReadonlyArray<object>} entries
 * @param {ReadonlyArray<string>} pageIds  Page ids in display order.
 * @returns {object[]}
 */
export function sortByPageOrder(entries, pageIds) {
  const rank = new Map(pageIds.map((pageId, index) => [pageId, index]));
  const rankOf = entry => rank.get(entry.pageId) ?? pageIds.length;
  return entries.map((entry, index) => ({ entry, index }))
    .sort((a, b) => (rankOf(a.entry) - rankOf(b.entry)) || (a.index - b.index))
    .map(({ entry }) => entry);
}

/* -------------------------------------------- */

/**
 * The story order of the pages holding an NPC's outcomes in one manor.
 * @param {string} factionKey  AHD NPC id.
 * @param {string} realm
 * @returns {string[]}  Page ids.
 */
export function factionPageOrder(factionKey, realm) {
  return (STORY_ORDER[factionKey]?.[realm] ?? []).map(pageKey => {
    const pageId = PAGES[pageKey];
    if ( !pageId ) throw new Error(`Story order for "${factionKey}" names unknown page "${pageKey}".`);
    return pageId;
  });
}

/* -------------------------------------------- */

/**
 * Every outcome affecting an NPC, grouped by manor in the given manor order and in story order within each manor.
 * @param {ReadonlyArray<object>} entries
 * @param {string} factionKey             AHD NPC id.
 * @param {ReadonlyArray<string>} realms  Manor keys in display order.
 * @returns {object[]}
 */
export function factionEntryOrder(entries, factionKey, realms) {
  return realms.flatMap(realm => sortByPageOrder(
    entries.filter(entry => (entry.realm === realm) && Object.hasOwn(entry.approval, factionKey)),
    factionPageOrder(factionKey, realm)
  ));
}
