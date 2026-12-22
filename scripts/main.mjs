import { onRenderChatMessage } from "./chat.mjs";
import { AHD_TRACKER_RENDER_HOOK, FLAGS, MODULE_ID } from "./constants.mjs";
import { ENTRIES } from "./data/entries.mjs";
import { FACTIONS } from "./data/factions.mjs";
import { MILESTONES } from "./data/milestones.mjs";
import { onRenderMilestonePage, refreshMilestones } from "./milestone-journal.mjs";
import {
  getMilestoneProgress, getMilestoneState, milestoneIndex, moveMilestones, setMilestoneMarked
} from "./milestone-service.mjs";
import { setupFactions } from "./faction-setup.mjs";
import { onRenderFactionActorSheet, refreshFactionSheets } from "./faction-sheet-status.mjs";
import { onRenderJournalEntryPageSheet, refreshControls, rerenderOpenJournals } from "./journal-buttons.mjs";
import { registerQuenchTests } from "./quench.mjs";
import { applyEntry, entryIndex, getAppliedItems, moveRenown, removeEntry, syncItemNames } from "./renown-service.mjs";
import { orderPartyRenownLists, sectionZeroRenownItems } from "./renown-list-order.mjs";
import { createSchedulerMacro, runScheduler } from "./scheduler.mjs";
import {
  autoDetectParty, onRenderSettingsConfig, REBUILD_HOOK, registerSettings, STATE_CHANGED_HOOK
} from "./settings.mjs";
import { getParty, getStatus } from "./status.mjs";
import { onRenderApprovalTracker, rerenderApprovalTracker } from "./tracker-indicator.mjs";

/** dnd5e world setting that enables Faction actors and Renown items. */
const RENOWN_SETTING_KEY = "dnd5e.renownScore";

/** Application id of core's Game Settings window. */
const SETTINGS_CONFIG_APP_ID = "settings-config";

/** Milliseconds to wait after the last Faction actor change before rebuilding. */
const FACTION_REBUILD_DELAY_MS = 100;

Hooks.once("init", () => {
  registerSettings();
  registerQuenchTests();
  makeFactionSheetsResizable();
  orderPartyRenownLists();
  sectionZeroRenownItems();
});

/**
 * dnd5e's Faction actor sheet is fixed-size; the approval lists this module adds are long, so allow resizing.
 */
function makeFactionSheetsResizable() {
  const FactionActorSheet = globalThis.dnd5e?.applications?.actor?.FactionActorSheet;
  if ( !FactionActorSheet ) {
    console.warn(`${MODULE_ID} | dnd5e FactionActorSheet not found; faction sheets stay fixed-size.`);
    return;
  }
  FactionActorSheet.DEFAULT_OPTIONS.window.resizable = true;
}

Hooks.once("ready", async () => {
  game.modules.get(MODULE_ID).api = {
    ENTRIES,
    FACTIONS,
    entryIndex,
    getParty,
    getStatus,
    getAppliedItems,
    applyEntry,
    removeEntry,
    moveRenown,
    setupFactions,
    syncItemNames,
    MILESTONES,
    milestoneIndex,
    getMilestoneState,
    getMilestoneProgress,
    setMilestoneMarked,
    moveMilestones,
    schedule: runScheduler,
    createSchedulerMacro
  };
  await autoDetectParty();
  await renameOutdatedItems();
});

/**
 * Bring the party's Renown item names up to date with renamed entries. Runs once per load, by the active GM only.
 * @returns {Promise<void>}
 */
async function renameOutdatedItems() {
  const party = getParty();
  if ( !party || !game.users.activeGM?.isSelf ) return;
  try {
    const renamed = await syncItemNames(party);
    if ( renamed ) console.info(`${MODULE_ID} | Renamed ${renamed} renown item(s) on "${party.name}" to match updated outcome names.`);
  } catch(error) {
    console.error(`${MODULE_ID} | Failed to rename outdated renown items.`, error);
  }
}

Hooks.on("renderJournalEntryPageSheet", onRenderJournalEntryPageSheet);
Hooks.on("renderJournalEntryPageSheet", onRenderMilestonePage);
Hooks.on(AHD_TRACKER_RENDER_HOOK, onRenderApprovalTracker);
Hooks.on("renderSettingsConfig", onRenderSettingsConfig);
Hooks.on("renderFactionActorSheet", onRenderFactionActorSheet);
Hooks.on("renderChatMessageHTML", onRenderChatMessage);

/* -------------------------------------------- */
/*  State Change Propagation                    */
/* -------------------------------------------- */

/**
 * Whether an item change affects the configured party's renown.
 * @param {Item} item
 * @returns {boolean}
 */
function isPartyRenownItem(item) {
  return (item.type === "renown") && !!item.parent && (item.parent === getParty());
}

for ( const hook of ["createItem", "updateItem", "deleteItem"] ) {
  Hooks.on(hook, item => {
    if ( isPartyRenownItem(item) ) Hooks.callAll(STATE_CHANGED_HOOK);
  });
}

/**
 * Whether an actor is one of the Faction actors this module manages, which count toward setup.
 * @param {Actor} actor
 * @returns {boolean}
 */
function isManagedFactionActor(actor) {
  return (actor.type === "faction") && !!actor.getFlag(MODULE_ID, FLAGS.factionKey);
}

/** Rebuild once after faction setup creates or updates many Faction actors in a row. */
const rebuildAfterFactionChanges = foundry.utils.debounce(() => Hooks.callAll(REBUILD_HOOK), FACTION_REBUILD_DELAY_MS);

for ( const hook of ["createActor", "deleteActor"] ) {
  Hooks.on(hook, actor => {
    if ( isManagedFactionActor(actor) ) rebuildAfterFactionChanges();
    if ( actor.type !== "group" ) return;
    Hooks.callAll(REBUILD_HOOK);
    if ( hook === "createActor" ) autoDetectParty();
  });
}

Hooks.on("updateActor", (actor, changes) => {
  if ( isManagedFactionActor(actor) && foundry.utils.hasProperty(changes, `flags.${MODULE_ID}`) ) {
    rebuildAfterFactionChanges();
  }
  if ( (actor.type === "group") && ("name" in changes) ) autoDetectParty();
  const milestonesChanged = foundry.utils.hasProperty(changes, `flags.${MODULE_ID}.${FLAGS.milestones}`);
  if ( milestonesChanged && (actor === getParty()) ) Hooks.callAll(STATE_CHANGED_HOOK);
});

for ( const hook of ["createSetting", "updateSetting"] ) {
  Hooks.on(hook, setting => {
    if ( setting.key === RENOWN_SETTING_KEY ) Hooks.callAll(REBUILD_HOOK);
  });
}

Hooks.on(STATE_CHANGED_HOOK, () => {
  refreshControls();
  refreshMilestones();
  refreshFactionSheets();
  rerenderApprovalTracker();
});

Hooks.on(REBUILD_HOOK, () => {
  rerenderOpenJournals();
  refreshFactionSheets();
  rerenderApprovalTracker();
  const config = foundry.applications.instances.get(`${MODULE_ID}-config`);
  if ( config?.rendered ) config.render();
  // Refresh only the setup state, so unsaved changes in the Game Settings window are not discarded by a re-render.
  const settingsConfig = foundry.applications.instances.get(SETTINGS_CONFIG_APP_ID);
  if ( settingsConfig?.rendered ) onRenderSettingsConfig(settingsConfig, settingsConfig.element);
});
