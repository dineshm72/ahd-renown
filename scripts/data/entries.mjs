/** Reverie's End wakes Sylvaria; Material Possessions and My Brother's Killer cannot happen before it. */
const REVERIES_END_OUTCOMES = [
  "reveries-end-convince-saedia-to-release-sylvaria",
  "reveries-end-force-saedia-to-release-sylvaria",
  "reveries-end-defeat-saedia-to-force-the-release-of-sylvaria"
];

/**
 * Every approval outcome in the A House Divided journals: one per approval button (AHD's `%APPROVAL%npc,delta,...%`
 * markers), plus hand-added variants and placements. Entries on the same page are listed in the order their buttons
 * appear on it; faction descriptions and the Renown tab rely on that order.
 *
 * - `journalId` / `pageId`: the AHD journal page containing the marker. Adventure import preserves these IDs.
 * - `ordinal`: zero-based position of the marker among all approval markers on that page.
 * - `realm`: the manor whose journals contain the marker.
 * - `anchor`: the page's table-of-contents slug for the nearest heading above the marker (as Foundry computes it,
 *   including `$1`-style suffixes for repeated headings), or null if no heading precedes it.
 * - `approval`: the approval deltas keyed by AHD's NPC id; these double as the Renown modifiers.
 * - `repeatable`: the outcome may happen more than once, so it is counted instead of toggled.
 * - `exclusive`: groups of mutually exclusive outcomes. Hand-curated for outcomes where only one can happen.
 * - `excludes` (optional): ids of specific entries this one cannot coexist with, for exclusions that do not form a
 *   full exclusive group (e.g. A excludes B and C, but B and C are compatible). The relation is symmetric; list it on one side only.
 * - `implies` (optional): Applying this approval also applies another one
 * - `requires` (optional): this approval cannot complete until another one completes first
 * - `placements` (optional): where to show a manually inserted outcome that has no anchor AHD approval button 
 * - `variantOf` (optional): hand-added alternative outcome for the same approval button, used where AHD's single
 *   button lumps together changes that only sometimes apply. 
 *
 * Names are "<page title without Quest:/Event: prefix>: <outcome>", using the bold lead-in where AHD has one,
 * otherwise a short hand-written label; some are renamed from AHD's labels for clarity. Only names, IDs and numbers
 * are taken from AHD, no adventure prose; item descriptions link back to the source page via `@UUID`.
 * @type {ReadonlyArray<Readonly<RenownEntry>>}
 */
