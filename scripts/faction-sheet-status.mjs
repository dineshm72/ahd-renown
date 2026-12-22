import { CSS, EXCLUSIVE_OUTLINE_MODES, FLAGS, MODULE_ID } from "./constants.mjs";
import { ENTRY_ATTRIBUTE } from "./logic/faction-description.mjs";
import {
  entryIndex, formatRequirements, getAppliedItems, getBlockingEntry, getUnmetRequirements
} from "./renown-service.mjs";
import { getExclusiveOutlineMode } from "./settings.mjs";
import { getParty, isRenownOperational } from "./status.mjs";

/**
 * Mark each outcome listed in a managed Faction actor's description as applied (green check) or no longer possible
 * (red X), based on the party's current renown items. Done at render time so the stored description never changes.
 * @param {ApplicationV2} app
 * @param {HTMLElement} html
 */
export function onRenderFactionActorSheet(app, html) {
  if ( !app.actor?.getFlag(MODULE_ID, FLAGS.factionKey) ) return;
  decorateEntryList(html);
}

/* -------------------------------------------- */

/**
 * Update the status marks in every open managed Faction actor sheet.
 */
export function refreshFactionSheets() {
  for ( const app of foundry.applications.instances.values() ) {
    if ( app.rendered && app.actor?.getFlag?.(MODULE_ID, FLAGS.factionKey) ) decorateEntryList(app.element);
  }
}

/* -------------------------------------------- */

/**
 * @param {HTMLElement} root
 */
function decorateEntryList(root) {
  const items = root.querySelectorAll(`li[${ENTRY_ATTRIBUTE}]`);
  if ( !items.length ) return;
  removeGroupOutlines(root);
  for ( const item of items ) {
    item.querySelectorAll(`.${CSS.entryStatus}, .${CSS.entryCount}`).forEach(element => element.remove());
    item.classList.remove(CSS.entryMarked);
  }
  if ( !isRenownOperational() ) return;
  const applied = getAppliedItems(getParty());
  for ( const item of items ) {
    const entry = entryIndex.get(item.getAttribute(ENTRY_ATTRIBUTE));
    if ( !entry ) continue;
    const count = applied.get(entry.id)?.length ?? 0;
    const blocker = count ? null : getBlockingEntry(entry, applied);
    const requirements = (count || blocker) ? [] : getUnmetRequirements(entry, applied);
    let mark;
    if ( count ) mark = {
      state: CSS.applied, icon: "fa-check", tooltip: game.i18n.localize("AHDRENOWN.Faction.Applied")
    };
    else if ( blocker ) mark = {
      state: CSS.blocked, icon: "fa-xmark", tooltip: game.i18n.format("AHDRENOWN.Faction.Blocked", { blocker: blocker.name })
    };
    else if ( requirements.length ) mark = {
      state: CSS.waiting, icon: "fa-lock",
      tooltip: game.i18n.format("AHDRENOWN.Faction.Waiting", { requirement: formatRequirements(requirements) })
    };
    else continue;
    // The mark replaces the list bullet so it never changes how the outcome's text wraps.
    const status = document.createElement("span");
    status.classList.add(CSS.entryStatus, mark.state);
    status.innerHTML = `<i class="fa-solid ${mark.icon}" inert></i>`;
    status.dataset.tooltip = mark.tooltip;
    item.classList.add(CSS.entryMarked);
    item.prepend(status);
    if ( count > 1 ) {
      const repeats = document.createElement("span");
      repeats.classList.add(CSS.entryCount);
      repeats.textContent = ` ×${count}`;
      item.append(repeats);
    }
  }
  if ( getExclusiveOutlineMode() !== EXCLUSIVE_OUTLINE_MODES.none ) outlineChosenGroups(items, applied);
}

/* -------------------------------------------- */

/**
 * Undo the outlines added by a previous pass, returning the outlined outcomes to their original list.
 * @param {HTMLElement} root
 */
function removeGroupOutlines(root) {
  for ( const wrapper of Array.from(root.querySelectorAll(`li.${CSS.exclusiveGroup}`)).reverse() ) {
    wrapper.replaceWith(...(wrapper.querySelector(":scope > ul")?.childNodes ?? []));
  }
}

/* -------------------------------------------- */

/**
 * Outline each group of mutually exclusive outcomes that has an applied member, where its listed members are
 * consecutive items of one list (the generated description keeps them together). Larger groups are outlined first, so
 * a smaller group inside one is outlined within it.
 * @param {NodeListOf<HTMLLIElement>} items  The listed outcomes.
 * @param {Map<string, Item[]>} applied      Result of getAppliedItems.
 */
function outlineChosenGroups(items, applied) {
  const itemsByEntry = new Map(Array.from(items).map(item => [item.getAttribute(ENTRY_ATTRIBUTE), item]));
  const groups = new Set();
  for ( const entryId of itemsByEntry.keys() ) {
    for ( const group of entryIndex.get(entryId)?.exclusive ?? [] ) groups.add(group);
  }
  const chosen = Array.from(groups)
    .map(group => entryIndex.exclusiveGroup(group))
    .filter(members => members.some(member => applied.has(member.id)))
    .sort((first, second) => second.length - first.length);
  for ( const members of chosen ) {
    const listed = members.map(member => itemsByEntry.get(member.id)).filter(Boolean)
      .sort((first, second) => (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) ? -1 : 1);
    if ( (listed.length < 2) || !listed.every((item, index) => !index || (listed[index - 1].nextElementSibling === item)) ) {
      continue;
    }
    const wrapper = document.createElement("li");
    wrapper.classList.add(CSS.exclusiveGroup);
    wrapper.dataset.label = game.i18n.localize("AHDRENOWN.Exclusive.Label");
    const list = document.createElement("ul");
    listed[0].before(wrapper);
    wrapper.append(list);
    list.append(...listed);
  }
}
