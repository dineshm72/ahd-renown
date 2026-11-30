import { FLAGS, MODULE_ID } from "./constants.mjs";
import { ENTRIES } from "./data/entries.mjs";
import { FACTIONS_BY_KEY, REALMS } from "./data/factions.mjs";
import { factionEntryOrder } from "./logic/story-order.mjs";
import { entryIndex } from "./renown-service.mjs";
import { getParty } from "./status.mjs";

/** dnd5e's item list sort mode that orders items by their `sort` value; the default for renown lists. */
const MANUAL_SORT_MODE = "m";

/** The item list collection dnd5e uses for an actor's Renown tab. */
const RENOWN_COLLECTION = "renown";

/** The id dnd5e gives the Renown tab section for items with no nonzero faction modifier. */
const UNKNOWN_SECTION_ID = "";

/** Faction identifiers in the order of the faction folders: manor by manor, each faction once. */
const FACTION_IDENTIFIER_ORDER = Array.from(new Set(Object.values(REALMS).flatMap(realm => realm.factionOrder)))
  .map(key => FACTIONS_BY_KEY.get(key).identifier);

/** For each faction identifier, the story position of every entry affecting it. @type {Map<string, Map<string, number>>} */
const ENTRY_RANKS = new Map(Array.from(FACTIONS_BY_KEY.values()).map(faction => [
  faction.identifier,
  new Map(factionEntryOrder(ENTRIES, faction.key, Object.keys(REALMS)).map((entry, index) => [entry.id, index]))
]));

/**
 * Make the party's Renown tab list factions in the order of the faction folders, and each faction's outcomes in
 * story order, whenever dnd5e sorts the list in its default (manual) mode. dnd5e otherwise orders factions
 * alphabetically and items by their `sort` value, which cannot express a different story order per faction.
 */
export function orderPartyRenownLists() {
  const ItemListControls = globalThis.dnd5e?.applications?.components?.ItemListControlsElement;
  if ( typeof ItemListControls?.prototype?._applySorting !== "function" ) {
    console.warn(`${MODULE_ID} | dnd5e item list controls not found; the party's Renown tab keeps dnd5e's order.`);
    return;
  }
  const applySorting = ItemListControls.prototype._applySorting;
  ItemListControls.prototype._applySorting = function(...args) {
    const result = applySorting.apply(this, args);
    try {
      reorderRenownList(this);
    } catch(error) {
      console.error(`${MODULE_ID} | Failed to order the party's Renown tab.`, error);
    }
    return result;
  };
}

/* -------------------------------------------- */

/**
 * Reorder the sections and items of a Renown list if it belongs to the party and uses the default sort mode.
 * @param {HTMLElement} controls  dnd5e's item list controls element.
 */
function reorderRenownList(controls) {
  if ( controls.getAttribute("collection") !== RENOWN_COLLECTION ) return;
  const party = getParty();
  if ( !party || (controls.app?.document !== party) ) return;
  const sortMode = controls.prefs?.sort ?? MANUAL_SORT_MODE;
  const list = controls.list;
  if ( (sortMode !== MANUAL_SORT_MODE) || !list ) return;

  const sections = new Map();
  for ( const section of list.querySelectorAll(".items-section[data-group-faction]") ) {
    sections.set(section.dataset.groupFaction, section);
  }

  const factionSections = FACTION_IDENTIFIER_ORDER.map(identifier => sections.get(identifier)).filter(Boolean);
  const anchor = factionSections[0]?.previousElementSibling ?? null;
  if ( factionSections.length ) {
    if ( anchor ) anchor.after(...factionSections);
    else factionSections[0].parentElement.prepend(...factionSections);
  }

  for ( const [identifier, section] of sections ) {
    const ranks = ENTRY_RANKS.get(identifier);
    const itemList = section.querySelector(".item-list");
    if ( !ranks || !itemList ) continue;
    const rankOf = element => ranks.get(party.items.get(element.dataset.itemId)?.getFlag(MODULE_ID, FLAGS.entryId))
      ?? ranks.size;
    const elements = Array.from(itemList.querySelectorAll(":scope > .item"));
    const ordered = elements.map((element, index) => ({ element, index }))
      .sort((a, b) => (rankOf(a.element) - rankOf(b.element)) || (a.index - b.index));
    itemList.append(...ordered.map(({ element }) => element));
  }
}

