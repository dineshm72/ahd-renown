import {
  AHD_APPROVAL_BUTTON_CLASS, APPLY_MODES, BUTTON_LAYOUTS, CSS, EXCLUSIVE_OUTLINE_MODES, FLAGS, MODULE_ID, SETTINGS
} from "./constants.mjs";
import { getExclusiveOutlineMode } from "./settings.mjs";
import { FACTIONS_BY_KEY } from "./data/factions.mjs";
import { variantLabel } from "./logic/entry-index.mjs";
import {
  applyEntry, entryIndex, formatRequirements, getAppliedItems, getBlockingEntry, getUnmetRequirements, removeEntry
} from "./renown-service.mjs";
import { getParty, isRenownOperational } from "./status.mjs";

/**
 * Read the approval deltas from one of AHD's rendered approval buttons.
 * AHD stores each NPC delta as a data attribute, e.g. `data-byscilla="5"`.
 * @param {HTMLElement} marker
 * @returns {Record<string, number>}
 */
function readMarkerApproval(marker) {
  const approval = {};
  for ( const [npcKey, value] of Object.entries(marker.dataset) ) {
    if ( FACTIONS_BY_KEY.has(npcKey) ) approval[npcKey] = Number(value);
  }
  return approval;
}

/* -------------------------------------------- */

/**
 * Whether journal buttons should be injected for the current user.
 * @returns {boolean}
 */
function shouldInject() {
  return isRenownOperational() && game.settings.get(MODULE_ID, SETTINGS.injectButtons);
}

/* -------------------------------------------- */

/**
 * Whether only the combined Approval + Renown button is shown, hiding AHD's approval button and Renown Only.
 * @returns {boolean}
 */
function isCombinedLayout() {
  return game.settings.get(MODULE_ID, SETTINGS.buttonLayout) === BUTTON_LAYOUTS.combined;
}

/* -------------------------------------------- */

/**
 * Inject Renown controls after each AHD approval button on a rendered journal page, and for outcomes without an AHD
 * button at their configured places. Only the rendered HTML is changed; AHD's journal pages are never modified.
 * @param {foundry.applications.sheets.journal.JournalEntryPageSheet} app
 * @param {HTMLElement} html
 */
export function onRenderJournalEntryPageSheet(app, html) {
  if ( !shouldInject() || (app.isView === false) ) return;
  const page = app.document;
  removeInjected(html);
  const combined = isCombinedLayout();
  const markers = Array.from(html.querySelectorAll(`a.${AHD_APPROVAL_BUTTON_CLASS}`));
  const matches = entryIndex.matchMarkers(page.id, markers.map(readMarkerApproval));
  markers.forEach((marker, ordinal) => {
    const entry = matches[ordinal];
    if ( !entry ) {
      console.warn(`${MODULE_ID} | No renown entry matches approval button ${ordinal} on page "${page.name}" [${page.uuid}].`);
      return;
    }
    if ( combined ) marker.classList.add(CSS.hiddenApprovalButton);
    const options = entryIndex.withVariants(entry);
    const isVariant = options.length > 1;
    // With AHD's button hidden, its list of changes is shown beside ours instead.
    marker.after(...options.map(option => createControls(option, { showCaption: isVariant || combined, isVariant, combined })));
  });
  for ( const { entry, placement } of entryIndex.placementsForPage(page.id) ) {
    const target = findPlacementTarget(html, placement);
    if ( !target ) {
      console.warn(`${MODULE_ID} | Heading "${placement.heading}" for "${entry.name}" not found on page "${page.name}" [${page.uuid}].`);
      continue;
    }
    target.after(createControls(entry, { showCaption: combined, combined }));
  }
  if ( getExclusiveOutlineMode() === EXCLUSIVE_OUTLINE_MODES.factionsAndJournals ) {
    outlineExclusiveGroups(html);
  }
  refreshControls(html);
}

/* -------------------------------------------- */

/**
 * Undo anything injected by a previous pass over the same HTML, so injection is idempotent.
 * @param {HTMLElement} html
 */
function removeInjected(html) {
  html.querySelectorAll(`.${CSS.controls}`).forEach(element => element.remove());
  html.querySelectorAll(`.${CSS.hiddenApprovalButton}`).forEach(element => {
    element.classList.remove(CSS.hiddenApprovalButton);
  });
  for ( const box of Array.from(html.querySelectorAll(`.${CSS.exclusiveBox}`)).reverse() ) box.replaceWith(...box.childNodes);
}

/* -------------------------------------------- */

