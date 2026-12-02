import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ENTRIES } from "../../scripts/data/entries.mjs";
import {
  LEVEL_THRESHOLDS, MILESTONE_PAGE, MILESTONE_PAGE_UUID, MILESTONES, STARTING_LEVEL
} from "../../scripts/data/milestones.mjs";
import { MilestoneIndex } from "../../scripts/logic/milestones.mjs";

/** Foundry document ids are 16 alphanumeric characters. */
const DOCUMENT_ID_PATTERN = /^[a-zA-Z0-9]{16}$/;

/** AHD lists 30 milestones. */
const MILESTONE_COUNT = 30;

/**
 * AHD has 34 "earns the party a Milestone Point" paragraphs: one per milestone, plus a second page for 15 (R13), 17,
 * 19 and 20.
 */
const AWARD_PARAGRAPH_COUNT = 34;

/** The highest level AHD's level table reaches. */
const MAX_LEVEL = 10;

/** Foundry table-of-contents slugs: lowercase words joined by hyphens, with an optional `$n` repeat suffix. */
const SECTION_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*(\$\d+)?$/;

describe("milestone data", () => {
  it("numbers AHD's 30 milestones from 1 without gaps", () => {
    assert.equal(MILESTONES.length, MILESTONE_COUNT);
    assert.deepEqual(MILESTONES.map(milestone => milestone.number), MILESTONES.map((_, index) => index + 1));
  });

  it("has unique ids and names", () => {
    assert.equal(new Set(MILESTONES.map(milestone => milestone.id)).size, MILESTONES.length);
    assert.equal(new Set(MILESTONES.map(milestone => milestone.name)).size, MILESTONES.length);
  });

  it("places a button at every award paragraph, once each", () => {
    const locations = MILESTONES.flatMap(milestone => milestone.locations);
    assert.equal(locations.length, AWARD_PARAGRAPH_COUNT);
    const keys = locations.map(({ journalId, pageId, index }) => `${journalId}.${pageId}#${index}`);
    assert.equal(new Set(keys).size, keys.length);
    for ( const { journalId, pageId, index } of locations ) {
      assert.match(journalId, DOCUMENT_ID_PATTERN);
      assert.match(pageId, DOCUMENT_ID_PATTERN);
      assert.ok(Number.isInteger(index) && (index >= 0));
    }
  });

  it("links each milestone to a section of the Milestones and Advancement page", () => {
    for ( const milestone of MILESTONES ) assert.match(milestone.section, SECTION_PATTERN, milestone.id);
    assert.equal(MILESTONE_PAGE_UUID, `JournalEntry.${MILESTONE_PAGE.journalId}.JournalEntryPage.${MILESTONE_PAGE.pageId}`);
  });

  it("is only completed by existing outcomes, listed once", () => {
    const entryIds = new Set(ENTRIES.map(entry => entry.id));
    for ( const milestone of MILESTONES ) {
      assert.equal(new Set(milestone.completedBy).size, milestone.completedBy.length, milestone.id);
      for ( const entryId of milestone.completedBy ) assert.ok(entryIds.has(entryId), `${milestone.id} refers to unknown entry ${entryId}`);
    }
  });

  it("only infers impossibility for milestones with outcomes", () => {
    for ( const milestone of MILESTONES.filter(candidate => candidate.onlyThroughOutcomes) ) {
      assert.ok(milestone.completedBy.length > 0, milestone.id);
    }
  });

  it("lists each exclusion on one side only, never on itself", () => {
    const pairs = new Set();
    for ( const milestone of MILESTONES ) {
      for ( const otherId of milestone.excludes ?? [] ) {
        assert.notEqual(otherId, milestone.id);
        const key = [milestone.id, otherId].sort().join("|");
        assert.ok(!pairs.has(key), `${key} is listed twice`);
        pairs.add(key);
      }
    }
  });

  it("builds a valid index", () => {
    assert.doesNotThrow(() => new MilestoneIndex(MILESTONES));
  });
});

describe("level table", () => {
  it("climbs one level at a time from the starting level to level 10, with rising totals", () => {
    assert.deepEqual(LEVEL_THRESHOLDS.map(threshold => threshold.level),
      Array.from({ length: MAX_LEVEL - STARTING_LEVEL }, (_, index) => STARTING_LEVEL + index + 1));
    LEVEL_THRESHOLDS.forEach((threshold, index) => {
      if ( index ) assert.ok(threshold.total > LEVEL_THRESHOLDS[index - 1].total);
    });
  });

  it("needs no more points than there are milestones", () => {
    assert.ok(LEVEL_THRESHOLDS.at(-1).total <= MILESTONES.length);
  });
});
