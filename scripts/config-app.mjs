import { MODULE_ID, SETTINGS } from "./constants.mjs";
import { countFactionActors, setupFactions } from "./faction-setup.mjs";
import { getManualMilestoneIds, moveMilestones } from "./milestone-service.mjs";
import { getAppliedItems, moveRenown } from "./renown-service.mjs";
import { createSchedulerMacro } from "./scheduler.mjs";
import { getStatus, isAhdActive, isRenownEnabled, PROBLEMS } from "./status.mjs";

const { ApplicationV2, DialogV2, HandlebarsApplicationMixin } = foundry.applications.api;

/** Dialog actions offered when the party actor changes. */
const PARTY_CHANGE_ACTIONS = Object.freeze({ move: "move", leave: "leave" });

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
      closeOnSubmit: true
    },
    actions: {
      setupFactions: RenownConfigApp.#onSetupFactions,
      createSchedulerMacro: RenownConfigApp.#onCreateSchedulerMacro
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
    const status = getStatus();
    const partyId = game.settings.get(MODULE_ID, SETTINGS.partyActorId);
    const groups = game.actors.filter(actor => actor.type === "group")
      .sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));
    const factions = countFactionActors();
    const renownEnabled = isRenownEnabled();
    return {
      checks: [
        { label: "AHDRENOWN.Config.Check.Ahd", ok: isAhdActive(), hint: PROBLEMS.ahdInactive },
        { label: "AHDRENOWN.Config.Check.Renown", ok: renownEnabled, hint: PROBLEMS.renownDisabled },
        { label: "AHDRENOWN.Config.Check.Party", ok: !!status.party, hint: partyId ? PROBLEMS.partyMissing : PROBLEMS.noParty },
        {
          label: "AHDRENOWN.Config.Check.Factions", ok: factions.present === factions.expected,
          hint: "AHDRENOWN.Config.FactionsHint", count: `${factions.present}/${factions.expected}`
        }
      ],
      partyOptions: groups.map(actor => ({ value: actor.id, label: actor.name, selected: actor.id === partyId })),
      hasGroups: groups.length > 0,
      canSetup: renownEnabled && isAhdActive(),
      canCreateSchedulerMacro: isAhdActive(),
      buttons: [{ type: "submit", icon: "fa-solid fa-floppy-disk", label: "AHDRENOWN.Config.Save" }]
    };
  }

  /* -------------------------------------------- */

  /**
   * Save the party selection, offering to move existing renown when the party changes.
   * @this {RenownConfigApp}
   * @param {SubmitEvent} event
   * @param {HTMLFormElement} form
   * @param {FormDataExtended} formData
   * @returns {Promise<void>}
   */
  static async #onSubmit(event, form, formData) {
    if ( !game.settings.get(MODULE_ID, SETTINGS.partyChosenByGM) ) {
      await game.settings.set(MODULE_ID, SETTINGS.partyChosenByGM, true);
    }
    const previousId = game.settings.get(MODULE_ID, SETTINGS.partyActorId);
    const nextId = formData.object.partyActorId ?? "";
    if ( previousId === nextId ) return;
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
      if ( !choice ) return;
      if ( choice === PARTY_CHANGE_ACTIONS.move ) {
        const moved = await moveRenown(previous, next);
        await moveMilestones(previous, next);
        ui.notifications.info(game.i18n.format("AHDRENOWN.Notify.Moved", { count: moved, party: next.name }));
      }
    }
    await game.settings.set(MODULE_ID, SETTINGS.partyActorId, nextId);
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

  /* -------------------------------------------- */

  /**
   * Create the world macro that opens the NPC scheduler, or restore its command.
   * @this {RenownConfigApp}
   * @returns {Promise<void>}
   */
  static async #onCreateSchedulerMacro() {
    try {
      const { macro, created } = await createSchedulerMacro();
      const key = created ? "AHDRENOWN.Notify.SchedulerMacroCreated" : "AHDRENOWN.Notify.SchedulerMacroUpdated";
      ui.notifications.info(game.i18n.format(key, { name: macro.name }));
    } catch(error) {
      console.error(`${MODULE_ID} | Creating the scheduler macro failed.`, error);
      ui.notifications.error("AHDRENOWN.Notify.SchedulerMacroFailed", { localize: true });
    }
  }
}