/**
 * Find the element after which an outcome without an AHD button is shown: the `after`-th element following the
 * heading with the given text, or the last element before the next heading if the section is shorter.
 * @param {HTMLElement} html
 * @param {{heading: string, after: number}} placement
 * @returns {HTMLElement|null}
 */
function findPlacementTarget(html, { heading, after }) {
  const wanted = heading.trim().toLowerCase();
  const headingElement = Array.from(html.querySelectorAll("h1, h2, h3, h4, h5, h6"))
    .find(element => element.textContent.trim().toLowerCase() === wanted);
  if ( !headingElement ) return null;
  let target = headingElement;
  for ( let skipped = 0; skipped < after; skipped++ ) {
    const next = target.nextElementSibling;
    if ( !next || isHeading(next) ) break;
    target = next;
  }
  return target;
}

/* -------------------------------------------- */

/**
 * @param {Element} element
 * @returns {boolean}
 */
function isHeading(element) {
  return /^H[1-6]$/.test(element.tagName);
}

/* -------------------------------------------- */

/**
 * Wrap each group of mutually exclusive outcomes on the page in a box spanning from the first option's description
 * to the last option's buttons. Groups with more members are boxed first, so smaller groups nest inside them.
 * @param {HTMLElement} html
 */
function outlineExclusiveGroups(html) {
  const containersByEntry = new Map();
  for ( const container of html.querySelectorAll(`.${CSS.controls}`) ) {
    const containers = containersByEntry.get(container.dataset.entryId) ?? [];
    containers.push(container);
    containersByEntry.set(container.dataset.entryId, containers);
  }
  const groups = new Map();
  for ( const entryId of containersByEntry.keys() ) {
    for ( const group of entryIndex.get(entryId)?.exclusive ?? [] ) {
      if ( groups.has(group) ) continue;
      const containers = entryIndex.exclusiveGroup(group).flatMap(member => containersByEntry.get(member.id) ?? []);
      if ( containers.length > 1 ) groups.set(group, containers);
    }
  }
  const largestFirst = Array.from(groups).sort(([, first], [, second]) => second.length - first.length);
  for ( const [group, containers] of largestFirst ) wrapExclusiveGroup(group, containers);
}

/* -------------------------------------------- */

/**
 * Wrap the sibling elements spanning a group's controls in an outline box.
 * @param {string} group
 * @param {HTMLElement[]} containers  The group's control containers.
 */
function wrapExclusiveGroup(group, containers) {
  const parent = commonAncestor(containers);
  if ( !parent ) return;
  const blocks = containers.map(container => {
    let block = container;
    while ( block.parentElement !== parent ) block = block.parentElement;
    return block;
  }).sort((first, second) => (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) ? -1 : 1);
  let first = blocks[0];
  const last = blocks.at(-1);

  // Include the first option's description, which precedes its button.
  while ( first.previousElementSibling && !isRangeBoundary(first.previousElementSibling) ) {
    first = first.previousElementSibling;
    if ( first.firstElementChild?.tagName === "STRONG" ) break;
  }

  const box = document.createElement("div");
  box.classList.add(CSS.exclusiveBox);
  box.dataset.group = group;
  box.dataset.label = game.i18n.localize("AHDRENOWN.Exclusive.Label");
  first.before(box);
  let element = first;
  while ( element ) {
    const next = element.nextElementSibling;
    box.append(element);
    if ( element === last ) break;
    element = next;
  }
}

/* -------------------------------------------- */

/**
 * Whether an element ends the backwards search for an option's description.
 * @param {Element} element
 * @returns {boolean}
 */
function isRangeBoundary(element) {
  return isHeading(element) || (element.tagName === "HR") || element.classList.contains(CSS.exclusiveBox)
    || element.classList.contains(CSS.controls)
    || !!element.querySelector(`a.${AHD_APPROVAL_BUTTON_CLASS}, .${CSS.controls}`);
}

/* -------------------------------------------- */

/**
 * The deepest element containing every given element, excluding the elements themselves.
 * @param {HTMLElement[]} elements
 * @returns {HTMLElement|null}
 */
function commonAncestor(elements) {
  let ancestor = elements[0].parentElement;
  while ( ancestor && !elements.every(element => ancestor.contains(element)) ) ancestor = ancestor.parentElement;
  return ancestor;
}

/* -------------------------------------------- */

/**
 * Describe an entry's changes, e.g. "Vaxillus +4, Chirneros -4".
 * @param {object} entry
 * @returns {string}
 */
function describeChanges(entry) {
  return Object.entries(entry.approval)
    .map(([npcKey, delta]) => `${FACTIONS_BY_KEY.get(npcKey)?.name ?? npcKey} ${delta.signedString()}`)
    .join(", ");
}

