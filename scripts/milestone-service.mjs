import { FLAGS, MODULE_ID, SETTINGS } from "./constants.mjs";
import { postMilestoneCard } from "./chat.mjs";
import { LEVEL_THRESHOLDS, MILESTONES, STARTING_LEVEL } from "./data/milestones.mjs";
import { levelProgress, MilestoneIndex } from "./logic/milestones.mjs";
import { entryIndex, getAppliedItems, getBlockingEntry } from "./renown-service.mjs";

/** Shared lookup over all milestones. */
export const milestoneIndex = new MilestoneIndex(MILESTONES);

/** Milestone ids with a mark or unmark in progress, to ignore rapid repeated clicks. */
const pendingMilestoneIds = new Set();

/**
 * Ids of the milestones a Gamemaster marked manually on a party, ignoring ids of milestones that no longer exist.
 * @param {Actor|null} party
 * @returns {Set<string>}
 */
export function getManualMilestoneIds(party) {
  const ids = party?.getFlag(MODULE_ID, FLAGS.milestones);
  return new Set(Array.isArray(ids) ? ids.filter(id => milestoneIndex.get(id)) : []);
}

/* -------------------------------------------- */

/**
 * Everything milestone status depends on for a party. What prevents milestones is only included while exclusivity is
 * enforced, matching how outcomes are treated.
 * @param {Actor|null} party
 * @returns {{appliedEntryIds: Set<string>, manualIds: Set<string>, findEntryBlocker?: (entryId: string) => object|null}}
 */
export function getMilestoneState(party) {
  const applied = getAppliedItems(party);
  const state = { appliedEntryIds: new Set(applied.keys()), manualIds: getManualMilestoneIds(party) };
  if ( game.settings.get(MODULE_ID, SETTINGS.enforceExclusive) ) {
    state.findEntryBlocker = entryId => {
      const entry = entryIndex.get(entryId);
      return entry ? getBlockingEntry(entry, applied) : null;
    };
  }
  return state;
}

/* -------------------------------------------- */

/**
 * The party's milestone points and the level they have reached.
 * @param {object} state  Result of getMilestoneState.
 * @returns {{points: number, level: number, next: ({level: number, total: number, remaining: number}|null)}}
 */
export function getMilestoneProgress(state) {
  return levelProgress(milestoneIndex.completedIds(state).size, LEVEL_THRESHOLDS, STARTING_LEVEL);
}

/* -------------------------------------------- */

/**
 * Ids of the party's completed milestones.
 * @param {Actor|null} party
 * @returns {Set<string>}
 */
export function getCompletedMilestoneIds(party) {
  return milestoneIndex.completedIds(getMilestoneState(party));
}

/* -------------------------------------------- */

/**
 * Mark or unmark a milestone manually. A manual mark keeps the milestone complete until it is unmarked, whatever
 * happens to the outcomes linked to it.
 * @param {object} milestone
 * @param {boolean} marked
 * @param {object} options
 * @param {Actor} options.party
 * @returns {Promise<boolean>}  Whether the mark changed.
 */
export async function setMilestoneMarked(milestone, marked, { party }) {
  if ( !party ) throw new Error("A party actor is required to mark milestones.");
  if ( pendingMilestoneIds.has(milestone.id) ) return false;
  pendingMilestoneIds.add(milestone.id);
  try {
    const manual = getManualMilestoneIds(party);
    if ( manual.has(milestone.id) === marked ) return false;
    const before = getCompletedMilestoneIds(party);
    if ( marked ) manual.add(milestone.id);
    else manual.delete(milestone.id);
    await party.setFlag(MODULE_ID, FLAGS.milestones, sortedIds(manual));
    await announceMilestoneChanges(party, before);
    return true;
  } finally {
    pendingMilestoneIds.delete(milestone.id);
  }
}

/* -------------------------------------------- */

/**
 * Milestone ids in milestone number order, so the stored flag reads naturally.
 * @param {Iterable<string>} ids
 * @returns {string[]}
 */
function sortedIds(ids) {
  return Array.from(ids).sort((a, b) => milestoneIndex.get(a).number - milestoneIndex.get(b).number);
}

/* -------------------------------------------- */

/**
 * Notify about milestones completed or no longer complete since an earlier snapshot, and post their chat cards.
 * @param {Actor} party
 * @param {ReadonlySet<string>} before  Result of getCompletedMilestoneIds before the change.
 * @returns {Promise<void>}
 */
export async function announceMilestoneChanges(party, before) {
  const after = getCompletedMilestoneIds(party);
  const earned = Array.from(after).filter(id => !before.has(id));
  const lost = Array.from(before).filter(id => !after.has(id));
  if ( !earned.length && !lost.length ) return;
  const previousLevel = levelProgress(before.size, LEVEL_THRESHOLDS, STARTING_LEVEL).level;
  const progress = levelProgress(after.size, LEVEL_THRESHOLDS, STARTING_LEVEL);
  const levelReached = (progress.level > previousLevel) ? progress.level : null;
  for ( const [ids, removed] of [[lost, true], [earned, false]] ) {
    for ( const milestone of ids.map(id => milestoneIndex.get(id)) ) {
      const key = removed ? "AHDRENOWN.Notify.MilestoneRemoved" : "AHDRENOWN.Notify.MilestoneEarned";
      ui.notifications.info(game.i18n.format(key, { number: milestone.number, name: milestone.name, party: party.name }));
      await postMilestoneCard(milestone, { party, removed, progress, levelReached: removed ? null : levelReached });
    }
  }
}

/* -------------------------------------------- */

/**
 * Move manually marked milestones from one party actor to another, keeping any the destination already has.
 * @param {Actor} fromParty
 * @param {Actor} toParty
 * @returns {Promise<number>}  The number of marks moved.
 */
export async function moveMilestones(fromParty, toParty) {
  if ( !fromParty || !toParty || (fromParty === toParty) ) return 0;
  const moving = getManualMilestoneIds(fromParty);
  if ( !moving.size ) return 0;
  const merged = new Set([...getManualMilestoneIds(toParty), ...moving]);
  await toParty.setFlag(MODULE_ID, FLAGS.milestones, sortedIds(merged));
  await fromParty.unsetFlag(MODULE_ID, FLAGS.milestones);
  return moving.size;
}
