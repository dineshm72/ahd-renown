import { APPROVAL_MAX, clampApproval, tierFor } from "./tiers.mjs";

/**
 * Compare AHD's stored approval with the party's renown for a single NPC.
 *
 * AHD clamps the stored approval to ±10 before applying each change, while renown is a plain sum. Once an NPC has
 * hit either limit the two can therefore legitimately diverge; `saturated` reports when that may be the cause.
 * @param {number|undefined} storedApproval  Raw value from the `house-divided.reputation` setting.
 * @param {number|undefined} renownTotal     The party's summed renown with the matching faction.
 * @returns {{approval: number, renown: number, renownTier: string, matches: boolean, saturated: boolean}}
 */
export function compareApprovalToRenown(storedApproval, renownTotal) {
  const approval = clampApproval(storedApproval ?? 0);
  const renown = Number.isFinite(renownTotal) ? renownTotal : 0;
  const matches = approval === clampApproval(renown);
  const saturated = (Math.abs(approval) === APPROVAL_MAX) || (Math.abs(renown) >= APPROVAL_MAX);
  return { approval, renown, renownTier: tierFor(renown), matches, saturated };
}
