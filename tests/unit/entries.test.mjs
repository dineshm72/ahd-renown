import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ENTRIES } from "../../scripts/data/entries.mjs";
import { FACTIONS_BY_KEY, REALMS } from "../../scripts/data/factions.mjs";
import { EntryIndex } from "../../scripts/logic/entry-index.mjs";

/** Foundry document ids are 16 alphanumeric characters. */
const DOCUMENT_ID_PATTERN = /^[a-zA-Z0-9]{16}$/;

describe("renown entry data", () => {
  it("has unique ids and names", () => {
    assert.equal(new Set(ENTRIES.map(entry => entry.id)).size, ENTRIES.length);
    assert.equal(new Set(ENTRIES.map(entry => entry.name)).size, ENTRIES.length);
  });

  it("uses valid journal and page ids", () => {
    for ( const entry of ENTRIES ) {
      assert.match(entry.journalId, DOCUMENT_ID_PATTERN, entry.id);
      assert.match(entry.pageId, DOCUMENT_ID_PATTERN, entry.id);
    }
  });

  it("numbers markers on each page from zero without gaps", () => {
    const ordinalsByPage = new Map();
    for ( const entry of ENTRIES.filter(candidate => !candidate.variantOf && (candidate.ordinal !== null)) ) {
      const ordinals = ordinalsByPage.get(entry.pageId) ?? [];
      ordinals.push(entry.ordinal);
      ordinalsByPage.set(entry.pageId, ordinals);
    }
    for ( const [pageId, ordinals] of ordinalsByPage ) {
      assert.deepEqual(ordinals.toSorted((a, b) => a - b), ordinals.map((_, index) => index), pageId);
    }
  });

  it("only references known NPCs with integer deltas, zero only for outcomes without an AHD button", () => {
    for ( const entry of ENTRIES ) {
      const pairs = Object.entries(entry.approval);
      assert.ok(pairs.length > 0, `${entry.id} has approval changes`);
      for ( const [npcKey, delta] of pairs ) {
        assert.ok(FACTIONS_BY_KEY.has(npcKey), `${entry.id} references unknown NPC ${npcKey}`);
        assert.ok(Number.isInteger(delta), `${entry.id} has an integer delta for ${npcKey}`);
        if ( entry.ordinal !== null ) assert.notEqual(delta, 0, `${entry.id} has a non-zero delta for ${npcKey}`);
      }
    }
  });

  it("places every outcome without an AHD button, and only those", () => {
    for ( const entry of ENTRIES ) {
      const placed = (entry.placements ?? []).length > 0;
      assert.equal(placed, entry.ordinal === null, entry.id);
      assert.ok(!(placed && entry.variantOf), `${entry.id} is not both placed and a variant`);
      for ( const placement of entry.placements ?? [] ) {
        assert.match(placement.pageId, DOCUMENT_ID_PATTERN, entry.id);
        assert.ok(placement.heading.trim().length > 0, entry.id);
        assert.ok(Number.isInteger(placement.after) && (placement.after >= 0), entry.id);
      }
    }
  });

  it("only excludes, implies, or requires other existing entries", () => {
    const ids = new Set(ENTRIES.map(entry => entry.id));
    for ( const entry of ENTRIES ) {
      for ( const otherId of [...(entry.excludes ?? []), ...(entry.implies ?? []), ...(entry.requires ?? [])] ) {
        assert.ok(ids.has(otherId), `${entry.id} refers to ${otherId}`);
        assert.notEqual(otherId, entry.id, `${entry.id} refers to itself`);
      }
      for ( const otherId of entry.implies ?? [] ) {
        assert.ok(!(entry.excludes ?? []).includes(otherId), `${entry.id} both implies and excludes ${otherId}`);
      }
      for ( const otherId of entry.requires ?? [] ) {
        assert.ok(!(entry.excludes ?? []).includes(otherId), `${entry.id} both requires and excludes ${otherId}`);
      }
    }
  });

  it("links the Feyward outcomes that depend on Reverie's End", () => {
    const index = new EntryIndex(ENTRIES);
    const reveriesEnd = index.get("reveries-end-convince-saedia-to-release-sylvaria");
    const chirnerosLove = index.get("chirneros-love-abandon-redemption");
    const materialPossessions = index.get("material-possessions-plant-the-acorn");
    const myBrothersKiller = index.get("my-brothers-killer-warn-kryn");
    assert.equal(index.findBlocker(reveriesEnd, [chirnerosLove.id])?.id, chirnerosLove.id);
    assert.equal(index.findBlocker(chirnerosLove, [reveriesEnd.id])?.id, reveriesEnd.id);
    for ( const dependent of [materialPossessions, myBrothersKiller] ) {
      assert.deepEqual(index.findUnmetRequirements(dependent, []).map(entry => entry.id).sort(),
        ENTRIES.filter(entry => entry.id.startsWith("reveries-end-")).map(entry => entry.id).sort());
      assert.deepEqual(index.findUnmetRequirements(dependent, [reveriesEnd.id]), []);
      assert.equal(index.findBlocker(dependent, [chirnerosLove.id])?.id, chirnerosLove.id);
    }
  });

  it("lets the GM remove the Red Scullion separately from the poisoning, but not after warning him", () => {
    const index = new EntryIndex(ENTRIES);
    const removed = "a-meal-to-die-for-the-red-scullion-is-removed";
    for ( const poisoning of ENTRIES.filter(entry => entry.id.startsWith("a-meal-to-die-for-poison-")) ) {
      assert.deepEqual(index.impliedBy(poisoning), []);
      assert.equal(index.findBlocker(index.get(removed), [poisoning.id]), null);
    }
    assert.equal(index.findBlocker(index.get(removed), ["a-meal-to-die-for-warn-the-red-scullion"])?.id,
      "a-meal-to-die-for-warn-the-red-scullion");
    assert.equal(index.findBlocker(index.get(removed), []), null, "can be applied on its own");
    assert.deepEqual(index.get(removed).exclusive, ["red-scullion-fate"], "a group rather than excludes, so that it is outlined");
  });

  it("makes Vaxillus' loyalty and \"Because of Your Mom\" exclusive", () => {
    const index = new EntryIndex(ENTRIES);
    assert.deepEqual(index.get("the-shadow-hunt-earned-vaxillus-loyalty").exclusive, ["vaxillus-loyalty"],
      "a group rather than excludes, so that it is outlined");
    assert.equal(index.findBlocker(index.get("the-shadow-hunt-earned-vaxillus-loyalty"),
      ["the-shadow-hunt-cracking-the-shell-accepting-a-reward"])?.id, "the-shadow-hunt-cracking-the-shell-accepting-a-reward");
  });

  it("only defines exclusive groups that contain at least two entries", () => {
    const groupSizes = new Map();
    for ( const entry of ENTRIES ) {
      for ( const group of entry.exclusive ) groupSizes.set(group, (groupSizes.get(group) ?? 0) + 1);
    }
    for ( const [group, size] of groupSizes ) assert.ok(size >= 2, `group ${group} has ${size} entry`);
  });

  it("never makes a repeatable entry mutually exclusive", () => {
    for ( const entry of ENTRIES.filter(candidate => candidate.repeatable) ) {
      assert.deepEqual(entry.exclusive, [], entry.id);
    }
  });

  it("assigns every entry a known realm and a valid anchor", () => {
    for ( const entry of ENTRIES ) {
      assert.ok(entry.realm in REALMS, entry.id);
      if ( entry.anchor !== null ) {
        assert.ok((entry.anchor.length > 0) && !/[\s"'\]]/.test(entry.anchor), `${entry.id} anchor ${entry.anchor}`);
      }
    }
  });

  it("attaches variants to an existing entry on the same button and in the same exclusive group", () => {
    const byId = new Map(ENTRIES.map(entry => [entry.id, entry]));
    for ( const variant of ENTRIES.filter(entry => entry.variantOf) ) {
      const primary = byId.get(variant.variantOf);
      assert.ok(primary && !primary.variantOf, `${variant.id} refers to a primary entry`);
      assert.equal(variant.pageId, primary.pageId, variant.id);
      assert.equal(variant.ordinal, primary.ordinal, variant.id);
      assert.ok(variant.exclusive.some(group => primary.exclusive.includes(group)), `${variant.id} excludes its primary`);
    }
  });

  it("is frozen", () => {
    assert.ok(Object.isFrozen(ENTRIES));
    assert.ok(Object.isFrozen(ENTRIES[0].approval));
  });
});
