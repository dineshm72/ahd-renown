import {
  BUTTON_LAYOUTS, CHAT_CARD_MODES, CSS, DEFAULT_PARTY_NAMES, EXCLUSIVE_OUTLINE_MODES, MODULE_ID, SETTING_DEFAULTS, SETTINGS
} from "./constants.mjs";
import { RenownConfigApp } from "./config-app.mjs";
import { syncDariusJournalIndex } from "./darius-journal-index.mjs";
import { getStatus } from "./status.mjs";

/** Hook fired whenever anything that affects button or tracker state changes. */
export const STATE_CHANGED_HOOK = `${MODULE_ID}.stateChanged`;

/** Hook fired when journal buttons must be rebuilt rather than refreshed. */
export const REBUILD_HOOK = `${MODULE_ID}.rebuild`;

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
 * Show why the module is inactive at the top of its tab in the Game Settings window.
 * @param {foundry.applications.settings.SettingsConfig} app
 * @param {HTMLElement} html
 */
export function onRenderSettingsConfig(app, html) {
  if ( !game.user.isGM ) return;
  const section = html.querySelector(`section[data-tab="${MODULE_ID}"]`);
  if ( !section ) return;
  section.querySelector(`.${CSS.settingsWarning}`)?.remove();
  const { problems } = getStatus();
  if ( !problems.length ) return;
  const warning = document.createElement("div");
  warning.classList.add(CSS.settingsWarning);
  const heading = document.createElement("p");
  heading.innerHTML = `<i class="fa-solid fa-triangle-exclamation" inert></i> `;
  heading.append(game.i18n.localize("AHDRENOWN.Problem.Heading"));
  const list = document.createElement("ul");
  for ( const problem of problems ) {
    const item = document.createElement("li");
    item.textContent = game.i18n.localize(problem);
    list.append(item);
  }
  warning.append(heading, list);
  section.prepend(warning);
}
