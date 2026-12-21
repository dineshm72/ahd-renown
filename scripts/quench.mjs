import { AHD_MODULE_ID, AHD_REPUTATION_SETTING, FLAGS, MODULE_ID, SETTING_DEFAULTS, SETTINGS } from "./constants.mjs";
import { DARIUS_JOURNAL_ID, DARIUS_PAGE_LOCATIONS } from "./data/darius-journal.mjs";
import { DARIUS_INDEX_PAGE_ID, syncDariusJournalIndex } from "./darius-journal-index.mjs";
import { FACTIONS } from "./data/factions.mjs";
import { LEVEL_TABLE_SECTION } from "./data/milestones.mjs";
import { findFactionActor, setupFactions } from "./faction-setup.mjs";
import {
  applyEntry, entryIndex, getAppliedItems, getBlockingEntry, getUnmetRequirements, moveRenown, removeEntry
} from "./renown-service.mjs";
import {
  getMilestoneProgress, getMilestoneState, milestoneIndex, moveMilestones, setMilestoneMarked
} from "./milestone-service.mjs";
import { isAhdActive, isRenownEnabled } from "./status.mjs";

/** Milestones used by the integration tests. */
const TEST_MILESTONE_IDS = Object.freeze({
  manualOnly: "gallery-mirror",
  linked: "watery-impasse",
  sylvariaRoute: "my-brothers-killer",
  krynRoute: "sororicide",
  elsciethOrSylvaria: "elscieth-or-sylvaria"
});

/** Outcomes used by the milestone integration tests. */
const TEST_MILESTONE_ENTRY_IDS = Object.freeze({
  wateryImpasse: "watery-impasse-convince-herniva-to-help-stucky",
  abandonRedemption: "chirneros-love-abandon-redemption"
});

/** Entries used by the integration tests; chosen because they are mutually exclusive and affect one NPC each. */
const TEST_ENTRY_IDS = Object.freeze({
  first: "the-descendant-see-it-through",
  exclusiveWithFirst: "the-descendant-bite-the-hand",
  repeatable: "s14-dining-hall-crossing-a-line",
  uskEntry: "fey-usks-introduction-hear-usk-out",
  masterwork: "lyranths-masterpiece-masterwork-statue-alternate-ending",
  blamed: "lyranths-masterpiece-a-fatal-revelation-blamed",
  krynsApproval: "lyranths-masterpiece-a-fatal-revelation-kryns-approval",
  curing: "lyranths-masterpiece-curing-petrification",
  introducedByUsk: "meeting-vivesna-introduced-by-usk",
  politeMeeting: "meeting-vivesna-encountered-while-exploring-polite",
  reveriesEnd: "reveries-end-convince-saedia-to-release-sylvaria",
  chirnerosLove: "chirneros-love-abandon-redemption",
  materialPossessions: "material-possessions-plant-the-acorn"
});

/**
 * Register in-world integration tests with the Quench module, if it is installed.
 * These tests create and delete temporary actors and items, and temporarily change AHD approval, restoring it
 * afterwards. Run them in a test world.
 */
export function registerQuenchTests() {
  Hooks.on("quenchReady", quench => {
    quench.registerBatch(`${MODULE_ID}.integration`, registerBatch, {
      displayName: "A House Divided: Renown (integration)"
    });
  });
}

/* -------------------------------------------- */

/**
 * @param {object} context  Quench's Mocha/Chai context.
 */
