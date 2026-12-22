import { AHD_MODULE_ID, AHD_REPUTATION_SETTING, CSS } from "./constants.mjs";
import { FACTIONS_BY_KEY } from "./data/factions.mjs";
import { compareApprovalToRenown } from "./logic/approval-sync.mjs";
import { getRenownTotals } from "./renown-service.mjs";
import { getParty, isRenownOperational } from "./status.mjs";

/**
 * Add each NPC's party renown, its tier, and a mismatch warning to AHD's Approval Tracker.
 * @param {ApplicationV2} app
 * @param {HTMLElement} html
 */
export function onRenderApprovalTracker(app, html) {
  if ( !isRenownOperational() ) return;
  const stored = game.settings.get(AHD_MODULE_ID, AHD_REPUTATION_SETTING) ?? {};
  const totals = getRenownTotals(getParty());
  for ( const section of html.querySelectorAll("section.reputation[data-npc]") ) {
    const faction = FACTIONS_BY_KEY.get(section.dataset.npc);
    const wrapper = section.querySelector(".bar-wrapper");
    if ( !faction || !wrapper ) continue;
    wrapper.querySelector(`.${CSS.trackerStatus}`)?.remove();
    const comparison = compareApprovalToRenown(stored[faction.key], totals.get(faction.identifier));
    wrapper.append(createStatus(comparison));
  }
}

/* -------------------------------------------- */

/**
 * @param {ReturnType<typeof compareApprovalToRenown>} comparison
 * @returns {HTMLElement}
 */
function createStatus(comparison) {
  const status = document.createElement("span");
  status.classList.add(CSS.trackerStatus);
  status.textContent = game.i18n.format("AHDRENOWN.Tracker.Renown", {
    value: comparison.renown.signedString(),
    tier: comparison.renownTier
  });
  if ( !comparison.matches ) {
    status.classList.add("mismatch");
    const hintKey = comparison.saturated ? "AHDRENOWN.Tracker.MismatchSaturated" : "AHDRENOWN.Tracker.Mismatch";
    status.dataset.tooltip = game.i18n.format(hintKey, {
      approval: comparison.approval.signedString(),
      renown: comparison.renown.signedString()
    });
    const icon = document.createElement("i");
    icon.className = "fa-solid fa-triangle-exclamation";
    icon.setAttribute("inert", "");
    status.prepend(icon, " ");
  }
  return status;
}

/* -------------------------------------------- */

/**
 * Re-render AHD's Approval Tracker if it is open.
 */
export function rerenderApprovalTracker() {
  const tracker = globalThis.houseDivided?.ui?.reputation;
  if ( tracker?.rendered ) tracker.render();
}
