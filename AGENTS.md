# A House Divided: Renown — agent notes

## Purpose

A Foundry VTT module that tracks **approval** in *A House Divided* (AHD, Foundry's own premium dnd5e adventure,
module id `house-divided`) using the dnd5e system's **Renown** feature (Faction actors + Renown items, added in
dnd5e 6.1).

AHD's built-in Approval Tracker has buttons in its journals that add/subtract approval, but they can be clicked
repeatedly and nothing records which outcomes were already applied. GMs may end up keeping a separate journal by hand.
Renown items fix that: each outcome becomes a named item on the party, so the history is visible and each journal
button can show whether its outcome has been applied.

Upstream feature request: https://github.com/foundryvtt/foundryvtt-premium-content/issues/1903 — the AHD lead
developer said a big AHD feature update is likely only every 1–2 years, so this module fills the gap until then.

## Requirements

- Foundry VTT v14+, dnd5e 6.1+ (Renown does not exist earlier), AHD module active.
- The dnd5e `renownScore` world setting (Game Settings > Dungeons & Dragons Fifth Edition > Configure Variant Rules >
  Renown Scores) must be on. Each feature has its own requirements (`status.mjs`), and until they are met it does
  nothing and its settings section is locked; the settings tab and config menu show what is missing:
  - Renown (`isRenownOperational`): AHD, the Renown rule, a selected party actor, and all of the module's Faction actors.
  - Milestones (`isMilestoneOperational`): AHD and a selected party actor only. Renown items just automate some
    milestones; without them every milestone can still be marked by hand.
  - The NPC scheduler and Darius' journal index need only AHD.

## How AHD approval works (v5.0.2)

- Approval values live in the world setting `house-divided.reputation`: `{ [npcId]: number }`.
- Journal text contains markers `%APPROVAL%npc,delta[,npc,delta...]%`. A text enricher turns each into
  `<a class="approval-change" data-<npc>="<delta>">Approval Change: ...</a>`.
- AHD only attaches click handlers when the journal uses its own sheet; clicking calls
  `adjust(npc, delta)`, which does `value = clamp(value, -10, 10) + delta` (clamp *before* adding).
- API: `game.modules.get("house-divided").api.adjustReputation(npc, delta)`; tracker instance at
  `houseDivided.ui.reputation` (class `HouseDividedReputationTracker`, so render hook
  `renderHouseDividedReputationTracker`).
- 12 NPC ids: usk, byscilla, vivesna, kryn, vaxillus, lyranth, vostolas, elscieth, chirneros, saedia, tymnas, sprites.
  AHD's tracker groups them by realm (with Tymnas under Feyward); this module instead follows AHD's NPC actor
  folders (see `REALMS.factionOrder` in `scripts/data/factions.mjs`): Ruined, Shadeward, Feyward, Usk first in each;
  Usk in all three manors and Tymnas in Shadeward and Feyward (he moves during the adventure).
- Tiers: Despised ≤ -7, Scorned ≤ -4, Unfriendly ≤ -1, Neutral 0, Friendly ≤ 3, Loyal ≤ 6, Devoted ≤ 10.
- Adventure import preserves document ids, so the journal/page/actor ids in `scripts/data/` are valid in any world.

## How dnd5e Renown works (6.1)

- Renown items (`type: "renown"`) have `system.modifiers: [{ faction: <identifier>, value }]` and belong on the
  actor *earning* renown — here, the party Group actor. They do not go on the Faction actor.
- A Faction actor's identifier is `formatIdentifier(name)` (no separate identifier field), so faction actor names
  must stay fixed (e.g. "The Sprites" → `the-sprites`). Setup restores renamed factions.
- Factions only register from world actors, not compendiums. The faction sheet lists every actor with renown with it.
- The registry pools all faction actors sharing an identifier (`sources` set). Usk and Tymnas have one Faction actor
  per manor folder (flag `realm`), sharing a name, so each shares one renown total.
- Faction folders use manual sorting; setup sets folder and actor `sort` values from `REALMS` order.
- Usk is two AHD NPC actors: "Usk (Shattered)" (undead, Ruined Manor) and "Usk" (living butler, Shadeward and
  Feyward). Every Usk faction lists both as members and links all three butler biographies; `realmPortraits` gives
  the Ruined Usk the Shattered portrait.
- Each listed outcome in a generated description is `<li data-ahd-renown-entry="<id>">`. On `renderFactionActorSheet`
  (and on state changes, in place) we prepend a green check if the party has it (×N for repeats) or a red X if an
  exclusive outcome blocks it. Nothing is written to the actor. The mark replaces the list bullet (absolutely
  positioned) so it doesn't affect wrapping; content links in these lists are allowed to wrap between words.
  Outcomes waiting on a `requires` get a grey lock. Unless `exclusiveOutline` is `none`, each exclusive group with an
  applied member whose listed items are consecutive is wrapped, at render time, in `<li class="ahd-renown-exclusive-group">
  <ul>…</ul></li>` (largest groups first, so overlapping smaller ones nest); wrappers are removed and rebuilt on refresh.
