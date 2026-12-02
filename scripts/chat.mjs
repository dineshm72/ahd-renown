import { CHAT_CARD_MODES, CSS, MODULE_ID, SETTINGS } from "./constants.mjs";
import { FACTIONS_BY_KEY } from "./data/factions.mjs";
import { LEVEL_TABLE_SECTION, MILESTONE_PAGE_UUID } from "./data/milestones.mjs";

/** Tab group and tab id of dnd5e's Renown tab on actor sheets. */
const SHEET_TAB_GROUP = "primary";
const RENOWN_TAB = "renown";

/**
 * Post a chat card announcing that renown was gained or removed, according to the chat card setting.
 * @param {object} entry                     The renown entry.
 * @param {object} options
 * @param {Actor} options.party              The party actor.
 * @param {boolean} options.removed          Whether the entry was removed rather than applied.
 * @param {boolean} options.withApproval     Whether AHD approval was changed alongside renown.
 * @returns {Promise<ChatMessage|void>}
 */
export async function postRenownCard(entry, { party, removed, withApproval }) {
  const mode = game.settings.get(MODULE_ID, SETTINGS.chatCards);
  if ( mode === CHAT_CARD_MODES.off ) return;
  const { escapeHTML } = foundry.utils;
  const sign = removed ? -1 : 1;
  const changes = Object.entries(entry.approval).map(([npcKey, delta]) => {
    const factionName = FACTIONS_BY_KEY.get(npcKey)?.name ?? npcKey;
    const value = sign * delta;
    const direction = (value > 0) ? "positive" : (value < 0) ? "negative" : "neutral";
    return `<li class="${direction}">${escapeHTML(factionName)} ${value.signedString()}</li>`;
  }).join("");
  const headingKey = removed ? "AHDRENOWN.Chat.Removed" : "AHDRENOWN.Chat.Gained";
  const icon = removed ? "fa-solid fa-rotate-left" : "fa-solid fa-wreath-laurel";
  const partyLink = `<a class="${CSS.partyLink}" data-uuid="${escapeHTML(party.uuid)}">${escapeHTML(party.name)}</a>`;
  const approvalLink = `<a class="${CSS.approvalTrackerLink}">${escapeHTML(game.i18n.localize("AHDRENOWN.Chat.Approval"))}</a>`;
  const approvalNote = withApproval
    ? `<p class="${CSS.chatApprovalNote}">${game.i18n.format("AHDRENOWN.Chat.WithApproval", { approval: approvalLink })}</p>`
    : "";
  const content = `
    <div class="${CSS.chatCard}${removed ? " removed" : ""}">
      <p class="heading"><i class="${icon}" inert></i> ${game.i18n.format(headingKey, { party: partyLink })}</p>
      <p class="entry">${escapeHTML(entry.name)}</p>
      <ul class="${CSS.chatChanges}">${changes}</ul>
      ${approvalNote}
    </div>`;
  const whisper = (mode === CHAT_CARD_MODES.gm) ? game.users.filter(user => user.isGM).map(user => user.id) : [];
  return ChatMessage.implementation.create({
    content,
    whisper,
    speaker: ChatMessage.implementation.getSpeaker({ actor: party })
  });
}

/* -------------------------------------------- */

/**
 * Post a chat card, whispered to Gamemasters, announcing that a milestone was earned or is no longer earned, if
 * milestone chat cards are enabled. The milestone links to its section of AHD's Milestones and Advancement page.
 * @param {object} milestone
 * @param {object} options
 * @param {Actor} options.party
 * @param {boolean} options.removed               Whether the milestone is no longer earned.
 * @param {{points: number, level: number, next: ({level: number, remaining: number}|null)}} options.progress
 *   The party's progress after the change.
 * @param {number|null} [options.levelReached]    The level this milestone brought the party to, if any.
 * @returns {Promise<ChatMessage|void>}
 */
export async function postMilestoneCard(milestone, { party, removed, progress, levelReached=null }) {
  if ( !game.settings.get(MODULE_ID, SETTINGS.milestoneChatCards) ) return;
  const { escapeHTML } = foundry.utils;
  const headingKey = removed ? "AHDRENOWN.Chat.MilestoneRemoved" : "AHDRENOWN.Chat.MilestoneEarned";
  const icon = removed ? "fa-solid fa-rotate-left" : "fa-solid fa-flag-checkered";
  const partyLink = `<a class="${CSS.partyLink}" data-uuid="${escapeHTML(party.uuid)}">${escapeHTML(party.name)}</a>`;
  const label = game.i18n.format("AHDRENOWN.Milestone.Label", { number: milestone.number, name: milestone.name });
  const { enrichHTML } = foundry.applications.ux.TextEditor.implementation;
  const milestoneLink = await enrichHTML(`@UUID[${MILESTONE_PAGE_UUID}#${milestone.section}]{${label}}`);
  const pointsText = escapeHTML(game.i18n.format("AHDRENOWN.Milestone.Points", {
    points: progress.points, level: progress.level
  }));
  const nextLevelText = progress.next
    ? await enrichHTML(`@UUID[${MILESTONE_PAGE_UUID}#${LEVEL_TABLE_SECTION}]{${formatNextLevel(progress.next)}}`)
    : escapeHTML(formatNextLevel(null));
  const levelUp = levelReached
    ? `<p class="${CSS.chatLevelUp}">${escapeHTML(game.i18n.format("AHDRENOWN.Chat.LevelReached", { level: levelReached }))}</p>`
    : "";
  const content = `
    <div class="${CSS.chatCard} ${CSS.chatMilestone}${removed ? " removed" : ""}">
      <p class="heading"><i class="${icon}" inert></i> ${game.i18n.format(headingKey, { party: partyLink })}</p>
      <p class="entry">${milestoneLink}</p>
      <p class="${CSS.chatProgress}">${pointsText} ${nextLevelText}</p>
      ${levelUp}
    </div>`;
  return ChatMessage.implementation.create({
    content,
    whisper: game.users.filter(user => user.isGM).map(user => user.id),
    speaker: ChatMessage.implementation.getSpeaker({ actor: party })
  });
}