function registerBatch(context) {
  const { describe, it, assert, before, after, afterEach } = context;
  let testParty;
  let otherParty;
  let originalApproval;
  let originalEnforce;

  before(async function() {
    if ( !isAhdActive() || !isRenownEnabled() ) this.skip();
    originalApproval = foundry.utils.deepClone(game.settings.get(AHD_MODULE_ID, AHD_REPUTATION_SETTING));
    originalEnforce = game.settings.get(MODULE_ID, SETTINGS.enforceExclusive);
    await game.settings.set(MODULE_ID, SETTINGS.enforceExclusive, true);
    [testParty, otherParty] = await Actor.implementation.createDocuments([
      { name: "AHD Renown Test Party", type: "group" },
      { name: "AHD Renown Test Party 2", type: "group" }
    ]);
  });

  afterEach(async () => {
    for ( const party of [testParty, otherParty] ) {
      const ids = party?.itemTypes.renown.map(item => item.id) ?? [];
      if ( ids.length ) await party.deleteEmbeddedDocuments("Item", ids);
      if ( party?.getFlag(MODULE_ID, FLAGS.milestones) ) await party.unsetFlag(MODULE_ID, FLAGS.milestones);
    }
    if ( originalApproval ) await game.settings.set(AHD_MODULE_ID, AHD_REPUTATION_SETTING, originalApproval);
  });

  after(async () => {
    await testParty?.delete();
    await otherParty?.delete();
    if ( originalEnforce !== undefined ) await game.settings.set(MODULE_ID, SETTINGS.enforceExclusive, originalEnforce);
  });

  describe("Settings", () => {
    it("registers each setting with its default from SETTING_DEFAULTS", () => {
      for ( const [key, value] of Object.entries(SETTING_DEFAULTS) ) {
        assert.strictEqual(game.settings.settings.get(`${MODULE_ID}.${key}`)?.default, value, key);
      }
    });
  });

  describe("Faction setup", () => {
    it("creates one faction actor per NPC and manor, and does not duplicate on re-run", async () => {
      await setupFactions();
      await setupFactions();
      for ( const definition of FACTIONS ) {
        const matches = game.actors.filter(actor => actor.getFlag(MODULE_ID, FLAGS.factionKey) === definition.key);
        assert.lengthOf(matches, definition.realms.length, `one faction actor per manor for ${definition.key}`);
        for ( const realm of definition.realms ) {
          assert.strictEqual(findFactionActor(definition, realm)?.identifier, definition.identifier);
        }
      }
    });

    it("pools renown for an NPC with faction actors in several manors", async () => {
      const usk = FACTIONS.find(definition => definition.realms.length > 1);
      const entry = entryIndex.get(TEST_ENTRY_IDS.uskEntry);
      await applyEntry(entry, { party: testParty });
      const sources = dnd5e.registry.renown.get(usk.identifier)?.sources;
      assert.strictEqual(sources?.size, usk.realms.length, "every Usk actor registers as the same faction");
      assert.strictEqual(dnd5e.registry.renown.forFaction(usk.identifier)?.get(testParty.uuid), 1);
    });

    it("gives each faction the AHD approval tiers as ranks and approval links", () => {
      const faction = findFactionActor(FACTIONS[0], FACTIONS[0].realms[0]);
      assert.lengthOf(Object.keys(faction.system.ranks), 7);
      assert.include(faction.system.description.full, "@UUID[JournalEntry.");
    });
  });

  describe("Applying and removing renown", () => {
    it("adds a renown item with the entry's modifiers and removes it again", async () => {
      const entry = entryIndex.get(TEST_ENTRY_IDS.first);
      const item = await applyEntry(entry, { party: testParty });
      assert.ok(item, "item created");
      assert.deepEqual(item.system.toObject().modifiers, [{ faction: "byscilla", value: 5 }]);
      assert.isTrue(getAppliedItems(testParty).has(entry.id));
      assert.isTrue(await removeEntry(entry, { party: testParty }));
      assert.isFalse(getAppliedItems(testParty).has(entry.id));
    });

    it("does not apply a non-repeatable entry twice", async () => {
      const entry = entryIndex.get(TEST_ENTRY_IDS.first);
      await applyEntry(entry, { party: testParty });
      await applyEntry(entry, { party: testParty });
      assert.lengthOf(getAppliedItems(testParty).get(entry.id), 1);
    });

    it("applies a repeatable entry more than once and removes one at a time", async () => {
      const entry = entryIndex.get(TEST_ENTRY_IDS.repeatable);
      await applyEntry(entry, { party: testParty });
      await applyEntry(entry, { party: testParty });
      assert.lengthOf(getAppliedItems(testParty).get(entry.id), 2);
      await removeEntry(entry, { party: testParty });
      assert.lengthOf(getAppliedItems(testParty).get(entry.id), 1);
    });
  });

  describe("Mutually exclusive outcomes", () => {
    it("blocks an exclusive outcome while another is applied", async () => {
      const first = entryIndex.get(TEST_ENTRY_IDS.first);
      const other = entryIndex.get(TEST_ENTRY_IDS.exclusiveWithFirst);
      await applyEntry(first, { party: testParty });
      assert.strictEqual(getBlockingEntry(other, getAppliedItems(testParty))?.id, first.id);
      assert.isUndefined(await applyEntry(other, { party: testParty }), "blocked entry is not applied");
      await removeEntry(first, { party: testParty });
      assert.isNull(getBlockingEntry(other, getAppliedItems(testParty)));
    });

    it("blocks specific outcomes in both directions without blocking them from each other", async () => {
      const masterwork = entryIndex.get(TEST_ENTRY_IDS.masterwork);
      const blamed = entryIndex.get(TEST_ENTRY_IDS.blamed);
      const curing = entryIndex.get(TEST_ENTRY_IDS.curing);
      await applyEntry(masterwork, { party: testParty });
      assert.strictEqual(getBlockingEntry(blamed, getAppliedItems(testParty))?.id, masterwork.id);
      assert.strictEqual(getBlockingEntry(curing, getAppliedItems(testParty))?.id, masterwork.id);
      await removeEntry(masterwork, { party: testParty });
      await applyEntry(blamed, { party: testParty });
      assert.strictEqual(getBlockingEntry(masterwork, getAppliedItems(testParty))?.id, blamed.id);
      assert.isNull(getBlockingEntry(curing, getAppliedItems(testParty)));
    });

    it("locks out other introductions with a +0 outcome that has no AHD button", async () => {
      const introduced = entryIndex.get(TEST_ENTRY_IDS.introducedByUsk);
      const polite = entryIndex.get(TEST_ENTRY_IDS.politeMeeting);
      await game.settings.set(AHD_MODULE_ID, AHD_REPUTATION_SETTING, { ...originalApproval, vivesna: 3 });
      await applyEntry(introduced, { party: testParty, withApproval: true });
      assert.strictEqual(game.settings.get(AHD_MODULE_ID, AHD_REPUTATION_SETTING).vivesna, 3, "approval unchanged");
      assert.strictEqual(getBlockingEntry(polite, getAppliedItems(testParty))?.id, introduced.id);
    });
  });

  describe("Required outcomes", () => {
    it("waits for a required quest and is locked out with it", async () => {
      const reveriesEnd = entryIndex.get(TEST_ENTRY_IDS.reveriesEnd);
      const chirnerosLove = entryIndex.get(TEST_ENTRY_IDS.chirnerosLove);
      const materialPossessions = entryIndex.get(TEST_ENTRY_IDS.materialPossessions);
      assert.isNotEmpty(getUnmetRequirements(materialPossessions, getAppliedItems(testParty)));
      assert.isUndefined(await applyEntry(materialPossessions, { party: testParty }), "not applied before Reverie's End");
      await applyEntry(chirnerosLove, { party: testParty });
      assert.strictEqual(getBlockingEntry(materialPossessions, getAppliedItems(testParty))?.id, chirnerosLove.id);
      await removeEntry(chirnerosLove, { party: testParty });
      await applyEntry(reveriesEnd, { party: testParty });
      assert.isEmpty(getUnmetRequirements(materialPossessions, getAppliedItems(testParty)));
      assert.ok(await applyEntry(materialPossessions, { party: testParty }), "applied after Reverie's End");
    });
  });

  describe("Implied outcomes", () => {
    it("applies an implied outcome in the same mode and removes it with its cause", async () => {
      const blamed = entryIndex.get(TEST_ENTRY_IDS.blamed);
      const krynsApproval = entryIndex.get(TEST_ENTRY_IDS.krynsApproval);
      await game.settings.set(AHD_MODULE_ID, AHD_REPUTATION_SETTING, { ...originalApproval, kryn: 0, vivesna: 0 });
      await applyEntry(blamed, { party: testParty, withApproval: true });
      const implied = getAppliedItems(testParty).get(krynsApproval.id)?.[0];
      assert.ok(implied, "Kryn's approval applied");
      assert.isTrue(implied.getFlag(MODULE_ID, FLAGS.withApproval));
      assert.strictEqual(game.settings.get(AHD_MODULE_ID, AHD_REPUTATION_SETTING).kryn, 4);
      await removeEntry(blamed, { party: testParty });
      assert.isFalse(getAppliedItems(testParty).has(krynsApproval.id));
      assert.strictEqual(game.settings.get(AHD_MODULE_ID, AHD_REPUTATION_SETTING).kryn, 0);
    });

    it("leaves an implied outcome that was applied by hand", async () => {
      const blamed = entryIndex.get(TEST_ENTRY_IDS.blamed);
      const krynsApproval = entryIndex.get(TEST_ENTRY_IDS.krynsApproval);
      await applyEntry(krynsApproval, { party: testParty });
      await applyEntry(blamed, { party: testParty });
      assert.lengthOf(getAppliedItems(testParty).get(krynsApproval.id), 1, "not applied twice");
      await removeEntry(blamed, { party: testParty });
      assert.isTrue(getAppliedItems(testParty).has(krynsApproval.id));
    });
  });

  describe("Approval + Renown", () => {
    it("changes AHD approval when applied and reverses it when removed", async () => {
      const entry = entryIndex.get(TEST_ENTRY_IDS.first);
      await game.settings.set(AHD_MODULE_ID, AHD_REPUTATION_SETTING, { ...originalApproval, byscilla: 0 });
      await applyEntry(entry, { party: testParty, withApproval: true });
      assert.strictEqual(game.settings.get(AHD_MODULE_ID, AHD_REPUTATION_SETTING).byscilla, 5);
      await removeEntry(entry, { party: testParty });
      assert.strictEqual(game.settings.get(AHD_MODULE_ID, AHD_REPUTATION_SETTING).byscilla, 0);
    });
  });

  describe("Changing the party", () => {
    it("moves renown items to another party without duplicating", async () => {
      const entry = entryIndex.get(TEST_ENTRY_IDS.first);
      await applyEntry(entry, { party: testParty });
      const moved = await moveRenown(testParty, otherParty);
      assert.strictEqual(moved, 1);
      assert.isFalse(getAppliedItems(testParty).has(entry.id));
      assert.isTrue(getAppliedItems(otherParty).has(entry.id));
    });

    it("moves manually marked milestones to another party", async () => {
      const milestone = milestoneIndex.get(TEST_MILESTONE_IDS.manualOnly);
      await setMilestoneMarked(milestone, true, { party: testParty });
      assert.strictEqual(await moveMilestones(testParty, otherParty), 1);
      assert.isFalse(getMilestoneState(testParty).manualIds.has(milestone.id));
      assert.isTrue(getMilestoneState(otherParty).manualIds.has(milestone.id));
    });
  });

  describe("Milestones", () => {
    /**
     * @param {string} milestoneId
     * @param {Actor} party
     * @returns {object}  Result of MilestoneIndex#status.
     */
    const statusOf = (milestoneId, party) => milestoneIndex.status(milestoneIndex.get(milestoneId), getMilestoneState(party));

    it("marks and unmarks a milestone manually, counting it toward progress", async () => {
      const milestone = milestoneIndex.get(TEST_MILESTONE_IDS.manualOnly);
      assert.strictEqual(getMilestoneProgress(getMilestoneState(testParty)).points, 0);
      assert.isTrue(await setMilestoneMarked(milestone, true, { party: testParty }));
      assert.isTrue(statusOf(milestone.id, testParty).completed);
      assert.strictEqual(getMilestoneProgress(getMilestoneState(testParty)).points, 1);
      assert.isTrue(await setMilestoneMarked(milestone, false, { party: testParty }));
      assert.isFalse(statusOf(milestone.id, testParty).completed);
    });

    it("is earned by applying a linked outcome and lost when it is removed, unless marked manually", async () => {
      const entry = entryIndex.get(TEST_MILESTONE_ENTRY_IDS.wateryImpasse);
      await applyEntry(entry, { party: testParty });
      assert.isTrue(statusOf(TEST_MILESTONE_IDS.linked, testParty).completed);
      await setMilestoneMarked(milestoneIndex.get(TEST_MILESTONE_IDS.linked), true, { party: testParty });
      await removeEntry(entry, { party: testParty });
      assert.isTrue(statusOf(TEST_MILESTONE_IDS.linked, testParty).completed, "the manual mark keeps it");
      await setMilestoneMarked(milestoneIndex.get(TEST_MILESTONE_IDS.linked), false, { party: testParty });
      assert.isFalse(statusOf(TEST_MILESTONE_IDS.linked, testParty).completed);
    });

    it("is no longer possible once a milestone it excludes is earned", async () => {
      await setMilestoneMarked(milestoneIndex.get(TEST_MILESTONE_IDS.sylvariaRoute), true, { party: testParty });
      assert.strictEqual(statusOf(TEST_MILESTONE_IDS.krynRoute, testParty).blocker?.milestone?.id, TEST_MILESTONE_IDS.sylvariaRoute);
    });

    it("is no longer possible once every outcome that earns it is prevented", async () => {
      const abandon = entryIndex.get(TEST_MILESTONE_ENTRY_IDS.abandonRedemption);
      await applyEntry(abandon, { party: testParty });
      assert.strictEqual(statusOf(TEST_MILESTONE_IDS.elsciethOrSylvaria, testParty).blocker?.entry?.id, abandon.id);
    });

    it("whispers a milestone chat card to Gamemasters when enabled", async () => {
      const original = game.settings.get(MODULE_ID, SETTINGS.milestoneChatCards);
      await game.settings.set(MODULE_ID, SETTINGS.milestoneChatCards, true);
      const existing = new Set(game.messages.keys());
      try {
        await setMilestoneMarked(milestoneIndex.get(TEST_MILESTONE_IDS.manualOnly), true, { party: testParty });
        const created = game.messages.filter(message => !existing.has(message.id));
        assert.lengthOf(created, 1);
        assert.include(created[0].content, "milestone");
        assert.include(created[0].content, `data-hash="${LEVEL_TABLE_SECTION}"`);
        assert.isNotEmpty(created[0].whisper);
        assert.isTrue(created[0].whisper.every(userId => game.users.get(userId)?.isGM));
      } finally {
        const created = game.messages.filter(message => !existing.has(message.id)).map(message => message.id);
        if ( created.length ) await ChatMessage.implementation.deleteDocuments(created);
        await game.settings.set(MODULE_ID, SETTINGS.milestoneChatCards, original);
      }
    });
  });

  describe("Darius journal index", () => {
    /** @returns {JournalEntryPage[]} */
    const indexPages = () => game.journal.get(DARIUS_JOURNAL_ID)?.pages
      .filter(page => page.getFlag(MODULE_ID, FLAGS.dariusIndex)) ?? [];
    let originallyEnabled;

    before(function() {
      if ( !game.journal.get(DARIUS_JOURNAL_ID) ) this.skip();
      originallyEnabled = game.settings.get(MODULE_ID, SETTINGS.dariusJournalIndex);
    });

    after(async () => {
      if ( originallyEnabled !== undefined ) await syncDariusJournalIndex(originallyEnabled);
    });

    it("creates one GM-only page at the top of the journal, and does not duplicate it", async () => {
      await syncDariusJournalIndex(true);
      await syncDariusJournalIndex(true);
      const pages = indexPages();
      assert.lengthOf(pages, 1);
      const [index] = pages;
      assert.strictEqual(index.id, DARIUS_INDEX_PAGE_ID);
      assert.strictEqual(index.sort, Math.min(...index.parent.pages.map(page => page.sort)));
      assert.strictEqual(index.ownership.default, CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE);
      for ( const pageId of DARIUS_PAGE_LOCATIONS.keys() ) {
        if ( index.parent.pages.has(pageId) ) assert.include(index.text.content, `JournalEntryPage.${pageId}]`, pageId);
      }
    });

    it("links each location to its section", async () => {
      await syncDariusJournalIndex(true);
      const [index] = indexPages();
      for ( const locations of DARIUS_PAGE_LOCATIONS.values() ) {
        for ( const { journalId, pageId, anchor } of locations ) {
          assert.include(index.text.content, `@UUID[JournalEntry.${journalId}.JournalEntryPage.${pageId}#${anchor}]`);
        }
      }
    });

    it("deletes the page when turned off", async () => {
      await syncDariusJournalIndex(true);
      await syncDariusJournalIndex(false);
      assert.lengthOf(indexPages(), 0);
    });
  });
}
