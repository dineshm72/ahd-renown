import { CSS, MILESTONE_ATTRIBUTE, MODULE_ID, SETTINGS } from "./constants.mjs";
import { formatProgress } from "./chat.mjs";
import { MILESTONE_PAGE, MILESTONE_PAGE_UUID } from "./data/milestones.mjs";
import { sourceTitles } from "./logic/entry-index.mjs";
import {
  getMilestoneProgress, getMilestoneState, milestoneIndex, setMilestoneMarked
} from "./milestone-service.mjs";
import { entryIndex } from "./renown-service.mjs";
import { getParty, isMilestoneOperational } from "./status.mjs";

/** Number of the first item of an ordered list without a `start` attribute. */
const DEFAULT_LIST_START = 1;

/**
 * Whether milestones are tracked in journals for the current user.
 * @returns {boolean}
 */
function shouldTrack() {
  return isMilestoneOperational() && game.settings.get(MODULE_ID, SETTINGS.milestoneTracking);
}

/* -------------------------------------------- */

/**
 * Show milestone status in a rendered journal page: on AHD's Milestones and Advancement page, a mark and a button on
 * each listed milestone plus the party's progress beneath the level table; on any other page, a milestone button after
 * each paragraph that awards a milestone point. Only the rendered HTML is changed.
 * @param {foundry.applications.sheets.journal.JournalEntryPageSheet} app
 * @param {HTMLElement} html
 */
export function onRenderMilestonePage(app, html) {
  if ( app.isView === false ) return;
  removeMilestoneInjections(html);
  if ( !shouldTrack() ) return;
  const page = app.document;
  const journalId = page.parent?.id;
  if ( (journalId === MILESTONE_PAGE.journalId) && (page.id === MILESTONE_PAGE.pageId) ) decorateMilestoneList(html);
  else injectAwardControls(html, page);
  refreshMilestones(html);
}

/* -------------------------------------------- */

/**
 * Undo anything a previous pass injected into the same HTML.
 * @param {HTMLElement} html
 */
function removeMilestoneInjections(html) {
  html.querySelectorAll(`.${CSS.milestoneControls}, .${CSS.milestoneStatus}, .${CSS.milestoneProgress}`)
    .forEach(element => element.remove());
  html.querySelectorAll(`[${MILESTONE_ATTRIBUTE}]`).forEach(element => element.removeAttribute(MILESTONE_ATTRIBUTE));
  html.querySelectorAll(`.${CSS.levelReached}, .${CSS.levelNext}`).forEach(element => {
    element.classList.remove(CSS.levelReached, CSS.levelNext);
  });
}

/* -------------------------------------------- */

/**
 * Add a milestone button after each paragraph on the page that awards a milestone point. Paragraphs are recognized by
 * their link to the Milestones and Advancement page and matched to milestones by their order on the page.
 * @param {HTMLElement} html
 * @param {JournalEntryPage} page
 */
function injectAwardControls(html, page) {
  const awards = milestoneIndex.forLocation(page.parent?.id, page.id);
  if ( !awards.length ) return;
  const links = html.querySelectorAll(`a.content-link[data-uuid="${MILESTONE_PAGE_UUID}"]`);
  const paragraphs = Array.from(new Set(Array.from(links, link => link.closest("p") ?? link)));
  for ( const { milestone, index } of awards ) {
    const paragraph = paragraphs[index];
    if ( !paragraph ) {
      console.warn(`${MODULE_ID} | Milestone paragraph ${index} for milestone ${milestone.number} not found on page "${page.name}" [${page.uuid}].`);
      continue;
    }
    paragraph.after(createMilestoneControls(milestone, { inline: false }));
  }
}

/* -------------------------------------------- */

/**
 * Tag each item of AHD's numbered milestone list with its milestone and add its button, and add the progress summary
 * after the level table.
 * @param {HTMLElement} html
 */
function decorateMilestoneList(html) {
  for ( const list of html.querySelectorAll("ol") ) {
    const start = Number(list.getAttribute("start") ?? DEFAULT_LIST_START);
    Array.from(list.children).forEach((item, offset) => {
      const milestone = milestoneIndex.byNumber(start + offset);
      if ( !milestone || (item.tagName !== "LI") ) return;
      item.setAttribute(MILESTONE_ATTRIBUTE, milestone.id);
      const status = document.createElement("span");
      status.classList.add(CSS.milestoneStatus);
      (item.firstElementChild ?? item).prepend(status);
      (item.lastElementChild ?? item).append(createMilestoneControls(milestone, { inline: true }));
    });
  }
  const table = html.querySelector("table");
  if ( !table ) {
    console.warn(`${MODULE_ID} | Level table not found on the Milestones and Advancement page.`);
    return;
  }
  const progress = document.createElement("div");
  progress.classList.add(CSS.milestoneProgress);
  table.after(progress);
}

