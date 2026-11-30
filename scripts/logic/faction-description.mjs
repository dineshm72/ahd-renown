import { factionEntryOrder } from "./story-order.mjs";

/**
 * Escape text for inclusion in HTML.
 * @param {string} text
 * @returns {string}
 */
function escapeHtml(text) {
  return String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\"", "&quot;");
}

/**
 * Format a delta with an explicit sign.
 * @param {number} value
 * @returns {string}
 */
function signed(value) {
  return (value >= 0) ? `+${value}` : String(value);
}

/**
 * Build a content link to the journal section containing an entry's approval button.
 * Entry names never contain brackets, so they are safe as enricher labels.
 * @param {object} entry
 * @returns {string}
 */
export function entryLink(entry) {
  const anchor = entry.anchor ? `#${entry.anchor}` : "";
  return `@UUID[JournalEntry.${entry.journalId}.JournalEntryPage.${entry.pageId}${anchor}]{${entry.name}}`;
}

/** Fixed id for the secret block, so Foundry's reveal toggle keeps working across regenerations. */
export const SECRET_BLOCK_ID = "secret-ahdRenownSrc";

/** Attribute on each listed outcome naming its entry id, used to show applied/blocked status when the sheet renders. */
export const ENTRY_ATTRIBUTE = "data-ahd-renown-entry";

/** Largest cluster of linked exclusive outcomes whose orderings are searched for one that keeps every group together. */
const MAX_SEARCHED_CLUSTER_SIZE = 8;

/**
 * Reorder entries so that outcomes sharing an exclusive group (directly, or through other members) sit next to each
 * other, at the position of the first of them; otherwise the given order is kept. Within such a cluster, members are
 * arranged so that as many groups as possible are consecutive (groups can overlap, e.g. a group of ways to kill
 * someone and a group of ways to respond to an offer), moving as little as possible from the given order.
 * @param {ReadonlyArray<object>} entries  Entries in display order.
 * @returns {object[]}
 */
export function keepExclusiveGroupsTogether(entries) {
  const position = new Map(entries.map((entry, index) => [entry, index]));
  const placed = new Set();
  const ordered = [];
  for ( const entry of entries ) {
    if ( placed.has(entry) ) continue;
    const cluster = [];
    const pending = [entry];
    placed.add(entry);
    while ( pending.length ) {
      const member = pending.shift();
      cluster.push(member);
      for ( const other of entries ) {
        if ( placed.has(other) || !other.exclusive.some(group => member.exclusive.includes(group)) ) continue;
        placed.add(other);
        pending.push(other);
      }
    }
    cluster.sort((first, second) => position.get(first) - position.get(second));
    ordered.push(...arrangeCluster(cluster));
  }
  return ordered;
}

/* -------------------------------------------- */

/**
 * Find the ordering of a cluster with the most consecutive groups, and among those the fewest pairs out of the given
 * order. Clusters larger than MAX_SEARCHED_CLUSTER_SIZE keep the given order.
 * @param {object[]} cluster  Linked exclusive outcomes, in display order.
 * @returns {object[]}
 */
function arrangeCluster(cluster) {
  const groups = Array.from(new Set(cluster.flatMap(entry => entry.exclusive)))
    .map(group => cluster.filter(entry => entry.exclusive.includes(group)))
    .filter(members => members.length > 1);
  const consecutiveCount = order => groups.filter(members => {
    const positions = members.map(member => order.indexOf(member));
    return (Math.max(...positions) - Math.min(...positions)) === (members.length - 1);
  }).length;
  if ( (consecutiveCount(cluster) === groups.length) || (cluster.length > MAX_SEARCHED_CLUSTER_SIZE) ) return cluster;

  const rank = new Map(cluster.map((entry, index) => [entry, index]));
  const inversions = order => order.reduce((count, entry, index) => count
    + order.slice(index + 1).filter(later => rank.get(later) < rank.get(entry)).length, 0);
  let best = { order: cluster, consecutive: consecutiveCount(cluster), inversions: 0 };
  const search = (order, remaining) => {
    if ( !remaining.length ) {
      const candidate = { order, consecutive: consecutiveCount(order), inversions: inversions(order) };
      if ( (candidate.consecutive > best.consecutive)
        || ((candidate.consecutive === best.consecutive) && (candidate.inversions < best.inversions)) ) best = candidate;
      return;
    }
    for ( const entry of remaining ) search([...order, entry], remaining.filter(other => other !== entry));
  };
  search([], cluster);
  return best.order;
}

/**
 * Build the HTML description for a Faction actor: a link to the NPC's biography, then every place in the adventure
 * where that NPC's approval can change, grouped by manor, each linking to the section containing the button.
 * Mutually exclusive outcomes are listed together so they can be outlined when the sheet renders.
 * Everything is inside a secret block, which Foundry only shows to the actor's owners (normally just the GM).
 * @param {object} options
 * @param {object} options.faction                    The faction definition.
 * @param {ReadonlyArray<object>} options.entries     All renown entries, in document order.
 * @param {ReadonlyArray<{key: string, label: string}>} options.realms  Realms in display order.
 * @param {string[]} options.biographyUuids           UUIDs of the NPC's biography pages.
 * @param {string} options.heading                    Localized heading for the approval list.
 * @returns {string}
 */
export function buildFactionDescription({ faction, entries, realms, biographyUuids, heading }) {
  const sections = realms.map(realm => {
    const items = keepExclusiveGroupsTogether(factionEntryOrder(entries, faction.key, [realm.key]))
      .map(entry => `<li ${ENTRY_ATTRIBUTE}="${escapeHtml(entry.id)}">${entryLink(entry)} `
        + `(${signed(entry.approval[faction.key])})</li>`);
    if ( !items.length ) return "";
    return `<h4>${escapeHtml(realm.label)}</h4><ul>${items.join("")}</ul>`;
  }).join("");
  const biographies = biographyUuids.map(uuid => `<p>@UUID[${uuid}]</p>`).join("");
  return `<section class="secret" id="${SECRET_BLOCK_ID}">${biographies}`
    + `<h3>${escapeHtml(heading)}</h3>${sections}</section>`;
}
