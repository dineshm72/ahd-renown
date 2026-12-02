import { deepFreeze } from "./entries.mjs";

/** AHD's Milestones and Advancement page (Getting Started), which lists every milestone and the level table. */
export const MILESTONE_PAGE = Object.freeze({ journalId: "D1QzSUnec7ZApnDF", pageId: "mhIzp2kUkLiWEKB8" });

/** Document UUID of the Milestones and Advancement page, as AHD's links to it render. */
export const MILESTONE_PAGE_UUID = `JournalEntry.${MILESTONE_PAGE.journalId}.JournalEntryPage.${MILESTONE_PAGE.pageId}`;

/** Section anchor of the Milestone Advancement heading, which the level table sits beneath. */
export const LEVEL_TABLE_SECTION = "milestone-advancement";

/** The level characters start A House Divided at, before any milestone points. */
export const STARTING_LEVEL = 5;

/** Total milestone points needed to reach each level, from AHD's level table. */
export const LEVEL_THRESHOLDS = deepFreeze([
  { level: 6, total: 3 },
  { level: 7, total: 7 },
  { level: 8, total: 12 },
  { level: 9, total: 18 },
  { level: 10, total: 25 }
]);

/** Section anchors (Foundry table-of-contents slugs) of the Milestones and Advancement page, per act and manor. */
const SECTIONS = Object.freeze({
  act1Ruined: "ruined-manor",
  act1Feyward: "feyward-manor",
  act1Shadeward: "shadeward-manor",
  act2Ruined: "ruined-manor$1",
  act2Feyward: "feyward-manor$1",
  act2Shadeward: "shadeward-manor$1",
  act3Ruined: "ruined-manor$2",
  act3Feyward: "feyward-manor$2",
  act3Shadeward: "shadeward-manor$2",
  act3Sanctum: "planar-sanctum"
});

/** Journal ids of the AHD journals that award milestones. */
const JOURNALS = Object.freeze({
  estateInRuin: "x9xlmkKYSp1PEYAf",
  faerieStronghold: "Kr7jDRSSoh9h54FH",
  worldOfDarkness: "K9oTVoVEUPWHM45k",
  feywardManor: "U2ppHFJibD9KbXyQ",
  ruinedManor: "LN4SCKh6mrBB5fCB",
  skitteringGrove: "fnNToxGl9e4bBlrv",
  shatteredSanctum: "JQTx5TJdy2fWcADT"
});

/** Outcomes that end the adventure through the Planar Conduit, used for the Planar Sanctum milestones. */
const CONDUIT_ENDINGS = Object.freeze([
  "material-possessions-plant-the-acorn",
  "material-possessions-fey-trickster",
  "patricide-shadows-dominion",
  "patricide-master-of-shadow"
]);

/** Outcomes that repair and power the portal to the Planar Sanctum. */
const PORTAL_REPAIRS = Object.freeze([
  "material-possessions-repair-and-power-the-portal-to-the-planar-sanctum",
  "patricide-repair-and-power-the-portal-to-the-planar-sanctum"
]);

/**
 * @param {string} journalId
 * @param {string} pageId
 * @param {number} [index=0]
 * @returns {{journalId: string, pageId: string, index: number}}
 */
function at(journalId, pageId, index=0) {
  return { journalId, pageId, index };
}

/**
 * The 30 milestones in AHD's Milestones and Advancement page, each worth one milestone point.
 *
 * - `number`: the milestone's number in AHD's list.
 * - `name`: the title of the page(s) that award it, without the Quest:/Event: prefix.
 * - `section`: the anchor of its act and manor heading on the Milestones and Advancement page, for links to it.
 * - `locations`: where AHD's "earns the party a Milestone Point" paragraphs are: the journal page, and the paragraph's
 *   position among those paragraphs on the page (zero-based). The milestone's button is shown after each one.
 * - `completedBy`: outcomes whose application earns the milestone. Outcomes for failing, abandoning, or betraying a
 *   quest, and side reactions, are left out. Empty when no outcome corresponds to earning it.
 * - `onlyThroughOutcomes`: `completedBy` covers every way to earn the milestone, so it is no longer possible once all
 *   of those outcomes are. When false, the milestone can also be earned in ways no outcome records.
 * - `excludes` (optional): milestones that can't both be earned. The relation is symmetric; list it on one side only.
 *
 * Any milestone can also be marked manually.
 * @type {ReadonlyArray<Readonly<Milestone>>}
 */
