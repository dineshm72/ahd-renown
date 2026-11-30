import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { FACTIONS, REALMS } from "../../scripts/data/factions.mjs";
import { compareApprovalToRenown } from "../../scripts/logic/approval-sync.mjs";
import { buildFactionRanks, clampApproval, tierFor, TIERS } from "../../scripts/logic/tiers.mjs";

/** Copy of AHD's own tier table (house-divided-compiled.mjs), used as the reference implementation. */
const AHD_TIERS = [[-7, "Despised"], [-4, "Scorned"], [-1, "Unfriendly"], [0, "Neutral"], [3, "Friendly"], [6, "Loyal"],
  [10, "Devoted"]];

/**
 * AHD's tier calculation, reproduced for comparison.
 * @param {number} value
 * @returns {string}
 */
function ahdTier(value) {
  const clamped = Math.min(10, Math.max(-10, value));
  return AHD_TIERS.find(tier => clamped <= tier[0])[1];
}

/**
 * Approximation of Foundry's `String#slugify({strict: true})` sufficient for the faction names used here.
 * @param {string} name
 * @returns {string}
 */
function slugifyStrict(name) {
  return name.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-");
}

describe("tiers", () => {
  it("match AHD's tier calculation for every value in and beyond range", () => {
    for ( let value = -15; value <= 15; value++ ) assert.equal(tierFor(value), ahdTier(value), String(value));
  });

  it("cover the approval range without gaps or overlaps", () => {
    for ( let index = 1; index < TIERS.length; index++ ) {
      assert.equal(TIERS[index].min, TIERS[index - 1].max + 1, TIERS[index].label);
    }
  });

  it("use valid 16-character rank ids", () => {
    for ( const tier of TIERS ) assert.match(tier.rankId, /^[a-zA-Z0-9]{16}$/);
    assert.equal(Object.keys(buildFactionRanks()).length, TIERS.length);
  });

  it("clamps non-finite values to zero", () => {
    assert.equal(clampApproval(Number.NaN), 0);
    assert.equal(clampApproval(undefined), 0);
  });
});

describe("factions", () => {
  it("derive their dnd5e identifier from their name", () => {
    for ( const faction of FACTIONS ) assert.equal(slugifyStrict(faction.name), faction.identifier, faction.key);
  });

  it("have unique keys and identifiers, and known realms", () => {
    assert.equal(new Set(FACTIONS.map(faction => faction.key)).size, FACTIONS.length);
    assert.equal(new Set(FACTIONS.map(faction => faction.identifier)).size, FACTIONS.length);
    for ( const faction of FACTIONS ) {
      assert.ok(faction.realms.length > 0, faction.key);
      for ( const realm of faction.realms ) assert.ok(realm in REALMS, `${faction.key}: ${realm}`);
    }
  });
});

describe("manor ordering", () => {
  it("lists only known factions, Usk first in every manor, without duplicates", () => {
    const keys = new Set(FACTIONS.map(faction => faction.key));
    for ( const realm of Object.values(REALMS) ) {
      assert.equal(realm.factionOrder[0], "usk", realm.key);
      assert.equal(new Set(realm.factionOrder).size, realm.factionOrder.length, realm.key);
      for ( const key of realm.factionOrder ) assert.ok(keys.has(key), `${realm.key}: ${key}`);
    }
  });

  it("only defines realm portraits for manors the faction appears in", () => {
    for ( const faction of FACTIONS ) {
      for ( const realm of Object.keys(faction.realmPortraits) ) {
        assert.ok(faction.realms.includes(realm), `${faction.key}: ${realm}`);
        assert.ok(faction.npcActorIds.includes(faction.realmPortraits[realm].actorId), `${faction.key}: ${realm} actor`);
      }
      assert.ok(faction.biographyPageIds.length > 0, faction.key);
    }
  });

  it("puts Usk in all three manors and Tymnas in Shadeward and Feyward", () => {
    const realmsOf = key => FACTIONS.find(faction => faction.key === key).realms;
    assert.deepEqual(realmsOf("usk"), ["ruined", "shadeward", "feyward"]);
    assert.deepEqual(realmsOf("tymnas"), ["shadeward", "feyward"]);
  });
});

describe("compareApprovalToRenown", () => {
  it("matches equal values", () => {
    assert.deepEqual(compareApprovalToRenown(5, 5), { approval: 5, renown: 5, renownTier: "Loyal", matches: true, saturated: false });
  });

  it("treats values beyond the cap as matching the cap", () => {
    assert.equal(compareApprovalToRenown(14, 12).matches, true);
  });

  it("flags differences and whether a cap may explain them", () => {
    const unsaturated = compareApprovalToRenown(2, 5);
    assert.equal(unsaturated.matches, false);
    assert.equal(unsaturated.saturated, false);
    const saturated = compareApprovalToRenown(5, 10);
    assert.equal(saturated.matches, false);
    assert.equal(saturated.saturated, true);
  });

  it("treats missing values as zero", () => {
    assert.equal(compareApprovalToRenown(undefined, undefined).matches, true);
  });
});
