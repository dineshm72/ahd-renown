import { MODULE_ID, SETTINGS } from "./constants.mjs";
import { countFactionActors, setupFactions } from "./faction-setup.mjs";
import { getManualMilestoneIds, moveMilestones } from "./milestone-service.mjs";
import { getAppliedItems, moveRenown } from "./renown-service.mjs";
import { getParty, isAhdActive, isRenownEnabled, isSupportedSystem, PROBLEMS } from "./status.mjs";

const { ApplicationV2, DialogV2, HandlebarsApplicationMixin } = foundry.applications.api;

/** Dialog actions offered when the party actor changes. */
const PARTY_CHANGE_ACTIONS = Object.freeze({ move: "move", leave: "leave" });

/** Action of the link that opens the Actors sidebar tab. */
const OPEN_ACTORS_ACTION = "openActors";

/** Placeholder in localized hints that becomes the link opening the Actors sidebar tab. */
const ACTORS_LINK_PLACEHOLDER = "{link}";

/**
 * Localize a hint as HTML, turning its ACTORS_LINK_PLACEHOLDER, if any, into a link that opens the Actors sidebar tab.
 * @param {string} key  Localization key.
 * @returns {string}    HTML.
 */
function localizeHintHTML(key) {
  const { escapeHTML } = foundry.utils;
  const link = `<a data-action="${OPEN_ACTORS_ACTION}">${escapeHTML(game.i18n.localize("AHDRENOWN.Config.CreateGroupLink"))}</a>`;
  return escapeHTML(game.i18n.localize(key)).replaceAll(ACTORS_LINK_PLACEHOLDER, link);
}

/**
 * A requirement shown in the Party & Factions menu.
 * @typedef {object} SetupCheck
 * @property {string} label    Localization key naming the requirement.
 * @property {boolean} ok      Whether it is met.
 * @property {string} hint     Localization key explaining how to meet it.
 * @property {string} [count]  Progress shown after the label.
 */

/**
 * Evaluate the requirements that make up the module's setup.
 * @returns {SetupCheck[]}
 */
export function getSetupChecks() {
  const factions = countFactionActors();
  return [
    { label: "AHDRENOWN.Config.Check.Ahd", ok: isAhdActive(), hint: PROBLEMS.ahdInactive },
    { label: "AHDRENOWN.Config.Check.Renown", ok: isRenownEnabled(), hint: PROBLEMS.renownDisabled },
    { label: "AHDRENOWN.Config.Check.Party", ok: !!getParty(), hint: getPartyHint() },
    {
      label: "AHDRENOWN.Config.Check.Factions", ok: factions.present === factions.expected,
      hint: "AHDRENOWN.Config.FactionsHint", count: `${factions.present}/${factions.expected}`
    }
  ];
}

/**
 * How to meet the party requirement, as shown in this menu above its party dropdown. Creating a Group actor comes
 * first when there is none to choose, whether or not a party was ever saved.
 * @returns {string}  Localization key.
 */
function getPartyHint() {
  if ( !game.actors.some(actor => actor.type === "group") ) return "AHDRENOWN.Config.PartyHint.NoGroups";
  return game.settings.get(MODULE_ID, SETTINGS.partyActorId)
    ? "AHDRENOWN.Config.PartyHint.Missing"
    : "AHDRENOWN.Config.PartyHint.None";
}

/**
 * Settings menu for choosing the party actor and creating the Faction actors.
 */
