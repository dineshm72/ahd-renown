import {
  BUTTON_LAYOUTS, CHAT_CARD_MODES, CSS, DEFAULT_PARTY_NAMES, EXCLUSIVE_OUTLINE_MODES, MODULE_ID, SETTING_DEFAULTS, SETTINGS
} from "./constants.mjs";
import { getSetupChecks, RenownConfigApp } from "./config-app.mjs";
import { syncDariusJournalIndex } from "./darius-journal-index.mjs";
import { createSchedulerMacro } from "./scheduler.mjs";
import { getStatus, isAhdActive, PROBLEMS } from "./status.mjs";

/** Hook fired whenever anything that affects button or tracker state changes. */
export const STATE_CHANGED_HOOK = `${MODULE_ID}.stateChanged`;

/** Hook fired when journal buttons must be rebuilt rather than refreshed. */
export const REBUILD_HOOK = `${MODULE_ID}.rebuild`;

/** Section entry standing for the scheduler macro button, which is added to the settings tab rather than registered. */
const SCHEDULER_MACRO_ENTRY = "schedulerMacro";

/** Features whose settings sections are locked until their requirements are met. */
const GATED_FEATURES = Object.freeze({ renown: "renown", milestones: "milestones" });

/**
 * The note shown in a locked section, naming only what that feature is missing.
 * @param {string} feature      One of GATED_FEATURES.
 * @param {string[]} problems   Localization keys of everything missing, from getStatus.
 * @returns {string}            Localization key of the note.
 */
function getLockedNote(feature, problems) {
  if ( feature === GATED_FEATURES.renown ) return "AHDRENOWN.Settings.Locked.Renown";
  const ahdMissing = problems.includes(PROBLEMS.ahdInactive);
  const partyMissing = problems.includes(PROBLEMS.noParty) || problems.includes(PROBLEMS.partyMissing);
  if ( ahdMissing && partyMissing ) return "AHDRENOWN.Settings.Locked.MilestonesAhdParty";
  if ( ahdMissing ) return "AHDRENOWN.Settings.Locked.MilestonesAhd";
  if ( partyMissing ) return "AHDRENOWN.Settings.Locked.MilestonesParty";
  return PROBLEMS.wrongSystem;
}

/**
 * A titled section of this module's tab in the Game Settings window.
 * @typedef {object} SettingSection
 * @property {string} label          Localization key of the section title.
 * @property {string[]} entries      Setting or menu keys, or SCHEDULER_MACRO_ENTRY, in display order.
 * @property {string} [feature]      One of GATED_FEATURES: the section is locked until that feature can operate.
 */

/**
 * Sections of this module's tab in the Game Settings window, in display order.
 * @type {SettingSection[]}
 */
const SETTING_SECTIONS = [
  { label: "AHDRENOWN.Settings.Section.Setup", entries: [SETTINGS.configMenu] },
  {
    label: "AHDRENOWN.Settings.Section.Renown",
    entries: [
      SETTINGS.injectButtons, SETTINGS.buttonLayout, SETTINGS.exclusiveOutline, SETTINGS.enforceExclusive,
      SETTINGS.chatCards
    ],
    feature: GATED_FEATURES.renown
  },
  {
    label: "AHDRENOWN.Settings.Section.Milestones",
    entries: [SETTINGS.milestoneTracking, SETTINGS.milestoneChatCards],
    feature: GATED_FEATURES.milestones
  },
  { label: "AHDRENOWN.Settings.Section.Scheduler", entries: [SCHEDULER_MACRO_ENTRY] },
  { label: "AHDRENOWN.Settings.Section.QualityOfLife", entries: [SETTINGS.dariusJournalIndex] }
];

/**
 * Where mutually exclusive outcomes are outlined once one of them is applied. A saved value that is no longer
 * recognized, such as one saved by an earlier version, counts as the default.
 * @returns {string}  One of EXCLUSIVE_OUTLINE_MODES.
 */
export function getExclusiveOutlineMode() {
  const mode = game.settings.get(MODULE_ID, SETTINGS.exclusiveOutline);
  return Object.values(EXCLUSIVE_OUTLINE_MODES).includes(mode) ? mode : SETTING_DEFAULTS[SETTINGS.exclusiveOutline];
}

/* -------------------------------------------- */

/**
 * Register module settings and the configuration menu.
 */