- At init the module sets `dnd5e.applications.actor.FactionActorSheet.DEFAULT_OPTIONS.window.resizable = true`
  (dnd5e makes faction sheets fixed-size), which applies to every faction sheet in the world. dnd5e's flex chain
  (`.sheet-body` > `.main-content` > `.tab-body`) grows to its content, so the CSS gives those `min-height: 0` and
  makes `.tab-body` scroll, scoped to `.dnd5e2.sheet.actor.faction`.
- Faction actors are created with default ownership (GM only). The generated description is wrapped in a
  `<section class="secret">`, which dnd5e only shows to owners, so players granted Observer access don't see the
  biography/journal links. The faction's Members list is not hidden by this.
- Faction descriptions are generated on every setup run (`logic/faction-description.mjs`): biography link plus a
  per-manor list of `@UUID[...#anchor]` links to each approval button's section, in story order
  (`data/story-order.mjs`: per NPC and manor, a list of pages; rooms first, storyline-concluding quests last; the same
  quest can sit at different points for different NPCs, so there is no single global order). Anchors in `entries.mjs` reproduce
  Foundry's `JournalEntryPage#toc` slugs (`slugify()` of heading text, quotes removed, 64-char cap, `$n` for repeats).
  `keepExclusiveGroupsTogether` then moves each cluster of outcomes linked by exclusive groups to its first member's
  position, searching small clusters' orderings for one where every group is consecutive (e.g. Widowmaker's
  overlapping "killed" and "response" groups).
- `system.ranks` exists but dnd5e 6.1 does not display it yet; we store AHD tiers there anyway.
- The group sheet's Renown tab groups items by faction, factions sorted alphabetically, items by `sort` (manual mode,
  the default). `renown-list-order.mjs` wraps `ItemListControlsElement.prototype._applySorting` so that, for the
  party in manual mode, faction sections follow the faction folder order and items follow each NPC's story order.
  dnd5e drops zero-value modifiers, so +0 items would land in its "Unknown" section; the module also wraps
  `BaseActorSheet.prototype._prepareRenownContext` to move its own +0 items into their faction's section (creating
  the section with `Inventory.prepareSections` if the actor has no other renown with that faction).

## Architecture

```
scripts/
  main.mjs              Hook wiring and public API (game.modules.get("ahd-renown").api)
  constants.mjs         Ids, setting keys, flags, CSS classes
  status.mjs            Environment checks (system, AHD, renown setting, party)
  settings.mjs          Settings, auto-detect "Party", Game Settings sections (setup status icon; Renown and Milestones
                        locked until setup is complete), scheduler macro button and warning
  config-app.mjs        Party & Factions menu (ApplicationV2); party change move/leave dialog
  faction-setup.mjs     Idempotent Faction actor + folder creation
  renown-service.mjs    Apply/remove entries, approval adjustment, move between parties
  journal-buttons.mjs   Injects controls after AHD approval buttons; refreshes their state
  tracker-indicator.mjs Adds renown/tier/mismatch to AHD's Approval Tracker
  faction-sheet-status.mjs  Render-time ✓/✗/lock marks and exclusive-group boxes in managed faction descriptions
  chat.mjs              Optional chat cards. The party name opens the party sheet's Renown tab (for users who can
                        observe the party). The approval note is removed at render for players; for GMs its link opens
                        AHD's tracker (AHD only lets GMs open it)
  quench.mjs            In-world integration tests (only when Quench is installed)
  milestone-service.mjs Milestone state (manual marks + linked outcomes), marking, announcements, moving marks
  milestone-journal.mjs Milestone marks/buttons/progress on AHD's Milestones page; buttons after award paragraphs
  scheduler.mjs         NPC scheduler (Foundry side): dialog, token lookup, preview/apply/undo, scheduler macro
  darius-journal-index.mjs  Creates/rebuilds/deletes the index page in Darius' journal (dariusJournalIndex setting)
  data/entries.mjs      128 approval outcomes (generated + hand-curated; see below)
  data/milestones.mjs   AHD's 30 milestones, award paragraph locations, linked outcomes, and the level table
  data/factions.mjs     12 faction definitions
  data/schedule.mjs     Scheduler NPCs, periods, realm scenes, wight spots/posts, Shiftless Dead areas
  data/story-order.mjs  Per-NPC, per-manor page order for faction descriptions and the party's Renown tab
  data/darius-journal.mjs  Where each page of Darius' journal is found (room page + section anchor)
  renown-list-order.mjs Orders the party's Renown tab (wraps dnd5e's item list sorting)
  logic/                Pure functions with no Foundry globals (unit-testable in Node)
tests/unit/             node:test unit tests for data/, logic/ and tools/
tools/                  Developer tools, not part of releases: diff-approvals.mjs (see Entry data), release.mjs
                        (see Releasing)
```