/* -------------------------------------------- */

/**
 * Build the caption beside an entry's buttons: its changes, preceded by what sets it apart if it is a variant.
 * @param {object} entry
 * @param {boolean} isVariant
 * @returns {HTMLElement}
 */
function createCaption(entry, isVariant) {
  const caption = document.createElement("span");
  caption.classList.add(CSS.caption);
  caption.dataset.tooltip = entry.name;
  const label = isVariant ? variantLabel(entry) : null;
  if ( label ) {
    const labelElement = document.createElement("span");
    labelElement.classList.add(CSS.captionLabel);
    labelElement.textContent = label;
    caption.append(labelElement);
  }
  const changes = document.createElement("span");
  changes.classList.add(CSS.captionChanges);
  changes.textContent = describeChanges(entry);
  caption.append(changes);
  return caption;
}

/* -------------------------------------------- */

/**
 * Build the (stateless) control container for an entry; state is applied by refreshControls.
 * @param {object} entry
 * @param {object} [options]
 * @param {boolean} [options.showCaption=false]  Label the row with its changes.
 * @param {boolean} [options.isVariant=false]    The row is one of several outcomes for one AHD button.
 * @param {boolean} [options.combined=false]     Show only the Approval + Renown button.
 * @returns {HTMLElement}
 */
function createControls(entry, { showCaption=false, isVariant=false, combined=false }={}) {
  const container = document.createElement("div");
  container.classList.add(CSS.controls);
  container.dataset.entryId = entry.id;
  if ( showCaption ) container.append(createCaption(entry, isVariant));
  container.append(createButton(APPLY_MODES.both, "fa-solid fa-scale-balanced", "AHDRENOWN.Button.Both"));
  if ( !combined ) {
    container.append(createButton(APPLY_MODES.renown, "fa-solid fa-wreath-laurel", "AHDRENOWN.Button.Renown"));
  }
  if ( entry.repeatable ) {
    const undo = document.createElement("button");
    undo.type = "button";
    undo.classList.add(CSS.undo);
    undo.dataset.tooltip = game.i18n.localize("AHDRENOWN.Button.UndoTooltip");
    undo.setAttribute("aria-label", undo.dataset.tooltip);
    undo.innerHTML = `<i class="fa-solid fa-rotate-left" inert></i>`;
    undo.addEventListener("click", onClickUndo);
    container.append(undo);
  }
  return container;
}

/* -------------------------------------------- */

/**
 * @param {string} mode
 * @param {string} icon
 * @param {string} labelKey
 * @returns {HTMLButtonElement}
 */
function createButton(mode, icon, labelKey) {
  const button = document.createElement("button");
  button.type = "button";
  button.classList.add(CSS.button);
  button.dataset.mode = mode;
  button.innerHTML = `<i class="${icon}" inert></i><span class="label"></span><span class="state"></span>`;
  button.querySelector(".label").textContent = game.i18n.localize(labelKey);
  button.addEventListener("click", onClickApply);
  return button;
}

/* -------------------------------------------- */

/**
 * Update every Renown control within a root element to reflect the party's current renown items.
 * @param {ParentNode} [root=document]
 */
export function refreshControls(root=document) {
  const containers = root.querySelectorAll(`.${CSS.controls}`);
  if ( !containers.length ) return;
  if ( !shouldInject() ) {
    containers.forEach(container => container.remove());
    return;
  }
  const applied = getAppliedItems(getParty());
  for ( const container of containers ) {
    const entry = entryIndex.get(container.dataset.entryId);
    if ( entry ) renderControlState(container, entry, applied);
  }
  for ( const box of root.querySelectorAll(`.${CSS.exclusiveBox}`) ) {
    const chosen = entryIndex.exclusiveGroup(box.dataset.group).some(member => applied.has(member.id));
    box.classList.toggle(CSS.exclusiveChosen, chosen);
  }
}

/* -------------------------------------------- */

/**
 * Apply the applied, blocked, or available state to one entry's controls.
 * @param {HTMLElement} container
 * @param {object} entry
 * @param {Map<string, Item[]>} applied
 */