export class RenownConfigApp extends HandlebarsApplicationMixin(ApplicationV2) {
  /** @override */
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-config`,
    tag: "form",
    classes: [MODULE_ID],
    window: {
      title: "AHDRENOWN.Config.Title",
      icon: "fa-solid fa-wreath-laurel",
      contentClasses: ["standard-form"]
    },
    position: { width: 520 },
    form: {
      handler: RenownConfigApp.#onSubmit,
      submitOnChange: true,
      closeOnSubmit: false
    },
    actions: {
      setupFactions: RenownConfigApp.#onSetupFactions,
      [OPEN_ACTORS_ACTION]: () => ui.actors.activate()
    }
  };

  /** @override */
  static PARTS = {
    form: { template: `modules/${MODULE_ID}/templates/config.hbs` },
    footer: { template: "templates/generic/form-footer.hbs" }
  };

  /* -------------------------------------------- */

  /** @override */
  async _prepareContext(options) {
    const partyId = game.settings.get(MODULE_ID, SETTINGS.partyActorId);
    const groups = game.actors.filter(actor => actor.type === "group")
      .sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));
    return {
      checks: getSetupChecks().map(check => ({ ...check, hintHTML: localizeHintHTML(check.hint) })),
      partyOptions: groups.map(actor => ({ value: actor.id, label: actor.name, selected: actor.id === partyId })),
      partyHintHTML: localizeHintHTML(groups.length ? "AHDRENOWN.Config.Party.Hint" : "AHDRENOWN.Config.Party.NoGroups"),
      canSetup: isSupportedSystem() && isAhdActive(),
      buttons: [{ type: "button", action: "close", icon: "fa-solid fa-xmark", label: "APPLICATION.ACTIONS.Close" }]
    };
  }

  /* -------------------------------------------- */

  /**
   * Save the party as soon as it is selected. If the change is cancelled or fails, re-render so the dropdown shows the
   * saved party again; a saved change re-renders this menu through the rebuild hook.
   * @this {RenownConfigApp}
   * @param {Event} event
   * @param {HTMLFormElement} form
   * @param {FormDataExtended} formData
   * @returns {Promise<void>}
   */
  static async #onSubmit(event, form, formData) {
    let saved = false;
    try {
      saved = await RenownConfigApp.#changeParty(formData.object.partyActorId ?? "");
    } finally {
      if ( !saved ) this.render();
    }
  }

  /* -------------------------------------------- */

  /**
   * Make an actor the party, offering to move existing renown and milestone marks from the previous party.
   * @param {string} nextId  The new party's actor id, or "" for none.
   * @returns {Promise<boolean>}  Whether the party setting changed.
   */
  static async #changeParty(nextId) {
    if ( !game.settings.get(MODULE_ID, SETTINGS.partyChosenByGM) ) {
      await game.settings.set(MODULE_ID, SETTINGS.partyChosenByGM, true);
    }
    const previousId = game.settings.get(MODULE_ID, SETTINGS.partyActorId);
    if ( previousId === nextId ) return false;
    const previous = game.actors.get(previousId);
    const next = game.actors.get(nextId);
    const appliedCount = Array.from(getAppliedItems(previous).values()).reduce((sum, items) => sum + items.length, 0);
    const milestoneCount = getManualMilestoneIds(previous).size;

    if ( previous && next && (appliedCount || milestoneCount) ) {
      const { escapeHTML } = foundry.utils;
      const milestoneNote = milestoneCount
        ? `<p>${escapeHTML(game.i18n.format("AHDRENOWN.Config.PartyChange.Milestones", { count: milestoneCount }))}</p>`
        : "";
      const choice = await DialogV2.wait({
        window: { title: "AHDRENOWN.Config.PartyChange.Title" },
        content: `<p>${escapeHTML(game.i18n.format("AHDRENOWN.Config.PartyChange.Content", {
          count: appliedCount, previous: previous.name, next: next.name
        }))}</p>${milestoneNote}`,
        buttons: [
          { action: PARTY_CHANGE_ACTIONS.move, label: "AHDRENOWN.Config.PartyChange.Move", icon: "fa-solid fa-right-left", default: true },
          { action: PARTY_CHANGE_ACTIONS.leave, label: "AHDRENOWN.Config.PartyChange.Leave", icon: "fa-solid fa-xmark" }
        ]
      });
      if ( !choice ) return false;
      if ( choice === PARTY_CHANGE_ACTIONS.move ) {
        const moved = await moveRenown(previous, next);
        await moveMilestones(previous, next);
        ui.notifications.info(game.i18n.format("AHDRENOWN.Notify.Moved", { count: moved, party: next.name }));
      }
    }
    await game.settings.set(MODULE_ID, SETTINGS.partyActorId, nextId);
    return true;
  }

  /* -------------------------------------------- */

  /**
   * Create or update the Faction actors.
   * @this {RenownConfigApp}
   * @returns {Promise<void>}
   */
  static async #onSetupFactions() {
    try {
      const { created, updated } = await setupFactions();
      ui.notifications.info(game.i18n.format("AHDRENOWN.Notify.SetupComplete", { created, updated }));
    } catch(error) {
      console.error(`${MODULE_ID} | Faction setup failed.`, error);
      ui.notifications.error("AHDRENOWN.Notify.SetupFailed", { localize: true });
    }
    this.render();
  }
}