/* -------------------------------------------- */

/**
 * Build the (stateless) controls for one milestone; state is applied by refreshMilestones.
 * @param {object} milestone
 * @param {object} options
 * @param {boolean} options.inline  A compact button within the milestone list, rather than a row with a caption.
 * @returns {HTMLElement}
 */
function createMilestoneControls(milestone, { inline }) {
  const container = document.createElement(inline ? "span" : "div");
  container.classList.add(CSS.milestoneControls);
  if ( inline ) container.classList.add(CSS.milestoneInline);
  container.dataset.milestoneId = milestone.id;
  const button = document.createElement("button");
  button.type = "button";
  button.classList.add(CSS.button);
  button.innerHTML = `<i class="fa-solid fa-flag-checkered" inert></i><span class="label"></span><span class="state"></span>`;
  button.querySelector(".label").textContent = inline
    ? game.i18n.localize("AHDRENOWN.Milestone.Button")
    : game.i18n.format("AHDRENOWN.Milestone.Label", { number: milestone.number, name: milestone.name });
  button.addEventListener("click", onClickMilestone);
  container.append(button);
  if ( !inline ) {
    const caption = document.createElement("span");
    caption.classList.add(CSS.caption);
    container.append(caption);
  }
  return container;
}

/* -------------------------------------------- */

/**
 * Update every milestone mark, button, and progress summary within a root element to reflect the party's state.
 * @param {ParentNode} [root=document]
 */
export function refreshMilestones(root=document) {
  const controls = root.querySelectorAll(`.${CSS.milestoneControls}`);
  const progressPanels = root.querySelectorAll(`.${CSS.milestoneProgress}`);
  if ( !controls.length && !progressPanels.length ) return;
  if ( !shouldTrack() ) {
    removeMilestoneInjections(root instanceof Document ? root.body : root);
    return;
  }
  const state = getMilestoneState(getParty());
  for ( const container of controls ) {
    const milestone = milestoneIndex.get(container.dataset.milestoneId);
    if ( milestone ) renderMilestoneState(container, milestone, milestoneIndex.status(milestone, state));
  }
  for ( const item of root.querySelectorAll(`li[${MILESTONE_ATTRIBUTE}]`) ) {
    const milestone = milestoneIndex.get(item.getAttribute(MILESTONE_ATTRIBUTE));
    const mark = item.querySelector(`.${CSS.milestoneStatus}`);
    if ( milestone && mark ) renderListMark(mark, milestoneIndex.status(milestone, state));
  }
  if ( progressPanels.length ) {
    const progress = getMilestoneProgress(state);
    const remaining = milestoneIndex.all.filter(milestone => {
      const status = milestoneIndex.status(milestone, state);
      return !status.completed && !status.blocker;
    }).length;
    for ( const panel of progressPanels ) renderProgress(panel, progress, remaining);
  }
}

/* -------------------------------------------- */

/**
 * Describe what prevents a milestone, e.g. "Fowl Play: Kill the Shambler" or "Milestone 24: My Brother's Killer".
 * @param {{milestone: object}|{entry: object}} blocker
 * @returns {string}
 */
function blockerName(blocker) {
  if ( blocker.entry ) return blocker.entry.name;
  return game.i18n.format("AHDRENOWN.Milestone.Label", { number: blocker.milestone.number, name: blocker.milestone.name });
}

/* -------------------------------------------- */

/**
 * Describe a milestone's state for its tooltip and caption.
 * @param {object} status  Result of MilestoneIndex#status.
 * @returns {{text: string, action: string}}  The state, and what clicking does (empty when it can't be clicked).
 */
function describeStatus(status) {
  const outcomes = status.linkedEntryIds.map(id => entryIndex.get(id)).filter(Boolean);
  const listFormat = new Intl.ListFormat(game.i18n.lang, { type: "conjunction" });
  const earnedThrough = outcomes.length
    ? game.i18n.format("AHDRENOWN.Milestone.EarnedThrough", { outcome: listFormat.format(outcomes.map(entry => entry.name)) })
    : "";
  if ( status.manual ) {
    return {
      text: [game.i18n.localize("AHDRENOWN.Milestone.Marked"), earnedThrough].filter(Boolean).join(" "),
      action: game.i18n.localize("AHDRENOWN.Milestone.ClickToUnmark")
    };
  }
  if ( status.completed ) {
    return {
      text: earnedThrough,
      action: game.i18n.format("AHDRENOWN.Milestone.RemoveOutcomeToUnmark", { source: listFormat.format(sourceTitles(outcomes)) })
    };
  }
  if ( status.blocker ) {
    return { text: game.i18n.format("AHDRENOWN.Milestone.Blocked", { blocker: blockerName(status.blocker) }), action: "" };
  }
  return { text: game.i18n.localize("AHDRENOWN.Milestone.NotEarned"), action: game.i18n.localize("AHDRENOWN.Milestone.ClickToMark") };
}

