/** Lowest approval value AHD's tracker displays. */
export const APPROVAL_MIN = -10;

/** Highest approval value AHD's tracker displays. */
export const APPROVAL_MAX = 10;

/**
 * AHD's approval tiers. A value belongs to the first tier whose `max` is greater than or equal to it.
 * `min` is the lowest value in the tier and is what dnd5e Faction ranks store as their renown threshold.
 * `rankId` is a fixed 16-character document-style id so repeated faction setup updates ranks in place.
 * @type {ReadonlyArray<Readonly<{rankId: string, label: string, min: number, max: number}>>}
 */
export const TIERS = Object.freeze([
  Object.freeze({ rankId: "ahdRankDespised0", label: "Despised", min: APPROVAL_MIN, max: -7 }),
  Object.freeze({ rankId: "ahdRankScorned00", label: "Scorned", min: -6, max: -4 }),
  Object.freeze({ rankId: "ahdRankUnfriend0", label: "Unfriendly", min: -3, max: -1 }),
  Object.freeze({ rankId: "ahdRankNeutral00", label: "Neutral", min: 0, max: 0 }),
  Object.freeze({ rankId: "ahdRankFriendly0", label: "Friendly", min: 1, max: 3 }),
  Object.freeze({ rankId: "ahdRankLoyal0000", label: "Loyal", min: 4, max: 6 }),
  Object.freeze({ rankId: "ahdRankDevoted00", label: "Devoted", min: 7, max: APPROVAL_MAX })
]);

/**
 * Clamp a raw approval or renown value to the range AHD displays.
 * @param {number} value
 * @returns {number}
 */
export function clampApproval(value) {
  const numeric = Number.isFinite(value) ? value : 0;
  return Math.min(APPROVAL_MAX, Math.max(APPROVAL_MIN, numeric));
}

/**
 * Determine AHD's approval tier for a value, matching the tracker's own calculation.
 * @param {number} value  Raw value; clamped before lookup.
 * @returns {string}      Tier label.
 */
export function tierFor(value) {
  const clamped = clampApproval(value);
  return TIERS.find(tier => clamped <= tier.max).label;
}

/**
 * Build dnd5e Faction `system.ranks` data from the approval tiers.
 * @returns {Record<string, {name: string, renown: number}>}
 */
export function buildFactionRanks() {
  return Object.fromEntries(TIERS.map(tier => [tier.rankId, { name: tier.label, renown: tier.min }]));
}