/* -------------------------------------------- */

/**
 * dnd5e ignores zero-value renown modifiers, so outcomes worth +0 (recorded only to lock out alternatives) land in
 * its "Unknown" section. Make actor sheets list them under the faction they concern instead, adding that faction's
 * section if the actor has no other renown with it.
 */
export function sectionZeroRenownItems() {
  const BaseActorSheet = globalThis.dnd5e?.applications?.actor?.BaseActorSheet;
  if ( typeof BaseActorSheet?.prototype?._prepareRenownContext !== "function" ) {
    console.warn(`${MODULE_ID} | dnd5e's Renown tab preparation not found; +0 outcomes stay under "Unknown".`);
    return;
  }
  const prepareRenownContext = BaseActorSheet.prototype._prepareRenownContext;
  BaseActorSheet.prototype._prepareRenownContext = async function(context, options) {
    const result = await prepareRenownContext.call(this, context, options);
    try {
      moveZeroRenownItems(this, result ?? context);
    } catch(error) {
      console.error(`${MODULE_ID} | Failed to place +0 renown outcomes in the Renown tab.`, error);
    }
    return result;
  };
}

/* -------------------------------------------- */

/**
 * Move this module's items out of the prepared "Unknown" section into the sections of the factions they concern.
 * @param {ApplicationV2} sheet  The actor sheet being rendered.
 * @param {object} context       Its prepared Renown tab context.
 */
function moveZeroRenownItems(sheet, context) {
  const sections = context.sections;
  const unknown = sections?.find(section => section.id === UNKNOWN_SECTION_ID);
  if ( !unknown ) return;
  const moved = new Set();
  for ( const item of unknown.items ) {
    const entry = entryIndex.get(item.getFlag(MODULE_ID, FLAGS.entryId));
    const faction = entry && FACTIONS_BY_KEY.get(Object.keys(entry.approval)[0]);
    if ( !faction ) continue;
    let section = sections.find(candidate => candidate.id === faction.identifier);
    if ( !section ) {
      section = createFactionSection(sheet, faction.identifier);
      sections.splice(sections.indexOf(unknown), 0, section);
    }
    section.items.push(item);
    const itemContext = context.itemContext?.[item.id];
    if ( itemContext ) {
      itemContext.subtitle = `${dnd5e.utils.formatNumber(0, { signDisplay: "always" })} ${foundry.utils.escapeHTML(section.label)}`;
    }
    moved.add(item);
  }
  unknown.items = unknown.items.filter(item => !moved.has(item));
  if ( !unknown.items.length ) sections.splice(sections.indexOf(unknown), 1);
}

/* -------------------------------------------- */

/**
 * Prepare a Renown tab section for a faction, matching the sections dnd5e builds for factions with renown.
 * @param {ApplicationV2} sheet
 * @param {string} identifier  The faction identifier.
 * @returns {object}
 */
function createFactionSection(sheet, identifier) {
  const Inventory = customElements.get(sheet.options.elements.inventory);
  const total = dnd5e.registry.renown.forActor(sheet.actor)?.get(identifier) ?? 0;
  const [section] = Inventory.prepareSections([{
    id: identifier,
    items: [],
    collapsible: true,
    groups: { faction: identifier },
    inheritGroups: true,
    columns: [{
      faction: identifier,
      id: "renown",
      label: dnd5e.utils.formatNumber(total, { signDisplay: "always" })
    }, "controls"],
    label: dnd5e.registry.renown.get(identifier)?.name ?? identifier
  }], { expanded: sheet.expandedSections });
  return section;
}
