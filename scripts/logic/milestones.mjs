/**
 * Milestone completion and level progress, with no Foundry dependencies.
 *
 * A milestone is complete when the party has applied any outcome in its `completedBy` list, or when a Gamemaster has
 * marked it manually. A milestone that is not complete is no longer possible when a milestone it excludes is complete,
 * or when it can only be earned through its outcomes (`completedBy` covers every way) and all of them are prevented.
 */

/**
 * Lookup structure over the static milestone data.
 */
export class MilestoneIndex {
  /** @type {Map<string, object>} */
  #byId = new Map();

  /** @type {Map<number, object>} */
  #byNumber = new Map();

  /** Milestone paragraphs per journal page, keyed by "journalId.pageId". @type {Map<string, {milestone: object, index: number}[]>} */
  #byLocation = new Map();

  /** Milestones each outcome completes. @type {Map<string, object[]>} */
  #byEntry = new Map();

  /** Pairwise exclusions in both directions. @type {Map<string, Set<string>>} */
  #excludes = new Map();

  /**
   * @param {ReadonlyArray<object>} milestones
   */
  constructor(milestones) {
    for ( const milestone of milestones ) {
      if ( this.#byId.has(milestone.id) ) throw new Error(`Duplicate milestone id "${milestone.id}".`);
      if ( this.#byNumber.has(milestone.number) ) throw new Error(`Duplicate milestone number ${milestone.number}.`);
      this.#byId.set(milestone.id, milestone);
      this.#byNumber.set(milestone.number, milestone);
      for ( const location of milestone.locations ) {
        const key = locationKey(location.journalId, location.pageId);
        const paragraphs = this.#byLocation.get(key) ?? [];
        paragraphs.push({ milestone, index: location.index });
        this.#byLocation.set(key, paragraphs);
      }
      for ( const entryId of milestone.completedBy ) {
        const completed = this.#byEntry.get(entryId) ?? [];
        completed.push(milestone);
        this.#byEntry.set(entryId, completed);
      }
    }
    for ( const paragraphs of this.#byLocation.values() ) paragraphs.sort((a, b) => a.index - b.index);
    for ( const milestone of milestones ) {
      for ( const otherId of milestone.excludes ?? [] ) {
        if ( !this.#byId.has(otherId) ) throw new Error(`Milestone "${milestone.id}" excludes unknown milestone "${otherId}".`);
        this.#addExclusion(milestone.id, otherId);
        this.#addExclusion(otherId, milestone.id);
      }
    }
  }

  /* -------------------------------------------- */

  /**
   * @param {string} milestoneId
   * @param {string} otherId
   */
  #addExclusion(milestoneId, otherId) {
    const excluded = this.#excludes.get(milestoneId) ?? new Set();
    excluded.add(otherId);
    this.#excludes.set(milestoneId, excluded);
  }

  /* -------------------------------------------- */

  /**
   * Every milestone, in number order.
   * @returns {object[]}
   */
  get all() {
    return Array.from(this.#byNumber.values()).sort((a, b) => a.number - b.number);
  }

  /* -------------------------------------------- */

  /**
   * @param {string} id
   * @returns {object|undefined}
   */
  get(id) {
    return this.#byId.get(id);
  }

  /* -------------------------------------------- */

  /**
   * @param {number} number  The milestone's number in AHD's list.
   * @returns {object|undefined}
   */
  byNumber(number) {
    return this.#byNumber.get(number);
  }

  /* -------------------------------------------- */

  /**
   * The milestones awarded on a journal page, ordered by the position of their paragraph on the page.
   * @param {string} journalId
   * @param {string} pageId
   * @returns {{milestone: object, index: number}[]}
   */
  forLocation(journalId, pageId) {
    return this.#byLocation.get(locationKey(journalId, pageId)) ?? [];
  }

  /* -------------------------------------------- */

  /**
   * The milestones an outcome completes.
   * @param {string} entryId
   * @returns {object[]}
   */
  completedByEntry(entryId) {
    return this.#byEntry.get(entryId) ?? [];
  }

  /* -------------------------------------------- */

  /**
   * Determine whether a milestone is complete, and if not, what prevents it.
   * @param {object} milestone
   * @param {object} state
   * @param {ReadonlySet<string>} state.appliedEntryIds         Ids of outcomes the party has applied.
   * @param {ReadonlySet<string>} state.manualIds               Ids of milestones marked manually.
   * @param {(entryId: string) => object|null} [state.findEntryBlocker]  The applied outcome preventing an outcome, if
   *   exclusivity is enforced. Omit to ignore everything that prevents milestones.
   * @returns {{completed: boolean, manual: boolean, linkedEntryIds: string[], blocker: ({milestone: object}|{entry: object}|null)}}
   */
  status(milestone, { appliedEntryIds, manualIds, findEntryBlocker }) {
    const manual = manualIds.has(milestone.id);
    const linkedEntryIds = milestone.completedBy.filter(entryId => appliedEntryIds.has(entryId));
    const completed = manual || (linkedEntryIds.length > 0);
    const result = { completed, manual, linkedEntryIds, blocker: null };
    if ( completed || !findEntryBlocker ) return result;
    for ( const otherId of this.#excludes.get(milestone.id) ?? [] ) {
      const other = this.#byId.get(otherId);
      if ( manualIds.has(otherId) || other.completedBy.some(entryId => appliedEntryIds.has(entryId)) ) {
        result.blocker = { milestone: other };
        return result;
      }
    }
    if ( milestone.onlyThroughOutcomes && milestone.completedBy.length ) {
      const blockers = milestone.completedBy.map(entryId => findEntryBlocker(entryId));
      if ( blockers.every(Boolean) ) result.blocker = { entry: blockers[0] };
    }
    return result;
  }

  /* -------------------------------------------- */

  /**
   * Ids of every complete milestone.
   * @param {object} state  See `status`; blockers are not needed.
   * @param {ReadonlySet<string>} state.appliedEntryIds
   * @param {ReadonlySet<string>} state.manualIds
   * @returns {Set<string>}
   */
  completedIds({ appliedEntryIds, manualIds }) {
    return new Set(this.all.filter(milestone => this.status(milestone, { appliedEntryIds, manualIds }).completed)
      .map(milestone => milestone.id));
  }
}

/* -------------------------------------------- */

/**
 * @param {string} journalId
 * @param {string} pageId
 * @returns {string}
 */
function locationKey(journalId, pageId) {
  return `${journalId}.${pageId}`;
}

/* -------------------------------------------- */

/**
 * The level a number of milestone points has reached, and what the next level needs.
 * @param {number} points
 * @param {ReadonlyArray<{level: number, total: number}>} thresholds  Cumulative points needed for each level, ascending.
 * @param {number} startingLevel  The level before any milestone points.
 * @returns {{points: number, level: number, next: ({level: number, total: number, remaining: number}|null)}}
 */
export function levelProgress(points, thresholds, startingLevel) {
  let level = startingLevel;
  for ( const threshold of thresholds ) {
    if ( points < threshold.total ) {
      return { points, level, next: { level: threshold.level, total: threshold.total, remaining: threshold.total - points } };
    }
    level = threshold.level;
  }
  return { points, level, next: null };
}