/* -------------------------------------------- */

/**
 * Describe milestone progress, e.g. "9 milestone points (level 7). 3 more for level 8."
 * @param {{points: number, level: number, next: ({level: number, remaining: number}|null)}} progress
 * @returns {string}
 */
export function formatProgress({ points, level, next }) {
  const current = game.i18n.format("AHDRENOWN.Milestone.Points", { points, level });
  return `${current} ${formatNextLevel(next)}`;
}

/* -------------------------------------------- */

/**
 * Describe the points still needed for the next level, e.g. "3 more for level 8.", or that no levels remain.
 * @param {{level: number, remaining: number}|null} next
 * @returns {string}
 */
function formatNextLevel(next) {
  return next
    ? game.i18n.format("AHDRENOWN.Milestone.Next", { remaining: next.remaining, level: next.level })
    : game.i18n.localize("AHDRENOWN.Milestone.MaxLevel");
}

/* -------------------------------------------- */

/**
 * Activate the links in this module's chat cards.
 * The party name opens the party's sheet on its Renown tab, for anyone who can observe the party; others see plain
 * text. The approval note is only shown to Gamemasters, since players can't see AHD's approval, and its link opens
 * AHD's Approval Tracker, which AHD only lets Gamemasters open.
 * @param {ChatMessage} message
 * @param {HTMLElement} html
 */
export function onRenderChatMessage(message, html) {
  const cards = html.querySelectorAll(`.${CSS.chatCard}`);
  if ( !cards.length ) return;
  for ( const card of cards ) {
    for ( const link of card.querySelectorAll(`a.${CSS.partyLink}`) ) activatePartyLink(link);
    if ( !game.user.isGM ) {
      for ( const note of card.querySelectorAll(`.${CSS.chatApprovalNote}`) ) note.remove();
      continue;
    }
    for ( const link of card.querySelectorAll(`a.${CSS.approvalTrackerLink}`) ) activateTrackerLink(link);
  }
}

/* -------------------------------------------- */

/**
 * Make a party name open the party's Renown tab, or turn it into plain text if the user can't observe the party.
 * @param {HTMLAnchorElement} link
 */
function activatePartyLink(link) {
  const party = fromUuidSync(link.dataset.uuid);
  if ( !(party instanceof Actor) || !party.testUserPermission(game.user, "OBSERVER") ) {
    link.replaceWith(link.textContent);
    return;
  }
  link.dataset.tooltip = game.i18n.localize("AHDRENOWN.Chat.OpenParty");
  link.addEventListener("click", event => {
    event.preventDefault();
    openRenownTab(party).catch(error => console.error(`${MODULE_ID} | Could not open ${party.name}'s sheet`, error));
  });
}

/* -------------------------------------------- */

/**
 * Make the approval mention open AHD's Approval Tracker, or turn it into plain text if the tracker isn't available.
 * @param {HTMLAnchorElement} link
 */
function activateTrackerLink(link) {
  const tracker = globalThis.houseDivided?.ui?.reputation;
  if ( !tracker ) {
    link.replaceWith(link.textContent);
    return;
  }
  link.dataset.tooltip = game.i18n.localize("AHDRENOWN.Chat.OpenTracker");
  link.addEventListener("click", event => {
    event.preventDefault();
    tracker.render({ force: true });
  });
}

/* -------------------------------------------- */

/**
 * Open an actor's sheet on its Renown tab (or its default tab if the sheet has no Renown tab), bringing it to the
 * front if it is already open.
 * @param {Actor} actor
 * @returns {Promise<void>}
 */
export async function openRenownTab(actor) {
  const sheet = actor.sheet;
  const hasRenownTab = sheet.constructor.TABS?.some(({ tab, condition }) => (tab === RENOWN_TAB)
    && (!condition || condition(actor))) ?? false;
  if ( !sheet.rendered ) {
    if ( hasRenownTab ) sheet.tabGroups[SHEET_TAB_GROUP] = RENOWN_TAB;
    await sheet.render({ force: true });
    return;
  }
  if ( hasRenownTab ) sheet.changeTab(RENOWN_TAB, SHEET_TAB_GROUP);
  if ( sheet.minimized ) await sheet.maximize();
  sheet.bringToFront();
}
