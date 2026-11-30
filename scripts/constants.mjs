export const MODULE_ID = "ahd-renown";

/** The A House Divided adventure module. */
export const AHD_MODULE_ID = "house-divided";

/** AHD's world setting holding approval values keyed by NPC id. */
export const AHD_REPUTATION_SETTING = "reputation";

/** AHD's Character Biographies journal, used for faction description links. */
export const AHD_BIOGRAPHY_JOURNAL_ID = "Q2Ugx1bL0kbKlRXR";

/** CSS class AHD's enricher gives approval change buttons. */
export const AHD_APPROVAL_BUTTON_CLASS = "approval-change";

/** Hook fired when AHD's Approval Tracker renders (derived from its class name). */
export const AHD_TRACKER_RENDER_HOOK = "renderHouseDividedReputationTracker";

/** Minimum dnd5e system version providing Faction actors and Renown items. */
export const DND5E_MINIMUM_VERSION = "6.1.0";

export const SETTINGS = Object.freeze({
  partyActorId: "partyActorId",
  partyChosenByGM: "partyChosenByGM",
  injectButtons: "injectButtons",
  buttonLayout: "buttonLayout",
  exclusiveOutline: "exclusiveOutline",
  enforceExclusive: "enforceExclusive",
  chatCards: "chatCards",
  configMenu: "configMenu"
});

export const CHAT_CARD_MODES = Object.freeze({
  off: "off",
  gm: "gm",
  everyone: "everyone"
});

/** Which journal buttons are shown: all of them, or only the combined Approval + Renown button. */
export const BUTTON_LAYOUTS = Object.freeze({
  all: "all",
  combined: "combined"
});

/** Where to outline groups of mutually exclusive outcomes once one of them is applied. */
export const EXCLUSIVE_OUTLINE_MODES = Object.freeze({
  none: "none",
  factions: "factions",
  factionsAndJournals: "factionsAndJournals"
});

/** Default value of each setting, keyed by setting key. */
export const SETTING_DEFAULTS = Object.freeze({
  [SETTINGS.partyActorId]: "",
  [SETTINGS.partyChosenByGM]: false,
  [SETTINGS.injectButtons]: true,
  [SETTINGS.buttonLayout]: BUTTON_LAYOUTS.all,
  [SETTINGS.exclusiveOutline]: EXCLUSIVE_OUTLINE_MODES.factionsAndJournals,
  [SETTINGS.enforceExclusive]: true,
  [SETTINGS.chatCards]: CHAT_CARD_MODES.everyone
});

/**
 * Group actor names eligible for automatic party selection: the common "Party" and dnd5e's default "Group".
 * A group is only auto-selected when exactly one group actor has one of these names.
 */
export const DEFAULT_PARTY_NAMES = Object.freeze(["Party", "Group"]);

export const FLAGS = Object.freeze({
  entryId: "entryId",
  withApproval: "withApproval",
  impliedBy: "impliedBy",
  factionKey: "factionKey",
  realm: "realm",
  folderKey: "folderKey",
  managedImg: "managedImg"
});

/** Folder key for the top-level Faction actor folder; realm folders use the realm key. */
export const ROOT_FOLDER_KEY = "root";

export const ITEM_ICONS = Object.freeze({
  positive: "icons/svg/upgrade.svg",
  negative: "icons/svg/downgrade.svg"
});

export const CSS = Object.freeze({
  controls: "ahd-renown-controls",
  caption: "ahd-renown-caption",
  captionLabel: "variant",
  captionChanges: "changes",
  button: "ahd-renown-button",
  undo: "ahd-renown-undo",
  hiddenApprovalButton: "ahd-renown-hidden",
  exclusiveBox: "ahd-renown-exclusive",
  exclusiveChosen: "chosen",
  exclusiveGroup: "ahd-renown-exclusive-group",
  approvalTrackerLink: "ahd-renown-open-tracker",
  partyLink: "ahd-renown-open-party",
  applied: "applied",
  blocked: "blocked",
  waiting: "waiting",
  trackerStatus: "ahd-renown-tracker-status",
  entryStatus: "ahd-renown-entry-status",
  entryMarked: "ahd-renown-entry-marked",
  entryCount: "ahd-renown-entry-count",
  settingsWarning: "ahd-renown-settings-warning",
  chatCard: "ahd-renown-card",
  chatChanges: "ahd-renown-card-changes",
  chatApprovalNote: "note"
});

/** Button modes: apply renown only, or apply AHD approval and renown together. */
export const APPLY_MODES = Object.freeze({
  renown: "renown",
  both: "both"
});