export const MILESTONES = deepFreeze([
  {
    id: "desperate-escape", number: 1, name: "Desperate Escape", section: SECTIONS.act1Ruined,
    locations: [at(JOURNALS.estateInRuin, "tfp0I9VUbtICy5xY", 1)],
    completedBy: ["fey-usks-introduction-hear-usk-out", "shade-usks-introduction-hear-usk-out"],
    onlyThroughOutcomes: false
  },
  {
    id: "field-to-table", number: 2, name: "Field to Table", section: SECTIONS.act1Feyward,
    locations: [at(JOURNALS.faerieStronghold, "sRSKKq4KJ5IiQtxQ")],
    completedBy: [
      "a-spritely-stew-kill-the-sprites-and-collect-the-bodies",
      "a-meal-to-die-for-poison-the-food-without-the-scullion-knowing",
      "a-meal-to-die-for-poison-the-food-but-the-scullion-finds-out",
      "a-meal-to-die-for-the-red-scullion-is-removed"
    ],
    onlyThroughOutcomes: true
  },
  {
    id: "watery-impasse", number: 3, name: "Watery Impasse", section: SECTIONS.act1Feyward,
    locations: [at(JOURNALS.faerieStronghold, "3cQ2Q8C3DyucQmhb")],
    completedBy: [
      "watery-impasse-convince-stucky-to-give-up-and-let-herniva-leave",
      "watery-impasse-convince-herniva-to-turn-over-the-orb",
      "watery-impasse-convince-herniva-to-help-stucky",
      "watery-impasse-kill-one-or-both-of-the-sea-creatures"
    ],
    onlyThroughOutcomes: true
  },
  {
    id: "fowl-play", number: 4, name: "Fowl Play", section: SECTIONS.act1Feyward,
    locations: [at(JOURNALS.faerieStronghold, "eTK5Btcz4zbUBooA")],
    completedBy: ["fowl-play-lure-the-flowering-shambler-out-of-the-manor"],
    onlyThroughOutcomes: false
  },
  {
    id: "overstayed-welcome", number: 5, name: "Overstayed Welcome", section: SECTIONS.act1Feyward,
    locations: [at(JOURNALS.faerieStronghold, "cOhDmPNxfDcpKMmg")],
    completedBy: [
      "overstayed-welcome-persuade-their-leader",
      "overstayed-welcome-intimidate-them",
      "overstayed-welcome-poison-and-subdue-them",
      "overstayed-welcome-beat-them-senseless",
      "overstayed-welcome-kill-them-all"
    ],
    onlyThroughOutcomes: true
  },
  {
    id: "gallery-mirror", number: 6, name: "F08. Gallery", section: SECTIONS.act1Feyward,
    locations: [at(JOURNALS.feywardManor, "vs6YMdSPzQrrDprq")],
    completedBy: [],
    onlyThroughOutcomes: false
  },
  {
    id: "keepers-crescent", number: 7, name: "Keeper's Crescent", section: SECTIONS.act1Shadeward,
    locations: [at(JOURNALS.worldOfDarkness, "eOsuAgxEzsRVmyAg")],
    completedBy: ["keepers-crescent-defeat-the-scorncrow"],
    onlyThroughOutcomes: true
  },
  {
    id: "home-sweet-home", number: 8, name: "Home Sweet Home", section: SECTIONS.act1Shadeward,
    locations: [at(JOURNALS.worldOfDarkness, "NtaWniCfrRJ2806l")],
    completedBy: ["home-sweet-home-find-and-disable-the-seals"],
    onlyThroughOutcomes: true
  },
  {
    id: "the-shiftless-dead", number: 9, name: "The Shiftless Dead", section: SECTIONS.act1Shadeward,
    locations: [at(JOURNALS.worldOfDarkness, "3KyagCw1Wuw83itW")],
    completedBy: [
      "the-shiftless-dead-destroy-the-wraiths-specters-and-shadows-but-spare-the-shadow-servants",
      "the-shiftless-dead-destroy-the-wraiths-specters-shadows-and-shadow-servants"
    ],
    onlyThroughOutcomes: true
  },
  {
    id: "a-macabre-soiree", number: 10, name: "A Macabre Soiree", section: SECTIONS.act1Shadeward,
    locations: [at(JOURNALS.worldOfDarkness, "Q5ML0pgGYPyQa3zg")],
    completedBy: ["a-macabre-soiree-deal-with-the-boneless-dancers-once-and-for-all"],
    onlyThroughOutcomes: true
  },
  {
    // A failed hunt can be retried, so failing outcomes don't make this impossible.
    id: "the-shadow-hunt", number: 11, name: "The Shadow Hunt", section: SECTIONS.act1Shadeward,
    locations: [at(JOURNALS.worldOfDarkness, "vTy3pbvT9rXbvC82")],
    completedBy: ["the-shadow-hunt-help-vaxillus-defeat-the-shadowmaw"],
    onlyThroughOutcomes: false
  },
  {
    id: "destroy-something-beautiful", number: 12, name: "Destroy Something Beautiful", section: SECTIONS.act1Shadeward,
    locations: [at(JOURNALS.worldOfDarkness, "gk0LADbuSUquBhKl")],
    completedBy: [
      "destroy-something-beautiful-kill-the-bramblefly-undiscovered",
      "destroy-something-beautiful-kill-the-bramblefly-and-bring-its-carcass-or-bits-to-vaxillus",
      "destroy-something-beautiful-hell-never-know-the-difference"
    ],
    onlyThroughOutcomes: true
  },
  {
    id: "erudite-passage", number: 13, name: "Erudite Passage", section: SECTIONS.act1Shadeward,
    locations: [at(JOURNALS.worldOfDarkness, "NxPNP0H1U6M0yRqp")],
    completedBy: ["erudite-passage-fix-the-portal-for-vostolas"],
    onlyThroughOutcomes: true
  },
  {
    id: "wight-patrol", number: 14, name: "Wight Patrol", section: SECTIONS.act2Ruined,
    locations: [at(JOURNALS.estateInRuin, "UABNLlUeQ63FhlnD")],
    completedBy: ["wight-patrol-destroying-their-haven"],
    onlyThroughOutcomes: false
  },
  {
    // Listed under R13. Dining Hall, but awarded in Desperate Escape, which also awards milestone 1.
    id: "arcane-wraiths", number: 15, name: "R13. Dining Hall", section: SECTIONS.act2Ruined,
    locations: [at(JOURNALS.estateInRuin, "tfp0I9VUbtICy5xY", 0), at(JOURNALS.ruinedManor, "1dClw8TQYJAPuvGi", 0)],
    completedBy: ["desperate-escape-returning-for-vengeance"],
    onlyThroughOutcomes: false
  },
  {
    id: "colossal-spider", number: 16, name: "The Skittering Grove", section: SECTIONS.act2Ruined,
    locations: [at(JOURNALS.skitteringGrove, "JezR262gGav5xh6t")],
    completedBy: ["r38-the-great-tree-clearing-the-ruined-manor"],
    onlyThroughOutcomes: false
  },
  {
    id: "elscieth-or-sylvaria", number: 17, name: "Chirneros' Love or Reverie's End", section: SECTIONS.act2Feyward,
    locations: [at(JOURNALS.faerieStronghold, "RDt48DcdLD9cqDOo"), at(JOURNALS.faerieStronghold, "96c5HpUZiBTOatFO")],
    completedBy: [
      "chirneros-love-restore-elscieths-humanity",
      "chirneros-love-chirneros-restores-elscieth-alone",
      "reveries-end-convince-saedia-to-release-sylvaria",
      "reveries-end-force-saedia-to-release-sylvaria",
      "reveries-end-defeat-saedia-to-force-the-release-of-sylvaria"
    ],
    onlyThroughOutcomes: true
  },
  {
    id: "our-revel-now-is-ended", number: 18, name: "Our Revel Now Is Ended", section: SECTIONS.act2Feyward,
    locations: [at(JOURNALS.faerieStronghold, "90H60cSix9ma9Sgk")],
    completedBy: [
      "our-revel-now-is-ended-banish-the-revel",
      "our-revel-now-is-ended-defeat-the-revel-before-sylvaria-can-consume-it",
      "our-revel-now-is-ended-sylvaria-destroys-the-revel"
    ],
    onlyThroughOutcomes: true
  },
  {
    // The Fatal Revelation outcomes only follow the petrified statue's unveiling, so they stand in for completing it.
    id: "masterpiece-or-severance", number: 19, name: "Lyranth's Masterpiece or Severance", section: SECTIONS.act2Shadeward,
    locations: [at(JOURNALS.worldOfDarkness, "g5v5OSDpCfd3I1Ku"), at(JOURNALS.worldOfDarkness, "zQxjtTe64pDvdGrI")],
    completedBy: [
      "lyranths-masterpiece-masterwork-statue-alternate-ending",
      "lyranths-masterpiece-a-fatal-revelation-blamed",
      "lyranths-masterpiece-a-fatal-revelation-talked-their-way-out",
      "lyranths-masterpiece-a-fatal-revelation-kryns-approval",
      "severance-let-vivesna-execute-lyranth",
      "severance-convince-vivesna-to-spare-lyranth"
    ],
    onlyThroughOutcomes: true
  },
  {
    id: "widowmaker-or-trimming-the-will", number: 20, name: "Widowmaker or Trimming the Will", section: SECTIONS.act2Shadeward,
    locations: [at(JOURNALS.worldOfDarkness, "UPEYpvmHfXqfOJEX"), at(JOURNALS.worldOfDarkness, "ogTkXNCVctvmUp2t")],
    completedBy: [
      "widowmaker-vivesna-present-when-kryn-is-killed",
      "widowmaker-no-one-else-present-when-kryn-is-killed",
      "widowmaker-kill-kryn-but-frame-vaxillus",
      "trimming-the-will-kill-vaxillus-quietly-without-implicating-kryn-or-the-party",
      "trimming-the-will-kill-vaxillus-openly-incurring-the-wrath-of-the-manor"
    ],
    onlyThroughOutcomes: false
  },
  {
    id: "in-a-mirror-darkly", number: 21, name: "In a Mirror, Darkly", section: SECTIONS.act3Ruined,
    locations: [at(JOURNALS.estateInRuin, "gZcmW4fALCF3iwkH")],
    completedBy: ["in-a-mirror-darkly-clearing-the-ruined-manor"],
    onlyThroughOutcomes: false
  },
  {
    id: "master-bedroom", number: 22, name: "R21. The Master Bedroom", section: SECTIONS.act3Ruined,
    locations: [at(JOURNALS.ruinedManor, "bN8UThZWXJ04ndwk")],
    completedBy: PORTAL_REPAIRS,
    onlyThroughOutcomes: false
  },
  {
    id: "planar-intrusion", number: 23, name: "Planar Intrusion", section: SECTIONS.act3Ruined,
    locations: [at(JOURNALS.estateInRuin, "ohNULn0egCTMgjYz")],
    completedBy: PORTAL_REPAIRS,
    onlyThroughOutcomes: false
  },
  {
    // Sylvaria's route requires Kryn dead, and Kryn's requires Sylvaria removed, so the routes exclude each other.
    id: "my-brothers-killer", number: 24, name: "My Brother's Killer", section: SECTIONS.act3Feyward,
    locations: [at(JOURNALS.faerieStronghold, "yEahhspi0pne1ZGS")],
    completedBy: ["my-brothers-killer-kill-kryn"],
    onlyThroughOutcomes: true,
    excludes: ["sororicide", "patricide"]
  },
  {
    id: "material-possessions", number: 25, name: "Material Possessions", section: SECTIONS.act3Feyward,
    locations: [at(JOURNALS.faerieStronghold, "HK5dhhPNIaF96Lta")],
    completedBy: ["material-possessions-plant-the-acorn"],
    onlyThroughOutcomes: true,
    excludes: ["sororicide", "patricide"]
  },
  {
    // Every claimant must be removed, and no single outcome records that, so this is marked manually.
    id: "sororicide", number: 26, name: "Sororicide", section: SECTIONS.act3Shadeward,
    locations: [at(JOURNALS.worldOfDarkness, "L1YXWE3eswx8YDDp")],
    completedBy: [],
    onlyThroughOutcomes: false
  },
  {
    id: "patricide", number: 27, name: "Patricide", section: SECTIONS.act3Shadeward,
    locations: [at(JOURNALS.worldOfDarkness, "BFtVhqxIqqQSZPU2")],
    completedBy: ["patricide-shadows-dominion"],
    onlyThroughOutcomes: true
  },
  {
    id: "trapped-beyond-time", number: 28, name: "Trapped Beyond Time", section: SECTIONS.act3Sanctum,
    locations: [at(JOURNALS.shatteredSanctum, "HtoUVqlaTwE0t3dS")],
    completedBy: ["material-possessions-destroy-darius", "patricide-destroy-darius", ...CONDUIT_ENDINGS],
    onlyThroughOutcomes: false
  },
  {
    id: "corvinarus-abomination", number: 29, name: "The Corvinarus Abomination", section: SECTIONS.act3Sanctum,
    locations: [at(JOURNALS.shatteredSanctum, "g52H8P0iv7YF19Nj")],
    completedBy: CONDUIT_ENDINGS,
    onlyThroughOutcomes: false
  },
  {
    id: "the-planar-conduit", number: 30, name: "The Planar Conduit", section: SECTIONS.act3Sanctum,
    locations: [at(JOURNALS.shatteredSanctum, "MdLIL1sn839wFuZJ")],
    completedBy: CONDUIT_ENDINGS,
    onlyThroughOutcomes: false
  }
]);

/**
 * @typedef {object} Milestone
 * @property {string} id
 * @property {number} number
 * @property {string} name
 * @property {string} section
 * @property {{journalId: string, pageId: string, index: number}[]} locations
 * @property {string[]} completedBy
 * @property {boolean} onlyThroughOutcomes
 * @property {string[]} [excludes]
 */