export function registerSettings() {
  game.settings.registerMenu(MODULE_ID, SETTINGS.configMenu, {
    name: "AHDRENOWN.Settings.Config.Name",
    label: "AHDRENOWN.Settings.Config.Label",
    hint: "AHDRENOWN.Settings.Config.Hint",
    icon: "fa-solid fa-wreath-laurel",
    type: RenownConfigApp,
    restricted: true
  });

  game.settings.register(MODULE_ID, SETTINGS.partyActorId, {
    scope: "world",
    config: false,
    type: String,
    default: SETTING_DEFAULTS[SETTINGS.partyActorId],
    onChange: () => Hooks.callAll(REBUILD_HOOK)
  });

  game.settings.register(MODULE_ID, SETTINGS.partyChosenByGM, {
    scope: "world",
    config: false,
    type: Boolean,
    default: SETTING_DEFAULTS[SETTINGS.partyChosenByGM]
  });

  game.settings.register(MODULE_ID, SETTINGS.injectButtons, {
    name: "AHDRENOWN.Settings.InjectButtons.Name",
    hint: "AHDRENOWN.Settings.InjectButtons.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: SETTING_DEFAULTS[SETTINGS.injectButtons],
    onChange: () => Hooks.callAll(REBUILD_HOOK)
  });

  game.settings.register(MODULE_ID, SETTINGS.buttonLayout, {
    name: "AHDRENOWN.Settings.ButtonLayout.Name",
    hint: "AHDRENOWN.Settings.ButtonLayout.Hint",
    scope: "world",
    config: true,
    type: String,
    choices: {
      [BUTTON_LAYOUTS.all]: "AHDRENOWN.Settings.ButtonLayout.All",
      [BUTTON_LAYOUTS.combined]: "AHDRENOWN.Settings.ButtonLayout.Combined"
    },
    default: SETTING_DEFAULTS[SETTINGS.buttonLayout],
    onChange: () => Hooks.callAll(REBUILD_HOOK)
  });

  game.settings.register(MODULE_ID, SETTINGS.exclusiveOutline, {
    name: "AHDRENOWN.Settings.ExclusiveOutline.Name",
    hint: "AHDRENOWN.Settings.ExclusiveOutline.Hint",
    scope: "world",
    config: true,
    type: String,
    choices: {
      [EXCLUSIVE_OUTLINE_MODES.none]: "AHDRENOWN.Settings.ExclusiveOutline.None",
      [EXCLUSIVE_OUTLINE_MODES.factions]: "AHDRENOWN.Settings.ExclusiveOutline.Factions",
      [EXCLUSIVE_OUTLINE_MODES.factionsAndJournals]: "AHDRENOWN.Settings.ExclusiveOutline.FactionsAndJournals"
    },
    default: SETTING_DEFAULTS[SETTINGS.exclusiveOutline],
    onChange: () => Hooks.callAll(REBUILD_HOOK)
  });

  game.settings.register(MODULE_ID, SETTINGS.enforceExclusive, {
    name: "AHDRENOWN.Settings.EnforceExclusive.Name",
    hint: "AHDRENOWN.Settings.EnforceExclusive.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: SETTING_DEFAULTS[SETTINGS.enforceExclusive],
    onChange: () => Hooks.callAll(STATE_CHANGED_HOOK)
  });

  game.settings.register(MODULE_ID, SETTINGS.chatCards, {
    name: "AHDRENOWN.Settings.ChatCards.Name",
    hint: "AHDRENOWN.Settings.ChatCards.Hint",
    scope: "world",
    config: true,
    type: String,
    choices: {
      [CHAT_CARD_MODES.off]: "AHDRENOWN.Settings.ChatCards.Off",
      [CHAT_CARD_MODES.gm]: "AHDRENOWN.Settings.ChatCards.GM",
      [CHAT_CARD_MODES.everyone]: "AHDRENOWN.Settings.ChatCards.Everyone"
    },
    default: SETTING_DEFAULTS[SETTINGS.chatCards]
  });

  game.settings.register(MODULE_ID, SETTINGS.milestoneTracking, {
    name: "AHDRENOWN.Settings.MilestoneTracking.Name",
    hint: "AHDRENOWN.Settings.MilestoneTracking.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: SETTING_DEFAULTS[SETTINGS.milestoneTracking],
    onChange: () => Hooks.callAll(REBUILD_HOOK)
  });

  game.settings.register(MODULE_ID, SETTINGS.milestoneChatCards, {
    name: "AHDRENOWN.Settings.MilestoneChatCards.Name",
    hint: "AHDRENOWN.Settings.MilestoneChatCards.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: SETTING_DEFAULTS[SETTINGS.milestoneChatCards]
  });

  game.settings.register(MODULE_ID, SETTINGS.dariusJournalIndex, {
    name: "AHDRENOWN.Settings.DariusJournalIndex.Name",
    hint: "AHDRENOWN.Settings.DariusJournalIndex.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: SETTING_DEFAULTS[SETTINGS.dariusJournalIndex],
    onChange: enabled => syncDariusJournalIndex(enabled)
  });
}

/* -------------------------------------------- */

