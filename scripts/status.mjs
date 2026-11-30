import { AHD_MODULE_ID, DND5E_MINIMUM_VERSION, MODULE_ID, SETTINGS } from "./constants.mjs";

/**
 * Reasons the module cannot currently operate, as localization keys.
 */
export const PROBLEMS = Object.freeze({
  wrongSystem: "AHDRENOWN.Problem.WrongSystem",
  ahdInactive: "AHDRENOWN.Problem.AhdInactive",
  renownDisabled: "AHDRENOWN.Problem.RenownDisabled",
  noParty: "AHDRENOWN.Problem.NoParty",
  partyMissing: "AHDRENOWN.Problem.PartyMissing"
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
 * Evaluate everything the module needs before it can do anything.
 * @returns {{ready: boolean, problems: string[], party: Actor|null}}
 */
export function getStatus() {
  const problems = [];
  if ( !isSupportedSystem() ) problems.push(PROBLEMS.wrongSystem);
  if ( !isAhdActive() ) problems.push(PROBLEMS.ahdInactive);
  if ( isSupportedSystem() && !isRenownEnabled() ) problems.push(PROBLEMS.renownDisabled);
  const partyId = game.settings.get(MODULE_ID, SETTINGS.partyActorId);
  const party = getParty();
  if ( !partyId ) problems.push(PROBLEMS.noParty);
  else if ( !party ) problems.push(PROBLEMS.partyMissing);
  return { ready: problems.length === 0, problems, party };
}

/**
 * Whether the module is fully operational for the current user.
 * @returns {boolean}
 */
export function isOperational() {
  return game.user.isGM && getStatus().ready;
}