/* -------------------------------------------- */

/**
 * Apply a milestone's state to its button and caption.
 * @param {HTMLElement} container
 * @param {object} milestone
 * @param {object} status  Result of MilestoneIndex#status.
 */
function renderMilestoneState(container, milestone, status) {
  const button = container.querySelector("button");
  const state = button.querySelector(".state");
  const { text, action } = describeStatus(status);
  button.classList.remove(CSS.applied, CSS.blocked);
  button.disabled = false;
  state.innerHTML = "";
  if ( status.completed ) {
    button.classList.add(CSS.applied);
    state.innerHTML = `<i class="fa-solid fa-check" inert></i>`;
    button.disabled = !status.manual;
  }
  else if ( status.blocker ) {
    button.classList.add(CSS.blocked);
    state.innerHTML = `<i class="fa-solid fa-xmark" inert></i>`;
    button.disabled = true;
  }
  const label = game.i18n.format("AHDRENOWN.Milestone.Label", { number: milestone.number, name: milestone.name });
  const tooltip = [`${label}: ${text}`, action].filter(Boolean).join(" ");
  button.dataset.tooltip = tooltip;
  button.setAttribute("aria-label", tooltip);
  const caption = container.querySelector(`.${CSS.caption}`);
  if ( caption ) caption.textContent = text;
}

/* -------------------------------------------- */

/**
 * Show a check or X before a listed milestone, or nothing while it is still open.
 * @param {HTMLElement} mark
 * @param {object} status  Result of MilestoneIndex#status.
 */
function renderListMark(mark, status) {
  mark.classList.remove(CSS.applied, CSS.blocked);
  mark.innerHTML = "";
  delete mark.dataset.tooltip;
  if ( status.completed ) {
    mark.classList.add(CSS.applied);
    mark.innerHTML = `<i class="fa-solid fa-check" inert></i>`;
    mark.dataset.tooltip = describeStatus(status).text;
  }
  else if ( status.blocker ) {
    mark.classList.add(CSS.blocked);
    mark.innerHTML = `<i class="fa-solid fa-xmark" inert></i>`;
    mark.dataset.tooltip = describeStatus(status).text;
  }
}

/* -------------------------------------------- */

/**
 * Show the party's milestone points and level, and highlight the level table's rows: levels reached, and the next one.
 * @param {HTMLElement} panel
 * @param {{points: number, level: number, next: ({level: number, remaining: number}|null)}} progress
 * @param {number} remaining  Milestones neither earned nor prevented.
 */
function renderProgress(panel, progress, remaining) {
  const party = getParty();
  panel.innerHTML = "";
  const heading = document.createElement("strong");
  heading.textContent = game.i18n.format("AHDRENOWN.Milestone.ProgressHeading", { party: party?.name ?? "" });
  const summary = document.createElement("span");
  summary.textContent = `${formatProgress(progress)} ${game.i18n.format("AHDRENOWN.Milestone.Remaining", {
    remaining, total: milestoneIndex.all.length
  })}`;
  panel.append(heading, " ", summary);
  const table = panel.previousElementSibling;
  if ( table?.tagName !== "TABLE" ) return;
  for ( const row of table.querySelectorAll("tbody tr") ) {
    const level = Number(row.cells[0]?.textContent.trim());
    row.classList.toggle(CSS.levelReached, level <= progress.level);
    row.classList.toggle(CSS.levelNext, level === progress.next?.level);
  }
}

/* -------------------------------------------- */

/**
 * Mark a milestone manually, or unmark it if it is marked.
 * @param {PointerEvent} event
 * @returns {Promise<void>}
 */
async function onClickMilestone(event) {
  event.preventDefault();
  event.stopPropagation();
  const milestone = milestoneIndex.get(event.currentTarget.closest(`.${CSS.milestoneControls}`)?.dataset.milestoneId);
  const party = getParty();
  if ( !milestone || !party || !isMilestoneOperational() ) return;
  const marked = getMilestoneState(party).manualIds.has(milestone.id);
  try {
    await setMilestoneMarked(milestone, !marked, { party });
  } catch(error) {
    console.error(`${MODULE_ID} | Failed to update milestone ${milestone.number}.`, error);
    ui.notifications.error(game.i18n.format("AHDRENOWN.Notify.MilestoneError", { number: milestone.number }));
  }
}
