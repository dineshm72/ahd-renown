import { AHD_MODULE_ID, DND5E_MINIMUM_VERSION, MODULE_ID, SETTINGS } from "./constants.mjs";
import { countFactionActors } from "./faction-setup.mjs";

/**
 * Reasons the Renown and Milestones features cannot currently operate, as localization keys.
 */
export const PROBLEMS = Object.freeze({
  wrongSystem: "AHDRENOWN.Problem.WrongSystem",
  ahdInactive: "AHDRENOWN.Problem.AhdInactive",
  renownDisabled: "AHDRENOWN.Problem.RenownDisabled",
  noParty: "AHDRENOWN.Problem.NoParty",
  partyMissing: "AHDRENOWN.Problem.PartyMissing",
  factionsMissing: "AHDRENOWN.Problem.FactionsMissing"
});

/**
 * Whether the active system is a dnd5e version that supports Faction actors and Renown items.
 * @returns {boolean}
 */
export function isSupportedSystem() {
  if ( game.system.id !== "dnd5e" ) return false;
  return !foundry.utils.isNewerVersion(DND5E_MINIMUM_VERSION, game.system.version);
}

/**
 * Whether the dnd5e Renown variant rule is enabled.
 * @returns {boolean}
 */
export function isRenownEnabled() {
  return isSupportedSystem() && (game.settings.get("dnd5e", "renownScore") === true);
}

/**
 * Whether A House Divided is active and exposes the approval API this module relies on.
 * @returns {boolean}
 */
export function isAhdActive() {
  const ahd = game.modules.get(AHD_MODULE_ID);
  return !!ahd?.active && (typeof ahd.api?.adjustReputation === "function");
}

/**
 * The configured party Group actor, if it still exists.
 * @returns {Actor|null}
 */
export function getParty() {
  const partyId = game.settings.get(MODULE_ID, SETTINGS.partyActorId);
  if ( !partyId ) return null;
  const party = game.actors.get(partyId);
  return (party?.type === "group") ? party : null;
}

/**
 * What the Milestones feature is missing: AHD's journals and a party to hold its marks. Renown items only automate
 * some milestones, so Milestones do not need the Renown rule or the Faction actors.
 * @returns {string[]}  Localization keys from PROBLEMS.
 */
function getMilestoneProblems() {
  const problems = [];
  if ( !isSupportedSystem() ) problems.push(PROBLEMS.wrongSystem);
  if ( !isAhdActive() ) problems.push(PROBLEMS.ahdInactive);
  const partyId = game.settings.get(MODULE_ID, SETTINGS.partyActorId);
  if ( !partyId ) problems.push(PROBLEMS.noParty);
  else if ( !getParty() ) problems.push(PROBLEMS.partyMissing);
  return problems;
}

/**
 * Evaluate what the Renown and Milestones features need before they can do anything. Renown needs everything;
 * Milestones need only what getMilestoneProblems lists. The NPC scheduler and Darius' journal index depend on neither.
 * @returns {{ready: boolean, milestonesReady: boolean, problems: string[], party: Actor|null}}
 *   `ready` is whether Renown can operate; `problems` lists everything missing, as localization keys.
 */
export function getStatus() {
  const milestoneProblems = getMilestoneProblems();
  const problems = [...milestoneProblems];
  if ( isSupportedSystem() && !isRenownEnabled() ) problems.push(PROBLEMS.renownDisabled);
  const factions = countFactionActors();
  if ( factions.present !== factions.expected ) problems.push(PROBLEMS.factionsMissing);
  return { ready: problems.length === 0, milestonesReady: milestoneProblems.length === 0, problems, party: getParty() };
}

/**
 * Whether the Renown feature is fully operational for the current user.
 * @returns {boolean}
 */
export function isRenownOperational() {
  return game.user.isGM && getStatus().ready;
}

/**
 * Whether the Milestones feature is fully operational for the current user.
 * @returns {boolean}
 */
export function isMilestoneOperational() {
  return game.user.isGM && (getMilestoneProblems().length === 0);
}