- Journal injection is render-time only; AHD documents are never modified, with one opt-in exception: the `dariusJournalIndex` setting (off by default) adds a page to Darius' journal (see below).
- Buttons and the tracker refresh via the `ahd-renown.stateChanged` hook (party renown item or milestone mark changes) and rebuild
  via `ahd-renown.rebuild` (settings, party, or renown-rule changes).
- Item flags: `flags.ahd-renown.entryId`, `flags.ahd-renown.withApproval`. Removal reverses approval only if the
  item was applied with approval. Deleting an item directly from the sheet does not touch approval.
- Markers are matched to entries in document order by approval values (`EntryIndex.matchMarkers`), so AHD edits
  that add or remove markers don't misassign entries with identical values.
- Button order is Approval + Renown, then Renown Only. The `buttonLayout` setting can hide AHD's own button (CSS class
  on the rendered link) and Renown Only; in that layout the single button stands for the entry however it was applied,
  and every row gets a caption listing its changes, since AHD's button (which shows them) is hidden.
- The `exclusiveOutline` setting (`none` / `factions` / `factionsAndJournals`; unrecognized saved values fall back to
  the default, `factionsAndJournals`, via `getExclusiveOutlineMode`) boxes a group once one member is applied. In journals
  (`factionsAndJournals` only) the box wraps the group's rendered range (first option's lead-in paragraph to last
  option's buttons), so it can include unrelated buttons in between; larger groups are wrapped first so smaller ones
  nest. Rendered DOM only.
- Item flag `impliedBy` marks items applied automatically through `implies`; removing the cause removes only those.
- Entry renames keep ids; on load the active GM renames existing party items to match (`syncItemNames`).

## Darius' journal index

- AHD's "The Journal of Lord Darius Corvinarus" (`RhllE2L6PEe9jLh6`) collects 22 pages the party can find that are scattered across the adventure. Turning the `dariusJournalIndex` setting on adds a page at the top of that journal (fixed id `DARIUS_INDEX_PAGE_ID`, lowest `sort`, flag `flags.ahd-renown.dariusIndex`, ownership NONE so it stays GM-only even if the journal is shared), or rebuilds it if it exists. Turning it off deletes the added page. Nothing happens on load; only the setting's `onChange` acts. A GM logged in from several browsers runs `onChange` in each with the same user, so the fixed id (with `keepId`) lets the server reject the second creation. Foundry still shows its own error toast in the losing session (it notifies every failed database request); the module only skips its own error when the journal is already in the wanted state.
- `data/darius-journal.mjs` maps each findable page to the room page sections that link to it as a find (quests that only mention a page don't count). Loss, Failure and Greed are orphaned: nothing in the adventure links to them or says where they're found, so the index tells the GM to place them.
- Rows follow the journal's page order. Page links have no label, so Foundry shows the current page name; location labels are built from the world's page names and `JournalEntryPage#toc` heading text at creation, so the repository holds only ids and anchors.

## Milestones

- AHD awards milestone points on the Getting Started journal's Milestones and Advancement page (30 numbered list
  items, level table: 5 → 10 at 3/7/12/18/25 points) and in 34 paragraphs linking to that page, all
  `<p class="important">` except R13's (milestones 17, 19, 20 have two quest pages; 15 is on Desperate Escape and R13,
  16 on R38).
- A milestone is complete if any outcome in its `completedBy` is applied, or it is manually marked
  (`flags.ahd-renown.milestones` on the party: array of milestone ids). Completion is derived, never stored, so
  removing an outcome unmarks its milestone; a manual mark stays until unmarked. Marks move with the party.
- It is no longer possible (red X) when a milestone it `excludes` is complete, or when `onlyThroughOutcomes` is set and
  every `completedBy` outcome is blocked. Both only apply while `enforceExclusive` is on.
- AHD reuses page ids across manor journals (e.g. R13/S14 Dining Hall), so milestone locations match journal + page.
- Award paragraphs are found at render time by their link to the Milestones page and matched by position on the page.
- `applyEntry`/`removeEntry` and `setMilestoneMarked` compare completed milestones before and after, then notify and
  post a chat card (whispered to GMs, `milestoneChatCards` setting) for each change, noting a level reached.

## NPC scheduler

- A script that randomizes and implements the daily routines and placement of Appendix NPCs and various scene monsters.
- Ported and improved from existing "AHD Scheduler" community macros from the Foundry AHD channel in discord. 
- Opened with `api.schedule()`; a button in the module's settings tab (added at render, not a registered menu) creates a world macro (flag `flags.ahd-renown.schedulerMacro`) whose
  command only calls that, and re-running it restores the command. No compendium and no setting: it is opt-in by use.