/**
 * Automatically select the party while no party is selected and the GM has never saved a choice in the Party &
 * Factions menu. Selects a group actor only if it is the single group actor named "Party" or "Group", so worlds
 * with other naming conventions are left alone. Runs at startup and whenever group actors are created or renamed.
 * @returns {Promise<void>}
 */
export async function autoDetectParty() {
  if ( !game.users.activeGM?.isSelf ) return;
  if ( game.settings.get(MODULE_ID, SETTINGS.partyChosenByGM) ) return;
  if ( game.settings.get(MODULE_ID, SETTINGS.partyActorId) ) return;
  const candidates = game.actors.filter(actor => (actor.type === "group") && DEFAULT_PARTY_NAMES.includes(actor.name));
  if ( candidates.length !== 1 ) return;
  await game.settings.set(MODULE_ID, SETTINGS.partyActorId, candidates[0].id);
  console.info(`${MODULE_ID} | Selected "${candidates[0].name}" as the party actor.`);
}

/* -------------------------------------------- */

/**
 * Arrange this module's tab in the Game Settings window into titled sections with the scheduler macro button, then
 * show the setup state. Also called for an already rendered window when the setup state may have changed, so it
 * updates the tab in place instead of re-rendering, which would discard unsaved changes.
 * @param {foundry.applications.settings.SettingsConfig} app
 * @param {HTMLElement} html
 */
export function onRenderSettingsConfig(app, html) {
  const section = html.querySelector(`section[data-tab="${MODULE_ID}"]`);
  if ( !section ) return;
  arrangeSettingSections(section);
  refreshSetupState(section);
}

/* -------------------------------------------- */

/**
 * Move this module's settings and menus into titled fieldsets, in SETTING_SECTIONS order. Sections with nothing
 * visible to the current user are left out.
 * @param {HTMLElement} section  This module's tab in the Game Settings window.
 */
function arrangeSettingSections(section) {
  if ( section.classList.contains(CSS.settingsArranged) ) return;
  section.classList.add(CSS.settingsArranged);
  for ( const { label, entries, feature } of SETTING_SECTIONS ) {
    const groups = entries.map(entry => findSettingGroup(section, entry)).filter(Boolean);
    if ( !groups.length ) continue;
    const fieldset = document.createElement("fieldset");
    fieldset.classList.add(CSS.settingsSection);
    const legend = document.createElement("legend");
    legend.textContent = game.i18n.localize(label);
    fieldset.append(legend);
    if ( feature ) {
      fieldset.classList.add(CSS.settingsRequiresSetup);
      fieldset.dataset.feature = feature;
      const note = document.createElement("p");
      note.classList.add(CSS.settingsLockedNote);
      const icon = document.createElement("i");
      icon.classList.add("fa-solid", "fa-lock");
      icon.inert = true;
      note.append(icon, " ", document.createElement("span"));
      fieldset.append(note);
    }
    fieldset.append(...groups);
    section.append(fieldset);
  }
}

/* -------------------------------------------- */

/**
 * Show the setup state in this module's tab: the status icon on the Party & Factions menu, the lock on each feature's
 * section until that feature can operate, and, for Gamemasters, the list of what is missing at the top of the tab.
 * Locked settings keep their saved values, since Foundry does not submit disabled fields.
 * @param {HTMLElement} section  This module's tab in the Game Settings window.
 */
function refreshSetupState(section) {
  const checks = getSetupChecks();
  const setupComplete = checks.every(check => check.ok);
  const status = getStatus();
  const featureReady = {
    [GATED_FEATURES.renown]: status.ready,
    [GATED_FEATURES.milestones]: status.milestonesReady
  };

  for ( const fieldset of section.querySelectorAll(`.${CSS.settingsRequiresSetup}`) ) {
    const feature = fieldset.dataset.feature;
    const ready = featureReady[feature];
    fieldset.disabled = !ready;
    const note = fieldset.querySelector(`.${CSS.settingsLockedNote}`);
    note.hidden = ready;
    if ( !ready ) note.querySelector("span").textContent = game.i18n.localize(getLockedNote(feature, status.problems));
  }

  section.querySelector(`.${CSS.setupStatus}`)?.remove();
  const menuLabel = section.querySelector(`button[data-key="${MODULE_ID}.${SETTINGS.configMenu}"]`)
    ?.closest(".form-group")?.querySelector("label");
  menuLabel?.append(createSetupStatusIcon(checks, setupComplete));

  section.querySelector(`.${CSS.settingsWarning}`)?.remove();
  if ( !game.user.isGM ) return;
  const { problems } = status;
  if ( !problems.length ) return;
  const warning = document.createElement("div");
  warning.classList.add(CSS.settingsWarning);
  const heading = document.createElement("p");
  heading.innerHTML = `<i class="fa-solid fa-triangle-exclamation" inert></i> `;
  heading.append(game.i18n.localize(status.milestonesReady ? "AHDRENOWN.Problem.HeadingRenown" : "AHDRENOWN.Problem.Heading"));
  const list = document.createElement("ul");
  for ( const problem of problems ) {
    const item = document.createElement("li");
    item.textContent = game.i18n.localize(problem);
    list.append(item);
  }
  warning.append(heading, list);
  section.prepend(warning);
}