function renderControlState(container, entry, applied) {
  const items = applied.get(entry.id) ?? [];
  const latest = items.at(-1);
  const appliedMode = latest
    ? (latest.getFlag(MODULE_ID, FLAGS.withApproval) ? APPLY_MODES.both : APPLY_MODES.renown)
    : null;
  const blocker = items.length ? null : getBlockingEntry(entry, applied);
  const requirements = (items.length || blocker) ? [] : getUnmetRequirements(entry, applied);
  const buttons = container.querySelectorAll(`.${CSS.button}`);
  // With only the combined button shown, it stands for the entry however it was applied.
  const singleButton = buttons.length === 1;

  for ( const button of buttons ) {
    const state = button.querySelector(".state");
    const isAppliedMode = singleButton || (button.dataset.mode === appliedMode);
    button.classList.remove(CSS.applied, CSS.blocked, CSS.waiting);
    button.disabled = false;
    state.innerHTML = "";
    let tooltip = entry.name;

    if ( entry.repeatable ) {
      const count = singleButton ? items.length : items.filter(item => (item.getFlag(MODULE_ID, FLAGS.withApproval) === true)
        === (button.dataset.mode === APPLY_MODES.both)).length;
      if ( count ) {
        button.classList.add(CSS.applied);
        state.innerHTML = `<i class="fa-solid fa-check" inert></i>`;
        state.append(` ×${count}`);
      }
      tooltip = game.i18n.format("AHDRENOWN.Button.RepeatableTooltip", { name: entry.name });
    }
    else if ( appliedMode ) {
      if ( isAppliedMode ) {
        button.classList.add(CSS.applied);
        state.innerHTML = `<i class="fa-solid fa-check" inert></i>`;
        tooltip = game.i18n.format("AHDRENOWN.Button.AppliedTooltip", { name: entry.name });
      }
      else {
        button.disabled = true;
        tooltip = game.i18n.format("AHDRENOWN.Button.OtherModeTooltip", { name: entry.name });
      }
    }
    else if ( blocker ) {
      button.classList.add(CSS.blocked);
      button.disabled = true;
      state.innerHTML = `<i class="fa-solid fa-xmark" inert></i>`;
      tooltip = game.i18n.format("AHDRENOWN.Button.BlockedTooltip", { name: entry.name, blocker: blocker.name });
    }
    else if ( requirements.length ) {
      button.classList.add(CSS.waiting);
      button.disabled = true;
      state.innerHTML = `<i class="fa-solid fa-lock" inert></i>`;
      tooltip = game.i18n.format("AHDRENOWN.Button.RequiresTooltip", {
        name: entry.name, requirement: formatRequirements(requirements)
      });
    }
    button.dataset.tooltip = tooltip;
    button.setAttribute("aria-label", `${button.querySelector(".label").textContent}: ${tooltip}`);
  }

  const undo = container.querySelector(`.${CSS.undo}`);
  if ( undo ) undo.disabled = !items.length;
}

/* -------------------------------------------- */

/**
 * Apply the entry, or remove it if this button's mode is the one currently applied.
 * @param {PointerEvent} event
 * @returns {Promise<void>}
 */
async function onClickApply(event) {
  event.preventDefault();
  event.stopPropagation();
  const button = event.currentTarget;
  const entry = entryIndex.get(button.closest(`.${CSS.controls}`)?.dataset.entryId);
  const party = getParty();
  if ( !entry || !party || !isRenownOperational() ) return;
  try {
    const isApplied = !entry.repeatable && button.classList.contains(CSS.applied);
    if ( isApplied ) await removeEntry(entry, { party });
    else await applyEntry(entry, { party, withApproval: button.dataset.mode === APPLY_MODES.both });
  } catch(error) {
    console.error(`${MODULE_ID} | Failed to update renown for "${entry.name}".`, error);
    ui.notifications.error(game.i18n.format("AHDRENOWN.Notify.Error", { name: entry.name }));
  }
}

/* -------------------------------------------- */

/**
 * Remove the most recent application of a repeatable entry.
 * @param {PointerEvent} event
 * @returns {Promise<void>}
 */
async function onClickUndo(event) {
  event.preventDefault();
  event.stopPropagation();
  const entry = entryIndex.get(event.currentTarget.closest(`.${CSS.controls}`)?.dataset.entryId);
  const party = getParty();
  if ( !entry || !party || !isRenownOperational() ) return;
  try {
    await removeEntry(entry, { party });
  } catch(error) {
    console.error(`${MODULE_ID} | Failed to remove renown for "${entry.name}".`, error);
    ui.notifications.error(game.i18n.format("AHDRENOWN.Notify.Error", { name: entry.name }));
  }
}

/* -------------------------------------------- */

/**
 * Re-render open journal sheets so controls are injected or removed after a configuration change.
 */
export function rerenderOpenJournals() {
  const { JournalEntrySheet } = foundry.applications.sheets.journal;
  for ( const app of foundry.applications.instances.values() ) {
    if ( (app instanceof JournalEntrySheet) && app.rendered ) app.render();
  }
}