- `logic/scheduler.mjs#planSchedule` is pure and returns scene/level *names*; `scheduler.mjs` resolves them to
  documents. Random choices go through `createRoller`, keyed and saved per day/period/story, so "Preview Saved Plan"
  replays them. Draws happen the first time a key is used, so reordering statements in `planSchedule` changes which
  saved numbers feed which decision.
- State lives in world flags on "The Shadeward Manor" scene (`SCHEDULER_WORLD_FLAGS`);
  `CACHE_FORMAT` matches it so saved choices carry over. Created tokens get a run-id flag for undo.
- Only `type: "npc"` actors and their tokens are matched, so Faction actors with the same names are ignored. More
  tokens per realm than `MAX_TOKENS_PER_REALM` is an error listing each token's location. 
- Manor Wights are always placed hidden for GM convenience: cottage by day (manor shelters if destroyed), patrol posts from Dinner on.
- The Shiftless Dead (hostile wraith/specter/shadow/shadow servant tokens inside `SHIFTLESS_DEAD_AREAS`) 
  are hidden or shown by the "Greenhouse Wraiths" state; Dead leaves them alone.

## Entry data (`scripts/data/entries.mjs`)

A list of the approval events in the game (display order comes from `data/story-order.mjs`), hand curated to add relationships between them, and otherwise make them usable for this module; `tools/diff-approvals.mjs` can be used with future releases of AHD to see if any approval events have changes, so they can be hand adjusted.  

Each field, and how names and relationships were curated, is described in the doc comment at the top of `entries.mjs`.

## Conventions

- Follow Foundry/dnd5e code style: 2-space indent, `if ( cond )` spacing, JSDoc on functions, `/* ---- */` separators.
- User-facing strings go in `lang/en.json` under `AHDRENOWN.*`.
- CHANGELOG.md entries are short and user-facing: describe functional changes and call out breaking changes. No implementation details, file names, test counts or per-feature breakdowns; one bullet per feature or fix is usually enough. Changes with nothing user-facing (refactors, tests, tooling) get no entry. Add entries under `## Unreleased`; if that heading isn't there (it isn't right after a release), add it above the latest release section.
- Keep Foundry-free logic in `scripts/logic/` and `scripts/data/` so it can be unit tested.
- Keep dev-only material out of what Foundry loads; the module folder is symlinked directly into a Data/modules dir.

## Testing

- Unit: `npm test` (Node ≥ 22, no dependencies; uses `node:test`).
- Integration: install the Quench module in a **test world**, enable it, open Quench from the scene controls, and run
  "A House Divided: Renown (integration)". Tests create temporary group actors and restore AHD approval afterwards,
  but faction setup creates real Faction actors.
- When driving Quench from a script, open its results window (`quench.app.render({force: true})`) before
  `quench.runBatches(...)`, or its reporter throws.

## Releasing

Process:

- Changes collect in CHANGELOG.md under `## Unreleased` (see Conventions).
- Only the release commit changes the version: made through a PR like any other change, it sets `version` in module.json, sets `download` to that version's release zip (`https://github.com/dineshm72/ahd-renown/releases/download/vX.Y.Z/ahd-renown.zip`), and renames `## Unreleased` to `## X.Y.Z - Short Description`, a title summarizing the release. It does not add a new `## Unreleased`. Its subject is that heading prefixed with "Release" (e.g. `Release 1.0.0 - Add Scheduler macro and Darius journal index`), with no body.
- Then publish a GitHub release from main tagged `vX.Y.Z`, with that changelog section as its notes.

Publishing the release runs `.github/workflows/release.yml`: `tools/release.mjs check` fails the release unless module.json's version and download URL and a CHANGELOG.md section match the tag, then unit tests, then `tools/release.mjs prepare` stamps the version, manifest and download URLs into module.json, the zip is built from module.json, scripts, styles, templates, lang, README.md, CHANGELOG.md and LICENSE (files at the zip root), and both are attached to the release. If the `FOUNDRY_RELEASE_TOKEN` secret exists, `tools/release.mjs publish` registers the version with Foundry's Package Release API (repository variable `FOUNDRY_DRY_RUN=true` only validates). The release stamps its own `download` URL anyway, but the repository's must match it: the module folder is symlinked into Foundry, and when Foundry checks for updates and finds the released manifest has the same version but different metadata, it applies a "sidegrade", copying that metadata in and rewriting module.json in its own serialization, straight into the repository. For the same reason module.json is kept in exactly the form Foundry saves (empty `flags` and `compatibility` objects, styles as `{ "src": … }`, two-space JSON, no final newline), and `release.mjs prepare` writes the release's copy the same way; a unit test fails if either drifts.
