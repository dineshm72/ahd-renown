import { AHD_MODULE_ID, FLAGS, ITEM_ICONS, MODULE_ID, SETTINGS } from "./constants.mjs";
import { ENTRIES } from "./data/entries.mjs";
import { FACTIONS_BY_KEY } from "./data/factions.mjs";
import { EntryIndex, sourceTitles, toRenownModifiers } from "./logic/entry-index.mjs";
import { postRenownCard } from "./chat.mjs";
import { announceMilestoneChanges, getCompletedMilestoneIds } from "./milestone-service.mjs";

/** Shared lookup over all renown entries. */
export const entryIndex = new EntryIndex(ENTRIES);

/** Entry ids with an apply or remove operation in progress, to ignore rapid repeated clicks. */
const pendingEntryIds = new Set();

/**
 * Renown items this module created on an actor, grouped by entry id and ordered oldest first.
 * @param {Actor} party
 * @returns {Map<string, Item[]>}
 */
export function getAppliedItems(party) {
  const applied = new Map();
  for ( const item of party?.itemTypes.renown ?? [] ) {
    const entryId = item.getFlag(MODULE_ID, FLAGS.entryId);
    if ( !entryId ) continue;
    const items = applied.get(entryId) ?? [];
    items.push(item);
    applied.set(entryId, items);
  }
  for ( const items of applied.values() ) items.sort((a, b) => (a._stats.createdTime ?? 0) - (b._stats.createdTime ?? 0));
  return applied;
}

/* -------------------------------------------- */

/**
 * The party's total renown with each faction identifier, including renown items not created by this module.
 * @param {Actor} party
 * @returns {Map<string, number>}
 */
export function getRenownTotals(party) {
  const totals = new Map();
  for ( const item of party?.itemTypes.renown ?? [] ) {
    for ( const { faction, value } of item.system.modifiers ?? [] ) {
      if ( !faction || !value ) continue;
      totals.set(faction, (totals.get(faction) ?? 0) + value);
    }
  }
  return totals;
}

/* -------------------------------------------- */

/**
 * The applied entry that prevents this entry from being applied, if exclusivity is enforced.
 * @param {object} entry
 * @param {Map<string, Item[]>} applied  Result of getAppliedItems.
 * @returns {object|null}
 */
export function getBlockingEntry(entry, applied) {
  if ( !game.settings.get(MODULE_ID, SETTINGS.enforceExclusive) ) return null;
  return entryIndex.findBlocker(entry, applied.keys());
}

/* -------------------------------------------- */

/**
 * The entries required before this entry can be applied, if none of them is applied yet and exclusivity is enforced.
 * @param {object} entry
 * @param {Map<string, Item[]>} applied  Result of getAppliedItems.
 * @returns {object[]}
 */
export function getUnmetRequirements(entry, applied) {
  if ( !game.settings.get(MODULE_ID, SETTINGS.enforceExclusive) ) return [];
  return entryIndex.findUnmetRequirements(entry, applied.keys());
}

/* -------------------------------------------- */

/**
 * Describe what an entry is waiting for, e.g. "Reverie's End", for tooltips and notifications.
 * @param {object[]} requirements  Result of getUnmetRequirements.
 * @returns {string}
 */
export function formatRequirements(requirements) {
  return new Intl.ListFormat(game.i18n.lang, { type: "disjunction" }).format(sourceTitles(requirements));
}

/* -------------------------------------------- */

/**
 * Build the Renown item data for an entry.
 * @param {object} entry
 * @param {boolean} withApproval  Whether AHD approval was changed alongside this renown.
 * @param {string|null} [impliedBy]  Id of the entry whose application applied this one automatically.
 * @returns {object}
 */
export function buildRenownItemData(entry, withApproval, impliedBy=null) {
  const net = Object.values(entry.approval).reduce((sum, value) => sum + value, 0);
  const pageUuid = `JournalEntry.${entry.journalId}.JournalEntryPage.${entry.pageId}`;
  return {
    name: entry.name,
    type: "renown",
    img: (net < 0) ? ITEM_ICONS.negative : ITEM_ICONS.positive,
    system: {
      description: { value: `<p>@UUID[${pageUuid}]</p>` },
      modifiers: toRenownModifiers(entry.approval, FACTIONS_BY_KEY)
    },
    flags: { [MODULE_ID]: { [FLAGS.entryId]: entry.id, [FLAGS.withApproval]: withApproval, [FLAGS.impliedBy]: impliedBy } }
  };
}

/* -------------------------------------------- */

/**
 * Change AHD approval by an entry's deltas, using AHD's own adjustment function.
 * @param {Record<string, number>} approval
 * @param {number} direction  1 to apply the deltas, -1 to reverse them.
 * @returns {Promise<void>}
 */
export async function adjustApproval(approval, direction) {
  const adjust = game.modules.get(AHD_MODULE_ID)?.api?.adjustReputation;
  if ( typeof adjust !== "function" ) throw new Error("A House Divided's approval API is not available.");
  // Sequential: each adjustment reads and rewrites the whole approval setting.
  for ( const [npcKey, delta] of Object.entries(approval) ) {
    if ( delta !== 0 ) await adjust(npcKey, direction * delta);
  }
}

/* -------------------------------------------- */

/**
 * Run an operation for an entry unless one is already in progress for it.
 * @param {string} entryId
 * @param {() => Promise<*>} operation
 * @returns {Promise<*>}
 */
async function withEntryLock(entryId, operation) {
  if ( pendingEntryIds.has(entryId) ) return;
  pendingEntryIds.add(entryId);
  try {
    return await operation();
  } finally {
    pendingEntryIds.delete(entryId);
  }
}