export const ENTRIES = deepFreeze([
  {
    id: "fey-usks-introduction-hear-usk-out",
    name: "Fey Usk's Introduction: Hear Usk Out",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "oXEijSlp4NluWWdT", ordinal: 0,
    realm: "feyward", anchor: "available-solutions",
    approval: { usk: 1 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "fowl-play-lure-the-flowering-shambler-out-of-the-manor",
    name: "Fowl Play: Lure the Flowering Shambler Out of the Manor",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "eTK5Btcz4zbUBooA", ordinal: 0,
    realm: "feyward", anchor: "available-solutions",
    approval: { saedia: 2, usk: 1 },
    exclusive: ["fowl-play"],
    repeatable: false
  },
  {
    id: "fowl-play-partially-lure-the-shambler-then-abandon-it",
    name: "Fowl Play: Partially Lure the Shambler, Then Abandon It",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "eTK5Btcz4zbUBooA", ordinal: 1,
    realm: "feyward", anchor: "available-solutions",
    approval: { saedia: -2 },
    exclusive: ["fowl-play"],
    repeatable: false
  },
  {
    id: "fowl-play-kill-the-shambler",
    name: "Fowl Play: Kill the Shambler",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "eTK5Btcz4zbUBooA", ordinal: 2,
    realm: "feyward", anchor: "available-solutions",
    approval: { saedia: -4, usk: -2 },
    exclusive: ["fowl-play"],
    repeatable: false
  },
  {
    id: "watery-impasse-convince-stucky-to-give-up-and-let-herniva-leave",
    name: "Watery Impasse: Convince Stucky to Give Up and Let Herniva Leave",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "3cQ2Q8C3DyucQmhb", ordinal: 0,
    realm: "feyward", anchor: "available-solutions",
    approval: { saedia: 2, usk: 1 },
    exclusive: ["watery-impasse"],
    repeatable: false
  },
  {
    id: "watery-impasse-reveal-stucky-gave-up-the-orb",
    name: "Watery Impasse: Reveal Stucky Gave Up the Orb",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "3cQ2Q8C3DyucQmhb", ordinal: 1,
    realm: "feyward", anchor: "available-solutions",
    approval: { saedia: -2 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "watery-impasse-convince-herniva-to-turn-over-the-orb",
    name: "Watery Impasse: Convince Herniva to Turn Over the Orb",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "3cQ2Q8C3DyucQmhb", ordinal: 2,
    realm: "feyward", anchor: "available-solutions",
    approval: { saedia: 3, usk: 1 },
    exclusive: ["watery-impasse"],
    repeatable: false
  },
  {
    id: "watery-impasse-convince-herniva-to-help-stucky",
    name: "Watery Impasse: Convince Herniva to Help Stucky",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "3cQ2Q8C3DyucQmhb", ordinal: 3,
    realm: "feyward", anchor: "available-solutions",
    approval: { saedia: 4, usk: 1 },
    exclusive: ["watery-impasse"],
    repeatable: false
  },
  {
    id: "watery-impasse-kill-one-or-both-of-the-sea-creatures",
    name: "Watery Impasse: Kill One, or Both of the Sea Creatures",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "3cQ2Q8C3DyucQmhb", ordinal: 4,
    realm: "feyward", anchor: "available-solutions",
    approval: { saedia: -8, usk: -2 },
    exclusive: ["watery-impasse"],
    repeatable: false
  },
  {
    id: "overstayed-welcome-persuade-their-leader",
    name: "Overstayed Welcome: Persuade Their Leader",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "cOhDmPNxfDcpKMmg", ordinal: 0,
    realm: "feyward", anchor: "available-solutions",
    approval: { saedia: 3, usk: 1 },
    exclusive: ["overstayed-welcome"],
    repeatable: false
  },
  {
    id: "overstayed-welcome-intimidate-them",
    name: "Overstayed Welcome: Intimidate Them",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "cOhDmPNxfDcpKMmg", ordinal: 1,
    realm: "feyward", anchor: "available-solutions",
    approval: { saedia: 2, usk: 1 },
    exclusive: ["overstayed-welcome"],
    repeatable: false
  },
  {
    id: "overstayed-welcome-poison-and-subdue-them",
    name: "Overstayed Welcome: Poison and Subdue Them",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "cOhDmPNxfDcpKMmg", ordinal: 2,
    realm: "feyward", anchor: "available-solutions",
    approval: { saedia: 2, usk: 1 },
    exclusive: ["overstayed-welcome"],
    repeatable: false
  },
  {
    id: "overstayed-welcome-beat-them-senseless",
    name: "Overstayed Welcome: Beat Them Senseless",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "cOhDmPNxfDcpKMmg", ordinal: 3,
    realm: "feyward", anchor: "available-solutions",
    approval: { saedia: 2, usk: 1 },
    exclusive: ["overstayed-welcome"],
    repeatable: false
  },
  {
    id: "overstayed-welcome-kill-them-all",
    name: "Overstayed Welcome: Kill Them All",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "cOhDmPNxfDcpKMmg", ordinal: 4,
    realm: "feyward", anchor: "available-solutions",
    approval: { saedia: -6, usk: -2 },
    exclusive: ["overstayed-welcome"],
    repeatable: false
  },
  {
    id: "a-spritely-stew-kill-the-sprites-and-collect-the-bodies",
    name: "A Spritely Stew: Kill the Sprites and Collect the Bodies",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "o3U63yPs3hTzTSux", ordinal: 0,
    realm: "feyward", anchor: "available-solutions",
    approval: { sprites: -10, chirneros: -6, saedia: -6 },
    exclusive: ["spritely-stew"],
    repeatable: false
  },
  {
    id: "a-spritely-stew-warn-the-sprites",
    name: "A Spritely Stew: Warn the Sprites",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "o3U63yPs3hTzTSux", ordinal: 1,
    realm: "feyward", anchor: "available-solutions",
    approval: { sprites: 2 },
    exclusive: ["spritely-stew"],
    repeatable: false
  },
  {
    id: "a-meal-to-die-for-poison-the-food-without-the-scullion-knowing",
    name: "A Meal To Die For: Poison the Food, Without the Scullion Knowing",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "06korcrbV4pOyn4g", ordinal: 0,
    realm: "feyward", anchor: "available-solutions",
    approval: { sprites: 4 },
    exclusive: ["meal-to-die-for"],
    repeatable: false
  },
  {
    id: "a-meal-to-die-for-poison-the-food-but-the-scullion-finds-out",
    name: "A Meal To Die For: Poison the Food, but the Scullion Finds Out",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "06korcrbV4pOyn4g", ordinal: 1,
    realm: "feyward", anchor: "available-solutions",
    approval: { sprites: 3 },
    exclusive: ["meal-to-die-for"],
    repeatable: false
  },
  {
    id: "a-meal-to-die-for-the-red-scullion-is-removed",
    name: "A Meal To Die For: The Red Scullion Is Removed",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "06korcrbV4pOyn4g", ordinal: 2,
    realm: "feyward", anchor: "available-solutions",
    approval: { saedia: 1, usk: 1, chirneros: 1, elscieth: 1 },
    exclusive: ["red-scullion-fate"],
    repeatable: false
  },
  {
    id: "a-meal-to-die-for-warn-the-red-scullion",
    name: "A Meal To Die For: Warn the Red Scullion",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "06korcrbV4pOyn4g", ordinal: 3,
    realm: "feyward", anchor: "available-solutions",
    approval: { sprites: -2 },
    exclusive: ["meal-to-die-for", "red-scullion-fate"],
    repeatable: false
  },
  {
    id: "material-possessions-repair-and-power-the-portal-to-the-planar-sanctum",
    name: "Material Possessions: Repair and Power the Portal to the Planar Sanctum",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "HK5dhhPNIaF96Lta", ordinal: 0,
    realm: "feyward", anchor: "approval-changes",
    approval: { elscieth: 2 },
    exclusive: [],
    repeatable: false,
    requires: REVERIES_END_OUTCOMES
  },
  {
    id: "material-possessions-destroy-darius",
    name: "Material Possessions: Destroy Darius",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "HK5dhhPNIaF96Lta", ordinal: 1,
    realm: "feyward", anchor: "approval-changes",
    approval: { elscieth: 5 },
    exclusive: [],
    repeatable: false,
    requires: REVERIES_END_OUTCOMES
  },
  {
    id: "material-possessions-plant-the-acorn",
    name: "Material Possessions: Plant the Acorn",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "HK5dhhPNIaF96Lta", ordinal: 2,
    realm: "feyward", anchor: "approval-changes",
    approval: { elscieth: 5, saedia: 2 },
    exclusive: ["material-possessions-ending"],
    repeatable: false,
    requires: REVERIES_END_OUTCOMES
  },
  {
    id: "material-possessions-fey-trickster",
    name: "Material Possessions: Fey Trickster",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "HK5dhhPNIaF96Lta", ordinal: 3,
    realm: "feyward", anchor: "approval-changes",
    approval: { elscieth: -10, saedia: -6 },
    exclusive: ["material-possessions-ending"],
    repeatable: false,
    requires: REVERIES_END_OUTCOMES
  },
  {
    id: "my-brothers-killer-kill-kryn",
    name: "My Brother's Killer: Kill Kryn",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "yEahhspi0pne1ZGS", ordinal: 0,
    realm: "feyward", anchor: "available-solutions",
    approval: { elscieth: 5, kryn: -10, vivesna: -10, vaxillus: -10 },
    exclusive: ["my-brothers-killer"],
    repeatable: false,
    requires: REVERIES_END_OUTCOMES
  },
  {
    id: "my-brothers-killer-warn-kryn",
    name: "My Brother's Killer: Warn Kryn",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "yEahhspi0pne1ZGS", ordinal: 1,
    realm: "feyward", anchor: "available-solutions",
    approval: { kryn: 3, elscieth: -10 },
    exclusive: ["my-brothers-killer"],
    repeatable: false,
    requires: REVERIES_END_OUTCOMES
  },
  {
    id: "chirneros-love-restore-elscieths-humanity",
    name: "Chirneros' Love: Restore Elscieth's Humanity",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "RDt48DcdLD9cqDOo", ordinal: 0,
    realm: "feyward", anchor: "remembrance-item-locations",
    approval: { chirneros: 5, saedia: 5, elscieth: 5, usk: 2, sprites: 2 },
    exclusive: ["chirneros-love"],
    repeatable: false,
    excludes: REVERIES_END_OUTCOMES
  },
  {
    id: "chirneros-love-chirneros-restores-elscieth-alone",
    name: "Chirneros' Love: Chirneros Restores Elscieth Alone",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "RDt48DcdLD9cqDOo", ordinal: 1,
    realm: "feyward", anchor: "remembrance-item-locations",
    approval: { chirneros: 2, elscieth: 2, saedia: 1, usk: 1, sprites: 1 },
    exclusive: ["chirneros-love"],
    repeatable: false,
    excludes: REVERIES_END_OUTCOMES
  },
  {
    id: "chirneros-love-abandon-redemption",
    name: "Chirneros' Love: Abandon Redemption",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "RDt48DcdLD9cqDOo", ordinal: 2,
    realm: "feyward", anchor: "remembrance-item-locations",
    approval: { chirneros: -4 },
    exclusive: ["chirneros-love"],
    repeatable: false,
    excludes: REVERIES_END_OUTCOMES
  },
  {
    id: "meeting-chirneros-eavesdrop",
    name: "Meeting Chirneros: Eavesdrop",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "DCZ7EE1qpVaweoPW", ordinal: 0,
    realm: "feyward", anchor: "if-they-choose-to-eavesdrop",
    approval: { saedia: -2 },
    exclusive: ["meeting-chirneros"],
    repeatable: false
  },
  {
    id: "meeting-chirneros-announce-themselves",
    name: "Meeting Chirneros: Announce Themselves",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "DCZ7EE1qpVaweoPW", ordinal: 1,
    realm: "feyward", anchor: "if-they-choose-to-announce-themselves",
    approval: { saedia: 1, chirneros: 1 },
    exclusive: ["meeting-chirneros"],
    repeatable: false
  },
  {
    id: "reveries-end-convince-saedia-to-release-sylvaria",
    name: "Reverie's End: Convince Saedia to Release Sylvaria",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "96c5HpUZiBTOatFO", ordinal: 0,
    realm: "feyward", anchor: "available-solutions",
    approval: { elscieth: 5, chirneros: -8, saedia: -2, sprites: -2 },
    exclusive: ["reveries-end"],
    repeatable: false
  },
  {
    id: "reveries-end-force-saedia-to-release-sylvaria",
    name: "Reverie's End: Force Saedia to Release Sylvaria",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "96c5HpUZiBTOatFO", ordinal: 1,
    realm: "feyward", anchor: "available-solutions",
    approval: { elscieth: 5, chirneros: -8, saedia: -8, sprites: -2 },
    exclusive: ["reveries-end"],
    repeatable: false
  },
  {
    id: "reveries-end-defeat-saedia-to-force-the-release-of-sylvaria",
    name: "Reverie's End: Defeat Saedia to Force the Release of Sylvaria",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "96c5HpUZiBTOatFO", ordinal: 2,
    realm: "feyward", anchor: "available-solutions",
    approval: { elscieth: 3, chirneros: -10, saedia: -10, sprites: -4 },
    exclusive: ["reveries-end"],
    repeatable: false
  },
  {
    id: "our-revel-now-is-ended-banish-the-revel",
    name: "Our Revel Now Is Ended: Banish the Revel",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "90H60cSix9ma9Sgk", ordinal: 0,
    realm: "feyward", anchor: "siding-with-elscieth",
    approval: { elscieth: 4, saedia: 2, chirneros: 2, usk: 2 },
    exclusive: ["revel-outcome"],
    repeatable: false
  },
  {
    id: "our-revel-now-is-ended-defeat-the-revel-before-sylvaria-can-consume-it",
    name: "Our Revel Now Is Ended: Defeat the Revel Before Sylvaria Can Consume It",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "90H60cSix9ma9Sgk", ordinal: 1,
    realm: "feyward", anchor: "siding-with-sylvaria",
    approval: { elscieth: -4, saedia: 2, chirneros: 2, usk: 2 },
    exclusive: ["revel-outcome"],
    repeatable: false
  },
  {
    id: "our-revel-now-is-ended-sylvaria-destroys-the-revel",
    name: "Our Revel Now Is Ended: Sylvaria Destroys the Revel",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "90H60cSix9ma9Sgk", ordinal: 2,
    realm: "feyward", anchor: "siding-with-sylvaria",
    approval: { elscieth: 4, saedia: -4, chirneros: -4 },
    exclusive: ["revel-outcome"],
    repeatable: false
  },
  {
    id: "our-revel-now-is-ended-mercy-on-the-enslaved",
    name: "Our Revel Now Is Ended: Mercy on the Enslaved",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "90H60cSix9ma9Sgk", ordinal: 3,
    realm: "feyward", anchor: "siding-with-sylvaria",
    approval: { saedia: 3, usk: 2 },
    exclusive: ["revel-host"],
    repeatable: false
  },
  {
    id: "our-revel-now-is-ended-by-any-means-necessary",
    name: "Our Revel Now Is Ended: By Any Means Necessary",
    journalId: "Kr7jDRSSoh9h54FH", pageId: "90H60cSix9ma9Sgk", ordinal: 4,
    realm: "feyward", anchor: "siding-with-sylvaria",
    approval: { chirneros: 3, saedia: -6, usk: -4 },
    exclusive: ["revel-host"],
    repeatable: false
  },
  {
    id: "r35-rusting-greenhouse-clearing-the-ruined-manor",
    name: "R35. Rusting Greenhouse: Clearing the Ruined Manor",
    journalId: "7dfwxAL8ID3a4OoY", pageId: "7sc6B9vQ2ClXjgnS", ordinal: 0,
    realm: "ruined", anchor: "clearing-the-ruined-manor",
    approval: { byscilla: 1 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "r38-the-great-tree-clearing-the-ruined-manor",
    name: "R38. The Great Tree: Clearing the Ruined Manor",
    journalId: "fnNToxGl9e4bBlrv", pageId: "JezR262gGav5xh6t", ordinal: 0,
    realm: "ruined", anchor: "clearing-the-ruined-manor",
    approval: { byscilla: 2 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "desperate-escape-returning-for-vengeance",
    name: "Desperate Escape: Returning for Vengeance",
    journalId: "x9xlmkKYSp1PEYAf", pageId: "tfp0I9VUbtICy5xY", ordinal: 0,
    realm: "ruined", anchor: "returning-for-vengeance",
    approval: { byscilla: 2 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "wight-patrol-destroying-their-haven",
    name: "Wight Patrol: Destroying Their Haven",
    journalId: "x9xlmkKYSp1PEYAf", pageId: "UABNLlUeQ63FhlnD", ordinal: 0,
    realm: "ruined", anchor: "destroying-their-haven",
    approval: { byscilla: 2 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "occupied-clearing-the-ruined-manor",
    name: "OCCUPIED!: Clearing the Ruined Manor",
    journalId: "x9xlmkKYSp1PEYAf", pageId: "8UNfZQarhJg9llja", ordinal: 0,
    realm: "ruined", anchor: "clearing-the-ruined-manor",
    approval: { byscilla: 1 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "in-a-mirror-darkly-clearing-the-ruined-manor",
    name: "In a Mirror, Darkly: Clearing the Ruined Manor",
    journalId: "x9xlmkKYSp1PEYAf", pageId: "gZcmW4fALCF3iwkH", ordinal: 0,
    realm: "ruined", anchor: "clearing-the-ruined-manor",
    approval: { byscilla: 2 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "the-descendant-see-it-through",
    name: "The Descendant: See It Through",
    journalId: "x9xlmkKYSp1PEYAf", pageId: "OGC18Svpu60HT8zQ", ordinal: 0,
    realm: "ruined", anchor: "available-solutions$1",
    approval: { byscilla: 5 },
    exclusive: ["the-descendant"],
    repeatable: false
  },
  {
    id: "the-descendant-bite-the-hand",
    name: "The Descendant: Bite the Hand",
    journalId: "x9xlmkKYSp1PEYAf", pageId: "OGC18Svpu60HT8zQ", ordinal: 1,
    realm: "ruined", anchor: "available-solutions$1",
    approval: { byscilla: -10 },
    exclusive: ["the-descendant"],
    repeatable: false
  },
  {
    id: "meeting-vivesna-introduced-by-usk",
    name: "Meeting Vivesna: Introduced by Usk",
    journalId: "K9oTVoVEUPWHM45k", pageId: "QSQbwrl9AiI8CmcB", ordinal: null,
    realm: "shadeward", anchor: "if-introduced-by-usk",
    approval: { vivesna: 0 },
    exclusive: ["meeting-vivesna"],
    repeatable: false,
    placements: [
      { pageId: "QSQbwrl9AiI8CmcB", heading: "If Introduced by Usk", after: 1 },
      { pageId: "PnXGo8eckretn1vE", heading: "Running the quest", after: 3 }
    ]
  },
  {
    id: "meeting-vivesna-encountered-while-exploring-polite",
    name: "Meeting Vivesna: Encountered While Exploring (Polite)",
    journalId: "K9oTVoVEUPWHM45k", pageId: "QSQbwrl9AiI8CmcB", ordinal: 0,
    realm: "shadeward", anchor: "if-encountering-vivesna-while-exploring",
    approval: { vivesna: 1 },
    exclusive: ["meeting-vivesna"],
    repeatable: false
  },
  {
    id: "meeting-vivesna-encountered-while-exploring-rude",
    name: "Meeting Vivesna: Encountered While Exploring (Rude)",
    journalId: "K9oTVoVEUPWHM45k", pageId: "QSQbwrl9AiI8CmcB", ordinal: 1,
    realm: "shadeward", anchor: "if-encountering-vivesna-while-exploring",
    approval: { vivesna: -2 },
    exclusive: ["meeting-vivesna"],
    repeatable: false
  },
  {
    id: "meeting-vivesna-introduced-by-vaxillus-approval-5",
    name: "Meeting Vivesna: Introduced by Vaxillus (Approval 5+)",
    journalId: "K9oTVoVEUPWHM45k", pageId: "QSQbwrl9AiI8CmcB", ordinal: 2,
    realm: "shadeward", anchor: "if-introduced-by-vaxillus",
    approval: { vivesna: 2 },
    exclusive: ["meeting-vivesna"],
    repeatable: false
  },
  {
    id: "meeting-vivesna-introduced-by-vaxillus-approval-8",
    name: "Meeting Vivesna: Introduced by Vaxillus (Approval 8+)",
    journalId: "K9oTVoVEUPWHM45k", pageId: "QSQbwrl9AiI8CmcB", ordinal: 3,
    realm: "shadeward", anchor: "if-introduced-by-vaxillus",
    approval: { vivesna: 4 },
    exclusive: ["meeting-vivesna"],
    repeatable: false
  },
  {
    id: "meeting-vivesna-introduced-by-vostolas",
    name: "Meeting Vivesna: Introduced by Vostolas",
    journalId: "K9oTVoVEUPWHM45k", pageId: "QSQbwrl9AiI8CmcB", ordinal: 4,
    realm: "shadeward", anchor: "if-introduced-by-vostolas",
    approval: { vivesna: -2 },
    exclusive: ["meeting-vivesna"],
    repeatable: false
  },
  {
    id: "meeting-vivesna-introduced-by-lyranth",
    name: "Meeting Vivesna: Introduced by Lyranth",
    journalId: "K9oTVoVEUPWHM45k", pageId: "QSQbwrl9AiI8CmcB", ordinal: 5,
    realm: "shadeward", anchor: "if-introduced-by-lyranth",
    approval: { vivesna: 2 },
    exclusive: ["meeting-vivesna"],
    repeatable: false
  },
  {
    id: "meeting-tymnas-everyone-accepts-hospitality",
    name: "Meeting Tymnas: Everyone Accepts Hospitality",
    journalId: "K9oTVoVEUPWHM45k", pageId: "2lPKQjSYa6V7sWwO", ordinal: 0,
    realm: "shadeward", anchor: "if-escorted-by-usk",
    approval: { tymnas: 1 },
    exclusive: ["meeting-tymnas"],
    repeatable: false
  },
  {
    id: "meeting-tymnas-someone-refuses-hospitality",
    name: "Meeting Tymnas: Someone Refuses Hospitality",
    journalId: "K9oTVoVEUPWHM45k", pageId: "2lPKQjSYa6V7sWwO", ordinal: 1,
    realm: "shadeward", anchor: "if-escorted-by-usk",
    approval: { tymnas: -2 },
    exclusive: ["meeting-tymnas"],
    repeatable: false
  },
  {
    id: "meeting-vaxillus-fighting-vaxillus",
    name: "Meeting Vaxillus: Fighting Vaxillus",
    journalId: "K9oTVoVEUPWHM45k", pageId: "6nhldnQufRZFO6R8", ordinal: 0,
    realm: "shadeward", anchor: "if-a-feminine-party-member-expresses-they-want-to-work-for-vaxil",
    approval: { vivesna: -4 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "meeting-vaxillus-introduced-by-vivesna",
    name: "Meeting Vaxillus: Introduced by Vivesna",
    journalId: "K9oTVoVEUPWHM45k", pageId: "6nhldnQufRZFO6R8", ordinal: 1,
    realm: "shadeward", anchor: "if-introduced-by-vivesna",
    approval: { vaxillus: 1 },
    exclusive: ["meeting-vaxillus"],
    repeatable: false
  },
  {
    id: "meeting-vaxillus-introduced-by-vostolas",
    name: "Meeting Vaxillus: Introduced by Vostolas",
    journalId: "K9oTVoVEUPWHM45k", pageId: "6nhldnQufRZFO6R8", ordinal: 2,
    realm: "shadeward", anchor: "if-introduced-by-vostolas",
    approval: { vaxillus: 2 },
    exclusive: ["meeting-vaxillus"],
    repeatable: false
  },
  {
    id: "shade-usks-introduction-hear-usk-out",
    name: "Shade Usk's Introduction: Hear Usk Out",
    journalId: "K9oTVoVEUPWHM45k", pageId: "zdq5Q3JuOatSJcWq", ordinal: 0,
    realm: "shadeward", anchor: "available-solutions",
    approval: { usk: 1 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "the-shiftless-dead-destroy-the-wraiths-specters-and-shadows-but-spare-the-shadow-servants",
    name: "The Shiftless Dead: Destroy the Wraiths, Specters and Shadows, but Spare the Shadow Servants",
    journalId: "K9oTVoVEUPWHM45k", pageId: "3KyagCw1Wuw83itW", ordinal: 0,
    realm: "shadeward", anchor: "available-solutions",
    approval: { vivesna: 2, usk: 1, kryn: 1 },
    exclusive: ["shiftless-dead"],
    repeatable: false
  },
  {
    id: "the-shiftless-dead-destroy-the-wraiths-specters-shadows-and-shadow-servants",
    name: "The Shiftless Dead: Destroy the Wraiths, Specters, Shadows and Shadow Servants",
    journalId: "K9oTVoVEUPWHM45k", pageId: "3KyagCw1Wuw83itW", ordinal: 1,
    realm: "shadeward", anchor: "available-solutions",
    approval: { vivesna: 1, usk: 1 },
    exclusive: ["shiftless-dead"],
    repeatable: false
  },
  {
    id: "the-shiftless-dead-no-collateral-damage",
    name: "The Shiftless Dead: No Collateral Damage",
    journalId: "K9oTVoVEUPWHM45k", pageId: "3KyagCw1Wuw83itW", ordinal: 2,
    realm: "shadeward", anchor: "available-solutions",
    approval: { usk: 1, tymnas: 1 },
    exclusive: ["shiftless-dead-damage"],
    repeatable: false
  },
  {
    id: "the-shiftless-dead-collateral-damage",
    name: "The Shiftless Dead: Collateral Damage",
    journalId: "K9oTVoVEUPWHM45k", pageId: "3KyagCw1Wuw83itW", ordinal: 3,
    realm: "shadeward", anchor: "available-solutions",
    approval: { usk: -2, tymnas: -2 },
    exclusive: ["shiftless-dead-damage"],
    repeatable: false
  },
  {
    id: "a-macabre-soiree-deal-with-the-boneless-dancers-once-and-for-all",
    name: "A Macabre Soiree: Deal with the Boneless Dancers Once and for All",
    journalId: "K9oTVoVEUPWHM45k", pageId: "Q5ML0pgGYPyQa3zg", ordinal: 0,
    realm: "shadeward", anchor: "available-solutions",
    approval: { vivesna: 2, usk: 1 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "a-macabre-soiree-vaxillus-learns-who-cleared-the-dance-hall",
    name: "A Macabre Soiree: Vaxillus Learns Who Cleared the Dance Hall",
    journalId: "K9oTVoVEUPWHM45k", pageId: "Q5ML0pgGYPyQa3zg", ordinal: 1,
    realm: "shadeward", anchor: "available-solutions",
    approval: { vaxillus: -2 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "lyranths-masterpiece-dangerously-unwise",
    name: "Lyranth's Masterpiece: Intimidate Her into a Change of Plans",
    journalId: "K9oTVoVEUPWHM45k", pageId: "g5v5OSDpCfd3I1Ku", ordinal: 0,
    realm: "shadeward", anchor: "this-is-dangerously-unwise",
    approval: { lyranth: -6 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "lyranths-masterpiece-reporting-lyranth",
    name: "Lyranth's Masterpiece: Reporting Lyranth",
    journalId: "K9oTVoVEUPWHM45k", pageId: "g5v5OSDpCfd3I1Ku", ordinal: 1,
    realm: "shadeward", anchor: "reporting-lyranth",
    approval: { vaxillus: 1 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "lyranths-masterpiece-masterwork-statue-alternate-ending",
    name: "Lyranth's Masterpiece: Masterwork Statue (Alternate Ending)",
    journalId: "K9oTVoVEUPWHM45k", pageId: "g5v5OSDpCfd3I1Ku", ordinal: 2,
    realm: "shadeward", anchor: "(alternate-ending)-masterwork-statue",
    approval: { lyranth: 5, vivesna: 2, vaxillus: 2 },
    exclusive: ["lyranth-route"],
    excludes: [
      "lyranths-masterpiece-a-fatal-revelation-blamed",
      "lyranths-masterpiece-a-fatal-revelation-talked-their-way-out",
      "lyranths-masterpiece-a-fatal-revelation-kryns-approval",
      "lyranths-masterpiece-curing-petrification"
    ],
    repeatable: false
  },
  {
    id: "lyranths-masterpiece-poison-from-tymnas",
    name: "Lyranth's Masterpiece: Intimidate Tymnas to Make the Poison",
    journalId: "K9oTVoVEUPWHM45k", pageId: "g5v5OSDpCfd3I1Ku", ordinal: 3,
    realm: "shadeward", anchor: "poison-from-tymnas",
    approval: { tymnas: -4 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "lyranths-masterpiece-carrying-out-the-poisoning",
    name: "Lyranth's Masterpiece: Carrying Out The Poisoning",
    journalId: "K9oTVoVEUPWHM45k", pageId: "g5v5OSDpCfd3I1Ku", ordinal: 4,
    realm: "shadeward", anchor: "carrying-out-the-poisoning",
    approval: { vaxillus: -8 },
    exclusive: ["lyranth-route"],
    repeatable: false
  },
  {
    id: "lyranths-masterpiece-a-fatal-revelation-blamed",
    name: "Lyranth's Masterpiece: A Fatal Revelation (Blamed)",
    journalId: "K9oTVoVEUPWHM45k", pageId: "g5v5OSDpCfd3I1Ku", ordinal: 5,
    realm: "shadeward", anchor: "a-fatal-revelation",
    approval: { vivesna: -10 },
    exclusive: ["lyranth-revelation"],
    implies: ["lyranths-masterpiece-a-fatal-revelation-kryns-approval"],
    repeatable: false
  },
  {
    id: "lyranths-masterpiece-a-fatal-revelation-talked-their-way-out",
    name: "Lyranth's Masterpiece: A Fatal Revelation (Talked Their Way Out)",
    journalId: "K9oTVoVEUPWHM45k", pageId: "g5v5OSDpCfd3I1Ku", ordinal: 6,
    realm: "shadeward", anchor: "a-fatal-revelation",
    approval: { vivesna: -6 },
    exclusive: ["lyranth-revelation"],
    implies: ["lyranths-masterpiece-a-fatal-revelation-kryns-approval"],
    repeatable: false
  },
  {
    id: "lyranths-masterpiece-a-fatal-revelation-kryns-approval",
    name: "Lyranth's Masterpiece: A Fatal Revelation (Kryn's Approval)",
    journalId: "K9oTVoVEUPWHM45k", pageId: "g5v5OSDpCfd3I1Ku", ordinal: 7,
    realm: "shadeward", anchor: "a-fatal-revelation",
    approval: { kryn: 4 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "lyranths-masterpiece-curing-petrification",
    name: "Lyranth's Masterpiece: Curing Petrification",
    journalId: "K9oTVoVEUPWHM45k", pageId: "g5v5OSDpCfd3I1Ku", ordinal: 8,
    realm: "shadeward", anchor: "curing-petrification",
    approval: { vivesna: 3 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "severance-implicate-tymnas",
    name: "Severance: Implicate Tymnas",
    journalId: "K9oTVoVEUPWHM45k", pageId: "zQxjtTe64pDvdGrI", ordinal: 0,
    realm: "shadeward", anchor: "reasonable-doubt",
    approval: { tymnas: -2 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "severance-let-vivesna-execute-lyranth",
    name: "Severance: Let Vivesna Execute Lyranth",
    journalId: "K9oTVoVEUPWHM45k", pageId: "zQxjtTe64pDvdGrI", ordinal: 1,
    realm: "shadeward", anchor: "available-solutions",
    approval: { lyranth: -10 },
    exclusive: ["severance"],
    repeatable: false
  },
  {
    id: "severance-convince-vivesna-to-spare-lyranth",
    name: "Severance: Convince Vivesna to Spare Lyranth",
    journalId: "K9oTVoVEUPWHM45k", pageId: "zQxjtTe64pDvdGrI", ordinal: 2,
    realm: "shadeward", anchor: "available-solutions",
    approval: { lyranth: 3 },
    exclusive: ["severance"],
    repeatable: false
  },
  {
    id: "severance-assist-and-defend-lyranth-in-battle",
    name: "Severance: Assist and Defend Lyranth in Battle",
    journalId: "K9oTVoVEUPWHM45k", pageId: "zQxjtTe64pDvdGrI", ordinal: 3,
    realm: "shadeward", anchor: "available-solutions",
    approval: { lyranth: 3, vivesna: -10, vaxillus: -10, kryn: -10 },
    exclusive: ["severance"],
    repeatable: false
  },
  {
    id: "keepers-crescent-defeat-the-scorncrow",
    name: "Keeper's Crescent: Defeat the Scorncrow",
    journalId: "K9oTVoVEUPWHM45k", pageId: "eOsuAgxEzsRVmyAg", ordinal: 0,
    realm: "shadeward", anchor: "available-solutions",
    approval: { tymnas: 3 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "that-bastard-son-telling-mom-approval-5-or-less",
    name: "That Bastard Son: Telling Mom (Approval 5 or Less)",
    journalId: "K9oTVoVEUPWHM45k", pageId: "lRG0gOguAZCbKZzZ", ordinal: 0,
    realm: "shadeward", anchor: "telling-mom",
    approval: { vivesna: -8 },
    exclusive: ["telling-mom"],
    repeatable: false
  },
  {
    id: "that-bastard-son-telling-mom-approval-6-or-higher",
    name: "That Bastard Son: Telling Mom (Approval 6 or Higher)",
    journalId: "K9oTVoVEUPWHM45k", pageId: "lRG0gOguAZCbKZzZ", ordinal: 1,
    realm: "shadeward", anchor: "telling-mom",
    approval: { vaxillus: -8 },
    exclusive: ["telling-mom"],
    repeatable: false
  },
  {
    id: "that-bastard-son-telling-dad",
    name: "That Bastard Son: Telling Dad",
    journalId: "K9oTVoVEUPWHM45k", pageId: "lRG0gOguAZCbKZzZ", ordinal: 2,
    realm: "shadeward", anchor: "telling-dad",
    approval: { kryn: 3 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "destroy-something-beautiful-kill-the-bramblefly-undiscovered",
    name: "Destroy Something Beautiful: Kill the Bramblefly (Undiscovered)",
    journalId: "K9oTVoVEUPWHM45k", pageId: "gk0LADbuSUquBhKl", ordinal: 0,
    realm: "shadeward", anchor: "available-solutions",
    approval: { vaxillus: 4 },
    exclusive: ["destroy-something-beautiful"],
    repeatable: false,
    variantOf: "destroy-something-beautiful-kill-the-bramblefly-and-bring-its-carcass-or-bits-to-vaxillus"
  },
  {
    id: "destroy-something-beautiful-kill-the-bramblefly-and-bring-its-carcass-or-bits-to-vaxillus",
    name: "Destroy Something Beautiful: Kill the Bramblefly (Discovered by the Fey)",
    journalId: "K9oTVoVEUPWHM45k", pageId: "gk0LADbuSUquBhKl", ordinal: 0,
    realm: "shadeward", anchor: "available-solutions",
    approval: { vaxillus: 4, chirneros: -4, saedia: -4, sprites: -4 },
    exclusive: ["destroy-something-beautiful"],
    repeatable: false
  },
  {
    id: "destroy-something-beautiful-hell-never-know-the-difference",
    name: "Destroy Something Beautiful: He'll Never Know the Difference",
    journalId: "K9oTVoVEUPWHM45k", pageId: "gk0LADbuSUquBhKl", ordinal: 1,
    realm: "shadeward", anchor: "available-solutions",
    approval: { vaxillus: 4 },
    exclusive: ["destroy-something-beautiful"],
    repeatable: false
  },
  {
    id: "destroy-something-beautiful-vaxillus-discovers-the-duplicity",
    name: "Destroy Something Beautiful: Vaxillus Discovers the Duplicity",
    journalId: "K9oTVoVEUPWHM45k", pageId: "gk0LADbuSUquBhKl", ordinal: 2,
    realm: "shadeward", anchor: "available-solutions",
    approval: { vaxillus: -2 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "widowmaker-vivesna-present-when-kryn-is-killed",
    name: "Widowmaker: Vivesna Present When Kryn Is Killed",
    journalId: "K9oTVoVEUPWHM45k", pageId: "UPEYpvmHfXqfOJEX", ordinal: 0,
    realm: "shadeward", anchor: "if-vivesna-is-present-when-kryn-is-killed",
    approval: { vaxillus: 2, vivesna: -10, kryn: -10 },
    exclusive: ["widowmaker-witness", "widowmaker-killed"],
    excludes: ["widowmaker-kill-kryn-but-frame-vaxillus"],
    repeatable: false
  },
  {
    id: "widowmaker-no-one-else-present-when-kryn-is-killed",
    name: "Widowmaker: No One Else Present When Kryn Is Killed",
    journalId: "K9oTVoVEUPWHM45k", pageId: "UPEYpvmHfXqfOJEX", ordinal: 1,
    realm: "shadeward", anchor: "if-no-one-else-is-present",
    approval: { vaxillus: 5, kryn: -10 },
    exclusive: ["widowmaker-witness", "widowmaker-killed"],
    repeatable: false
  },
  {
    id: "widowmaker-kill-kryn-but-frame-vaxillus",
    name: "Widowmaker: Kill Kryn but Frame Vaxillus",
    journalId: "K9oTVoVEUPWHM45k", pageId: "UPEYpvmHfXqfOJEX", ordinal: 2,
    realm: "shadeward", anchor: "implicating-vaxillus",
    approval: { vaxillus: -10, vivesna: -10 },
    exclusive: ["widowmaker-response"],
    repeatable: false
  },
  {
    id: "widowmaker-refuse-to-take-the-offer",
    name: "Widowmaker: Refuse the Offer, but Word Gets Out",
    journalId: "K9oTVoVEUPWHM45k", pageId: "UPEYpvmHfXqfOJEX", ordinal: 3,
    realm: "shadeward", anchor: "implicating-vaxillus",
    approval: { vaxillus: -10, vivesna: -10 },
    exclusive: ["widowmaker-response", "widowmaker-killed"],
    repeatable: false
  },
  {
    id: "widowmaker-tell-vivesna",
    name: "Widowmaker: Tell Vivesna",
    journalId: "K9oTVoVEUPWHM45k", pageId: "UPEYpvmHfXqfOJEX", ordinal: 4,
    realm: "shadeward", anchor: "implicating-vaxillus",
    approval: { vaxillus: -6, vivesna: 2 },
    exclusive: ["widowmaker-response", "widowmaker-killed"],
    repeatable: false
  },
  {
    id: "widowmaker-warn-kryn",
    name: "Widowmaker: Warn Kryn",
    journalId: "K9oTVoVEUPWHM45k", pageId: "UPEYpvmHfXqfOJEX", ordinal: 5,
    realm: "shadeward", anchor: "implicating-vaxillus",
    approval: { vaxillus: -10, kryn: 3 },
    exclusive: ["widowmaker-response", "widowmaker-killed"],
    repeatable: false
  },
  {
    id: "home-sweet-home-find-and-disable-the-seals",
    name: "Home Sweet Home: Find and Disable the Seals",
    journalId: "K9oTVoVEUPWHM45k", pageId: "NtaWniCfrRJ2806l", ordinal: 0,
    realm: "shadeward", anchor: "available-solutions",
    approval: { tymnas: 5 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "home-sweet-home-kryn-learns-of-the-partys-involvement",
    name: "Home Sweet Home: Kryn Learns of the Party's Involvement",
    journalId: "K9oTVoVEUPWHM45k", pageId: "NtaWniCfrRJ2806l", ordinal: 1,
    realm: "shadeward", anchor: "available-solutions",
    approval: { kryn: -4 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "erudite-passage-fix-the-portal-for-vostolas",
    name: "Erudite Passage: Fix the Portal for Vostolas",
    journalId: "K9oTVoVEUPWHM45k", pageId: "NxPNP0H1U6M0yRqp", ordinal: 0,
    realm: "shadeward", anchor: "approval-changes",
    approval: { vostolas: 3 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "erudite-passage-crystals-stolen-from-kryn",
    name: "Erudite Passage: Crystals Stolen from Kryn",
    journalId: "K9oTVoVEUPWHM45k", pageId: "NxPNP0H1U6M0yRqp", ordinal: 1,
    realm: "shadeward", anchor: "approval-changes",
    approval: { kryn: -8 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "sororicide-kill-elscieth",
    name: "Sororicide: Kill Elscieth",
    journalId: "K9oTVoVEUPWHM45k", pageId: "L1YXWE3eswx8YDDp", ordinal: 0,
    realm: "shadeward", anchor: "available-solutions",
    approval: { elscieth: -10, chirneros: -10, saedia: -10, kryn: 5 },
    exclusive: ["sororicide-elscieth"],
    repeatable: false
  },
  {
    id: "sororicide-convince-elscieth-to-forfeit-her-inheritance",
    name: "Sororicide: Convince Elscieth to Forfeit Her Inheritance",
    journalId: "K9oTVoVEUPWHM45k", pageId: "L1YXWE3eswx8YDDp", ordinal: 1,
    realm: "shadeward", anchor: "available-solutions",
    approval: { kryn: 4 },
    exclusive: ["sororicide-elscieth"],
    repeatable: false
  },
  {
    id: "sororicide-kill-byscilla",
    name: "Sororicide: Kill Byscilla",
    journalId: "K9oTVoVEUPWHM45k", pageId: "L1YXWE3eswx8YDDp", ordinal: 2,
    realm: "shadeward", anchor: "available-solutions",
    approval: { byscilla: -10, elscieth: -10, kryn: 3 },
    exclusive: ["sororicide-byscilla"],
    repeatable: false
  },
  {
    id: "sororicide-convince-byscilla-to-forfeit-her-inheritance",
    name: "Sororicide: Convince Byscilla to Forfeit Her Inheritance",
    journalId: "K9oTVoVEUPWHM45k", pageId: "L1YXWE3eswx8YDDp", ordinal: 3,
    realm: "shadeward", anchor: "available-solutions",
    approval: { kryn: 2 },
    exclusive: ["sororicide-byscilla"],
    repeatable: false
  },
  {
    id: "sororicide-convince-corvinarus-descendent-s-to-forfeit-their-inheritance",
    name: "Sororicide: Convince Corvinarus Descendent(s) to Forfeit Their Inheritance",
    journalId: "K9oTVoVEUPWHM45k", pageId: "L1YXWE3eswx8YDDp", ordinal: 4,
    realm: "shadeward", anchor: "available-solutions",
    approval: { kryn: 2 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "patricide-repair-and-power-the-portal-to-the-planar-sanctum",
    name: "Patricide: Repair and Power the Portal to the Planar Sanctum",
    journalId: "K9oTVoVEUPWHM45k", pageId: "BFtVhqxIqqQSZPU2", ordinal: 0,
    realm: "shadeward", anchor: "available-solutions",
    approval: { kryn: 2 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "patricide-destroy-darius",
    name: "Patricide: Destroy Darius",
    journalId: "K9oTVoVEUPWHM45k", pageId: "BFtVhqxIqqQSZPU2", ordinal: 1,
    realm: "shadeward", anchor: "available-solutions",
    approval: { kryn: 5 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "patricide-shadows-dominion",
    name: "Patricide: Shadow's Dominion",
    journalId: "K9oTVoVEUPWHM45k", pageId: "BFtVhqxIqqQSZPU2", ordinal: 2,
    realm: "shadeward", anchor: "available-solutions",
    approval: { kryn: 5, vivesna: 5 },
    exclusive: ["patricide-ending"],
    repeatable: false
  },
  {
    id: "patricide-master-of-shadow",
    name: "Patricide: Master of Shadow",
    journalId: "K9oTVoVEUPWHM45k", pageId: "BFtVhqxIqqQSZPU2", ordinal: 3,
    realm: "shadeward", anchor: "available-solutions",
    approval: { kryn: -10, vivesna: -10 },
    exclusive: ["patricide-ending"],
    repeatable: false
  },
  {
    id: "the-shadow-hunt-breaking-the-bastard",
    name: "The Shadow Hunt: Breaking the Bastard",
    journalId: "K9oTVoVEUPWHM45k", pageId: "vTy3pbvT9rXbvC82", ordinal: 0,
    realm: "shadeward", anchor: "breaking-the-bastard",
    approval: { vivesna: -6 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "the-shadow-hunt-cracking-the-shell",
    name: "The Shadow Hunt: Cracking the Shell",
    journalId: "K9oTVoVEUPWHM45k", pageId: "vTy3pbvT9rXbvC82", ordinal: 1,
    realm: "shadeward", anchor: "cracking-the-shell",
    approval: { vaxillus: 10 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "the-shadow-hunt-cracking-the-shell-vivesna-hears-the-story",
    name: "The Shadow Hunt: Cracking the Shell (Vivesna Hears the Story)",
    journalId: "K9oTVoVEUPWHM45k", pageId: "vTy3pbvT9rXbvC82", ordinal: 2,
    realm: "shadeward", anchor: "cracking-the-shell",
    approval: { vivesna: 2 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "the-shadow-hunt-cracking-the-shell-accepting-a-reward",
    name: "The Shadow Hunt: Cracking the Shell (Because of Your Mom)",
    journalId: "K9oTVoVEUPWHM45k", pageId: "vTy3pbvT9rXbvC82", ordinal: 3,
    realm: "shadeward", anchor: "cracking-the-shell",
    approval: { vaxillus: -6 },
    exclusive: ["vaxillus-loyalty"],
    repeatable: false
  },
  {
    id: "the-shadow-hunt-earned-vaxillus-loyalty",
    name: "The Shadow Hunt: Earned Vaxillus' Loyalty",
    journalId: "K9oTVoVEUPWHM45k", pageId: "vTy3pbvT9rXbvC82", ordinal: null,
    realm: "shadeward", anchor: "cracking-the-shell",
    approval: { vaxillus: 0 },
    exclusive: ["vaxillus-loyalty"],
    repeatable: false,
    placements: [{ pageId: "vTy3pbvT9rXbvC82", heading: "Cracking the Shell", after: 10 }]
  },
  {
    id: "the-shadow-hunt-help-vaxillus-defeat-the-shadowmaw",
    name: "The Shadow Hunt: Help Vaxillus Defeat the Shadowmaw",
    journalId: "K9oTVoVEUPWHM45k", pageId: "vTy3pbvT9rXbvC82", ordinal: 4,
    realm: "shadeward", anchor: "available-solutions",
    approval: { vaxillus: 3, vivesna: 1 },
    exclusive: ["shadow-hunt"],
    repeatable: false
  },
  {
    id: "the-shadow-hunt-drive-off-the-shadowmaw-without-killing-it",
    name: "The Shadow Hunt: Drive Off the Shadowmaw Without Killing It",
    journalId: "K9oTVoVEUPWHM45k", pageId: "vTy3pbvT9rXbvC82", ordinal: 5,
    realm: "shadeward", anchor: "available-solutions",
    approval: { vaxillus: 1 },
    exclusive: ["shadow-hunt"],
    repeatable: false
  },
  {
    id: "the-shadow-hunt-retreat-from-the-shadowmaw",
    name: "The Shadow Hunt: Retreat From the Shadowmaw",
    journalId: "K9oTVoVEUPWHM45k", pageId: "vTy3pbvT9rXbvC82", ordinal: 6,
    realm: "shadeward", anchor: "available-solutions",
    approval: { vaxillus: -4, vivesna: -8, kryn: 3 },
    exclusive: ["shadow-hunt"],
    repeatable: false
  },
  {
    id: "the-shadow-hunt-attack-vaxillus-or-feed-him-to-the-shadowmaw",
    name: "The Shadow Hunt: Attack Vaxillus or Feed Him to the Shadowmaw",
    journalId: "K9oTVoVEUPWHM45k", pageId: "vTy3pbvT9rXbvC82", ordinal: 7,
    realm: "shadeward", anchor: "available-solutions",
    approval: { vaxillus: -10, vivesna: -10, kryn: 3 },
    exclusive: ["shadow-hunt"],
    repeatable: false
  },
  {
    id: "trimming-the-will-kill-vaxillus-quietly-without-implicating-kryn-or-the-party",
    name: "Trimming the Will: Kill Vaxillus Quietly, Without Implicating Kryn or the Party",
    journalId: "K9oTVoVEUPWHM45k", pageId: "ogTkXNCVctvmUp2t", ordinal: 0,
    realm: "shadeward", anchor: "available-solutions",
    approval: { vaxillus: -10, kryn: 4, vivesna: -4 },
    exclusive: ["trimming-the-will"],
    repeatable: false
  },
  {
    id: "trimming-the-will-kill-vaxillus-openly-incurring-the-wrath-of-the-manor",
    name: "Trimming the Will: Kill Vaxillus Openly, Incurring the Wrath of the Manor",
    journalId: "K9oTVoVEUPWHM45k", pageId: "ogTkXNCVctvmUp2t", ordinal: 1,
    realm: "shadeward", anchor: "available-solutions",
    approval: { vaxillus: -10, kryn: -6, vivesna: -10 },
    exclusive: ["trimming-the-will"],
    repeatable: false
  },
  {
    id: "trimming-the-will-attempt-to-warn-vivesna",
    name: "Trimming the Will: Attempt to Warn Vivesna",
    journalId: "K9oTVoVEUPWHM45k", pageId: "ogTkXNCVctvmUp2t", ordinal: 2,
    realm: "shadeward", anchor: "available-solutions",
    approval: { vaxillus: -6, kryn: -6, vivesna: -6 },
    exclusive: ["trimming-the-will"],
    repeatable: false
  },
  {
    id: "r04-library-clearing-the-ruined-manor",
    name: "R04. Library: Clearing the Ruined Manor",
    journalId: "LN4SCKh6mrBB5fCB", pageId: "soZoOChqyxbwDfLh", ordinal: 0,
    realm: "ruined", anchor: "clearing-the-ruined-manor",
    approval: { byscilla: 1 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "r14-dance-hall-clearing-the-ruined-manor",
    name: "R14. Dance Hall: Clearing the Ruined Manor",
    journalId: "LN4SCKh6mrBB5fCB", pageId: "WdWkhlKZVKrE7qs5", ordinal: 0,
    realm: "ruined", anchor: "clearing-the-ruined-manor",
    approval: { byscilla: 1 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "r15b-cloakroom-clearing-the-ruined-manor",
    name: "R15b. Cloakroom: Clearing the Ruined Manor",
    journalId: "LN4SCKh6mrBB5fCB", pageId: "24cw6QH3tw5hrCOs", ordinal: 0,
    realm: "ruined", anchor: "clearing-the-ruined-manor",
    approval: { byscilla: 1 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "f24-overgrown-suite-entering-uninvited",
    name: "F24. Overgrown Suite: Entering Uninvited",
    journalId: "U2ppHFJibD9KbXyQ", pageId: "AX0KTyW8xMlYiysD", ordinal: 0,
    realm: "feyward", anchor: null,
    approval: { saedia: -2 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "s14-dining-hall-crossing-a-line",
    name: "S14. Dining Hall: Crossing a Line",
    journalId: "5Azod2nX7loZuseo", pageId: "1dClw8TQYJAPuvGi", ordinal: 0,
    realm: "shadeward", anchor: "crossing-a-line",
    approval: { kryn: -2, vivesna: -2, vaxillus: 1 },
    exclusive: [],
    repeatable: true
  },
  {
    id: "s14-dining-hall-crossing-a-line-especially-disruptive",
    name: "S14. Dining Hall: Crossing a Line (Especially Disruptive)",
    journalId: "5Azod2nX7loZuseo", pageId: "1dClw8TQYJAPuvGi", ordinal: 1,
    realm: "shadeward", anchor: "crossing-a-line",
    approval: { kryn: -4, vivesna: -4, vaxillus: 2 },
    exclusive: [],
    repeatable: true
  },
  {
    id: "s16-parlor-damaging-the-dance-hall-doors",
    name: "S16. Parlor: Damaging the Dance Hall Doors",
    journalId: "5Azod2nX7loZuseo", pageId: "JmPjF9bwmjqgjvIP", ordinal: 0,
    realm: "shadeward", anchor: "door-kickers,-reprise",
    approval: { vivesna: -2, vaxillus: 1 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "s28a-sculptors-refuge-whats-in-the-box",
    name: "S28a. Sculptor's Refuge: What's in the Box?",
    journalId: "5Azod2nX7loZuseo", pageId: "ghf19ISNNmwmvng3", ordinal: 0,
    realm: "shadeward", anchor: "whats-in-the-box?",
    approval: { lyranth: -6 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "s30-the-solarium-hobnobbing-with-vivesna",
    name: "S30. The Solarium: Hobnobbing with Vivesna",
    journalId: "5Azod2nX7loZuseo", pageId: "3eaYdpp62n6hY2JY", ordinal: 0,
    realm: "shadeward", anchor: "hobnobbing-with-vivesna",
    approval: { vivesna: 2 },
    exclusive: [],
    repeatable: false
  },
  {
    id: "s30-the-solarium-voidgazing",
    name: "S30. The Solarium: Voidgazing",
    journalId: "5Azod2nX7loZuseo", pageId: "3eaYdpp62n6hY2JY", ordinal: 1,
    realm: "shadeward", anchor: "voidgazing",
    approval: { vivesna: -1, vostolas: 2 },
    exclusive: [],
    repeatable: false
  }
]);

/**
 * @typedef {object} RenownEntry
 * @property {string} id
 * @property {string} name
 * @property {string} journalId
 * @property {string} pageId
 * @property {number|null} ordinal
 * @property {string} realm
 * @property {string|null} anchor
 * @property {Record<string, number>} approval
 * @property {string[]} exclusive
 * @property {boolean} repeatable
 * @property {string} [variantOf]
 * @property {string[]} [excludes]
 * @property {string[]} [implies]
 * @property {string[]} [requires]
 * @property {EntryPlacement[]} [placements]
 */

/**
 * @typedef {object} EntryPlacement
 * @property {string} pageId   The journal page to show the outcome's controls on.
 * @property {string} heading  Text of the heading the controls follow.
 * @property {number} after    How many elements after the heading to skip before inserting the controls.
 */

/**
 * Recursively freeze a data structure so the shared definitions cannot be mutated at runtime.
 * @template T
 * @param {T} value
 * @returns {T}
 */
export function deepFreeze(value) {
  if ( (value === null) || (typeof value !== "object") ) return value;
  for ( const child of Object.values(value) ) deepFreeze(child);
  return Object.freeze(value);
}