/* -------------------------------------------- */

/**
 * Build the icon showing whether setup is complete, with a tooltip listing each requirement.
 * @param {import("./config-app.mjs").SetupCheck[]} checks
 * @param {boolean} setupComplete
 * @returns {HTMLElement}
 */
function createSetupStatusIcon(checks, setupComplete) {
  const icon = document.createElement("i");
  icon.classList.add("fa-solid", setupComplete ? "fa-circle-check" : "fa-circle-xmark", CSS.setupStatus,
    setupComplete ? CSS.setupStatusOk : CSS.setupStatusProblem);
  const summary = game.i18n.localize(setupComplete ? "AHDRENOWN.Settings.SetupComplete" : "AHDRENOWN.Settings.SetupIncomplete");
  icon.setAttribute("aria-label", summary);
  icon.setAttribute("role", "img");
  const tooltip = document.createElement("div");
  const heading = document.createElement("p");
  heading.textContent = summary;
  const list = document.createElement("ul");
  list.classList.add(CSS.setupStatusList);
  for ( const check of checks ) {
    const item = document.createElement("li");
    item.classList.add(check.ok ? CSS.setupStatusOk : CSS.setupStatusProblem);
    const mark = document.createElement("i");
    mark.classList.add("fa-solid", check.ok ? "fa-circle-check" : "fa-circle-xmark");
    const text = game.i18n.localize(check.label);
    item.append(mark, " ", check.count ? `${text} (${check.count})` : text);
    list.append(item);
  }
  tooltip.append(heading, list);
  icon.dataset.tooltipHtml = tooltip.innerHTML;
  return icon;
}

/* -------------------------------------------- */

/**
 * Find the form group of a section entry, creating it for the scheduler macro button.
 * @param {HTMLElement} section  This module's tab in the Game Settings window.
 * @param {string} entry         A setting or menu key, or SCHEDULER_MACRO_ENTRY.
 * @returns {HTMLElement|null}   The form group, or null if it is not shown to the current user.
 */
function findSettingGroup(section, entry) {
  if ( entry === SCHEDULER_MACRO_ENTRY ) return game.user.isGM ? createSchedulerMacroGroup() : null;
  const key = `${MODULE_ID}.${entry}`;
  const control = section.querySelector(`[name="${key}"], button[data-key="${key}"]`);
  return control?.closest(".form-group") ?? null;
}

/* -------------------------------------------- */

/**
 * Build the form group with the button that creates the scheduler macro, matching Foundry's settings menu markup.
 * @returns {HTMLElement}
 */
function createSchedulerMacroGroup() {
  const group = document.createElement("div");
  group.classList.add("form-group");
  const label = document.createElement("label");
  label.textContent = game.i18n.localize("AHDRENOWN.Settings.SchedulerMacro.Name");
  const fields = document.createElement("div");
  fields.classList.add("form-fields");
  const button = document.createElement("button");
  button.type = "button";
  button.disabled = !isAhdActive();
  const icon = document.createElement("i");
  icon.classList.add("fa-solid", "fa-clock");
  icon.inert = true;
  const text = document.createElement("span");
  text.textContent = game.i18n.localize("AHDRENOWN.Settings.SchedulerMacro.Label");
  button.append(icon, text);
  button.addEventListener("click", onCreateSchedulerMacro);
  fields.append(button);
  const hint = document.createElement("p");
  hint.classList.add("hint");
  hint.textContent = game.i18n.localize("AHDRENOWN.Settings.SchedulerMacro.Hint");
  group.append(label, fields, hint);
  return group;
}

/* -------------------------------------------- */

/**
 * Create the world macro that opens the NPC scheduler, or restore its command.
 * @returns {Promise<void>}
 */
async function onCreateSchedulerMacro() {
  try {
    const { macro, created } = await createSchedulerMacro();
    const key = created ? "AHDRENOWN.Notify.SchedulerMacroCreated" : "AHDRENOWN.Notify.SchedulerMacroUpdated";
    ui.notifications.info(game.i18n.format(key, { name: macro.name }));
  } catch(error) {
    console.error(`${MODULE_ID} | Creating the scheduler macro failed.`, error);
    ui.notifications.error("AHDRENOWN.Notify.SchedulerMacroFailed", { localize: true });
  }
}