/* -------------------------------------------- */

/**
 * Apply an entry: create its Renown item on the party, optionally changing AHD approval too. Entries it implies are
 * applied in the same mode unless they are already applied.
 * @param {object} entry
 * @param {object} options
 * @param {Actor} options.party
 * @param {boolean} [options.withApproval=false]
 * @param {string|null} [options.impliedBy]  Id of the entry this application is a consequence of.
 * @returns {Promise<Item|void>}  The created item, or nothing if the entry could not be applied.
 */
export async function applyEntry(entry, { party, withApproval=false, impliedBy=null }) {
  if ( !party ) throw new Error("A party actor is required to apply renown.");
  return withEntryLock(entry.id, async () => {
    const applied = getAppliedItems(party);
    if ( !entry.repeatable && applied.has(entry.id) ) {
      ui.notifications.warn(game.i18n.format("AHDRENOWN.Notify.AlreadyApplied", { name: entry.name }));
      return;
    }
    const blocker = getBlockingEntry(entry, applied);
    if ( blocker ) {
      ui.notifications.warn(game.i18n.format("AHDRENOWN.Notify.Blocked", { name: entry.name, blocker: blocker.name }));
      return;
    }
    const requirements = getUnmetRequirements(entry, applied);
    if ( requirements.length ) {
      ui.notifications.warn(game.i18n.format("AHDRENOWN.Notify.Requires", {
        name: entry.name, requirement: formatRequirements(requirements)
      }));
      return;
    }
    const milestonesBefore = getCompletedMilestoneIds(party);
    const [item] = await party.createEmbeddedDocuments("Item", [buildRenownItemData(entry, withApproval, impliedBy)]);
    if ( withApproval ) await adjustApproval(entry.approval, 1);
    ui.notifications.info(game.i18n.format("AHDRENOWN.Notify.Applied", { name: entry.name, party: party.name }));
    await postRenownCard(entry, { party, removed: false, withApproval });
    await announceMilestoneChanges(party, milestonesBefore);
    for ( const implied of entryIndex.impliedBy(entry) ) {
      if ( !getAppliedItems(party).has(implied.id) ) {
        await applyEntry(implied, { party, withApproval, impliedBy: entry.id });
      }
    }
    return item;
  });
}

/* -------------------------------------------- */

/**
 * Remove the most recently applied Renown item for an entry, reversing AHD approval if it was applied with approval.
 * Entries it implied are removed too, if they were applied automatically because of it.
 * @param {object} entry
 * @param {object} options
 * @param {Actor} options.party
 * @returns {Promise<boolean>}  Whether an item was removed.
 */
export async function removeEntry(entry, { party }) {
  if ( !party ) throw new Error("A party actor is required to remove renown.");
  const removed = await withEntryLock(entry.id, async () => {
    const item = getAppliedItems(party).get(entry.id)?.at(-1);
    if ( !item ) return false;
    const withApproval = item.getFlag(MODULE_ID, FLAGS.withApproval) === true;
    const milestonesBefore = getCompletedMilestoneIds(party);
    await item.delete();
    if ( withApproval ) await adjustApproval(entry.approval, -1);
    ui.notifications.info(game.i18n.format("AHDRENOWN.Notify.Removed", { name: entry.name, party: party.name }));
    await postRenownCard(entry, { party, removed: true, withApproval });
    await announceMilestoneChanges(party, milestonesBefore);
    return true;
  });
  if ( removed !== true ) return false;
  for ( const implied of entryIndex.impliedBy(entry) ) {
    const items = getAppliedItems(party).get(implied.id) ?? [];
    if ( items.some(item => item.getFlag(MODULE_ID, FLAGS.impliedBy) === entry.id) ) await removeEntry(implied, { party });
  }
  return true;
}

/* -------------------------------------------- */

/**
 * Move every Renown item created by this module from one party actor to another. AHD approval is not touched.
 * Non-repeatable entries already present on the destination are not duplicated.
 * @param {Actor} fromParty
 * @param {Actor} toParty
 * @returns {Promise<number>}  The number of items moved.
 */
export async function moveRenown(fromParty, toParty) {
  if ( !fromParty || !toParty || (fromParty === toParty) ) return 0;
  const destination = getAppliedItems(toParty);
  const toCreate = [];
  const toDelete = [];
  for ( const [entryId, items] of getAppliedItems(fromParty) ) {
    const entry = entryIndex.get(entryId);
    for ( const item of items ) {
      toDelete.push(item.id);
      if ( !entry?.repeatable && destination.has(entryId) ) continue;
      toCreate.push(item.toObject());
    }
  }
  if ( !toDelete.length ) return 0;
  for ( const data of toCreate ) delete data._id;
  await toParty.createEmbeddedDocuments("Item", toCreate);
  await fromParty.deleteEmbeddedDocuments("Item", toDelete);
  return toCreate.length;
}

/* -------------------------------------------- */

/**
 * Rename Renown items created by this module whose entry has since been renamed.
 * @param {Actor} party
 * @returns {Promise<number>}  The number of items renamed.
 */
export async function syncItemNames(party) {
  const updates = [];
  for ( const [entryId, items] of getAppliedItems(party) ) {
    const entry = entryIndex.get(entryId);
    if ( !entry ) continue;
    for ( const item of items ) {
      if ( item.name !== entry.name ) updates.push({ _id: item.id, name: entry.name });
    }
  }
  if ( updates.length ) await party.updateEmbeddedDocuments("Item", updates);
  return updates.length;
}
