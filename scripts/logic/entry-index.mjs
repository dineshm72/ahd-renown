/**
 * Compare two approval delta maps for equality, ignoring key order.
 * @param {Record<string, number>} first
 * @param {Record<string, number>} second
 * @returns {boolean}
 */
export function approvalEquals(first, second) {
  const firstKeys = Object.keys(first);
  if ( firstKeys.length !== Object.keys(second).length ) return false;
  return firstKeys.every(key => Object.hasOwn(second, key) && (first[key] === second[key]));
}

/**
 * Convert an entry's approval deltas into dnd5e Renown item modifiers.
 * @param {Record<string, number>} approval                 Deltas keyed by AHD NPC id.
 * @param {ReadonlyMap<string, {identifier: string}>} factionsByKey
 * @returns {{faction: string, value: number}[]}
 */
export function toRenownModifiers(approval, factionsByKey) {
  return Object.entries(approval).map(([npcKey, value]) => {
    const faction = factionsByKey.get(npcKey);
    if ( !faction ) throw new Error(`No faction is defined for AHD NPC "${npcKey}".`);
    return { faction: faction.identifier, value };
  });
}

/**
 * Name the quests or rooms a set of entries belongs to, e.g. "Reverie's End" for any of its outcomes, using the part
 * of each entry name before its first ": ". Each title is listed once, in the given order.
 * @param {object[]} entries
 * @returns {string[]}
 */
export function sourceTitles(entries) {
  return Array.from(new Set(entries.map(entry => entry.name.split(": ")[0])));
}

/**
 * The distinguishing part of a variant's name: its trailing parenthetical, e.g. "Discovered by the Fey" for
 * "Destroy Something Beautiful: Kill the Bramblefly (Discovered by the Fey)".
 * @param {object} entry
 * @returns {string|null}
 */
export function variantLabel(entry) {
  return entry.name.match(/\(([^()]+)\)$/)?.[1] ?? null;
}

/**
 * Lookup structure over the static renown entries.
 */
export class EntryIndex {
  /** @type {Map<string, object>} */
  #byId = new Map();

  /** Primary (non-variant) entries per page. @type {Map<string, object[]>} */
  #byPage = new Map();

  /** Every entry shown for a primary entry's button (the entry and its variants), in data order. @type {Map<string, object[]>} */
  #groups = new Map();

  /** Entries with no AHD button, with where to show them, per page. @type {Map<string, {entry: object, placement: object}[]>} */
  #placements = new Map();

  /** Pairwise exclusions in both directions. @type {Map<string, Set<string>>} */
  #excludes = new Map();

  /** Members of each exclusive group, in data order. @type {Map<string, object[]>} */
  #exclusiveGroups = new Map();

  /**
   * @param {ReadonlyArray<object>} entries
   */
  constructor(entries) {
    for ( const entry of entries ) {
      if ( this.#byId.has(entry.id) ) throw new Error(`Duplicate renown entry id "${entry.id}".`);
      this.#byId.set(entry.id, entry);
      for ( const group of entry.exclusive ) {
        const members = this.#exclusiveGroups.get(group) ?? [];
        members.push(entry);
        this.#exclusiveGroups.set(group, members);
      }
      for ( const placement of entry.placements ?? [] ) {
        const pagePlacements = this.#placements.get(placement.pageId) ?? [];
        pagePlacements.push({ entry, placement });
        this.#placements.set(placement.pageId, pagePlacements);
      }
      if ( entry.variantOf || (entry.ordinal === null) ) continue;
      const pageEntries = this.#byPage.get(entry.pageId) ?? [];
      pageEntries.push(entry);
      this.#byPage.set(entry.pageId, pageEntries);
    }
    for ( const pageEntries of this.#byPage.values() ) pageEntries.sort((a, b) => a.ordinal - b.ordinal);
    for ( const entry of entries ) {
      const primaryId = entry.variantOf ?? entry.id;
      if ( !this.#byId.has(primaryId) ) throw new Error(`Variant "${entry.id}" refers to unknown entry "${primaryId}".`);
      const group = this.#groups.get(primaryId) ?? [];
      group.push(entry);
      this.#groups.set(primaryId, group);
      for ( const otherId of [...(entry.excludes ?? []), ...(entry.implies ?? []), ...(entry.requires ?? [])] ) {
        if ( !this.#byId.has(otherId) ) throw new Error(`Entry "${entry.id}" refers to unknown entry "${otherId}".`);
      }
      for ( const otherId of entry.excludes ?? [] ) {
        this.#addExclusion(entry.id, otherId);
        this.#addExclusion(otherId, entry.id);
      }
    }
  }

  /* -------------------------------------------- */

  /**
   * Record that one entry cannot be applied while another is.
   * @param {string} entryId
   * @param {string} otherId
   */
  #addExclusion(entryId, otherId) {
    const excluded = this.#excludes.get(entryId) ?? new Set();
    excluded.add(otherId);
    this.#excludes.set(entryId, excluded);
  }

  /* -------------------------------------------- */

  /**
   * The entries offered for a primary entry's approval button: the entry itself plus any variants, in data order.
   * @param {object} entry  A primary entry.
   * @returns {object[]}
   */
  withVariants(entry) {
    return this.#groups.get(entry.id) ?? [entry];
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
   * Entries that have no AHD approval button but are shown on a page, with where to show them.
   * @param {string} pageId
   * @returns {{entry: object, placement: {pageId: string, heading: string, after: number}}[]}
   */
  placementsForPage(pageId) {
    return this.#placements.get(pageId) ?? [];
  }

  /* -------------------------------------------- */

  /**
   * Entries applied automatically alongside an entry.
   * @param {object} entry
   * @returns {object[]}
   */
  impliedBy(entry) {
    return (entry.implies ?? []).map(id => this.#byId.get(id));
  }

  /* -------------------------------------------- */

  /**
   * Members of an exclusive group, in data order.
   * @param {string} group
   * @returns {object[]}
   */
  exclusiveGroup(group) {
    return this.#exclusiveGroups.get(group) ?? [];
  }

  /* -------------------------------------------- */

  /**
   * Primary entries on a journal page (one per approval button), in document order.
   * @param {string} pageId
   * @returns {object[]}
   */
  forPage(pageId) {
    return this.#byPage.get(pageId) ?? [];
  }

  /* -------------------------------------------- */

  /**
   * Match the approval markers rendered on a page to entries, preserving document order.
   *
   * Each marker matches the next entry on the page (after the previous match) with identical approval values.
   * When the page is unchanged this is a one-to-one positional match. If an AHD update inserts, removes, or
   * changes a marker, the unaffected markers still match their entries in order, and entries with identical
   * values (which can mean different outcomes) are never swapped. Markers that cannot be matched map to null.
   * @param {string} pageId
   * @param {Record<string, number>[]} markers  Approval values of each rendered marker, in document order.
   * @returns {(object|null)[]}
   */
  matchMarkers(pageId, markers) {
    const pageEntries = this.forPage(pageId);
    let nextIndex = 0;
    return markers.map(approval => {
      const offset = pageEntries.slice(nextIndex).findIndex(entry => approvalEquals(entry.approval, approval));
      if ( offset < 0 ) return null;
      const entry = pageEntries[nextIndex + offset];
      nextIndex += offset + 1;
      return entry;
    });
  }

  /* -------------------------------------------- */

  /**
   * Find an applied entry that prevents the given entry: one that is mutually exclusive with it, or, if none of the
   * entries it requires is applied and every one of them is prevented, the entry that prevents the first of them.
   * @param {object} entry
   * @param {ReadonlySet<string>|Iterable<string>} appliedIds  Ids of entries currently applied.
   * @returns {object|null}
   */
  findBlocker(entry, appliedIds) {
    return this.#findBlocker(entry, new Set(appliedIds), new Set());
  }

  /* -------------------------------------------- */

  /**
   * @param {object} entry
   * @param {ReadonlySet<string>} applied
   * @param {Set<string>} visiting  Entries whose requirements are being checked, to stop on circular requirements.
   * @returns {object|null}
   */
  #findBlocker(entry, applied, visiting) {
    const groups = new Set(entry.exclusive);
    const excluded = this.#excludes.get(entry.id) ?? new Set();
    for ( const id of applied ) {
      if ( id === entry.id ) continue;
      const other = this.#byId.get(id);
      if ( !other ) continue;
      if ( excluded.has(id) || other.exclusive.some(group => groups.has(group)) ) return other;
    }
    const required = this.requirementsOf(entry);
    if ( !required.length || required.some(other => applied.has(other.id)) || visiting.has(entry.id) ) return null;
    visiting.add(entry.id);
    try {
      let firstBlocker = null;
      for ( const other of required ) {
        const blocker = this.#findBlocker(other, applied, visiting);
        if ( !blocker ) return null;
        firstBlocker ??= blocker;
      }
      return firstBlocker;
    } finally {
      visiting.delete(entry.id);
    }
  }

  /* -------------------------------------------- */

  /**
   * Entries of which at least one must be applied before the given entry can be.
   * @param {object} entry
   * @returns {object[]}
   */
  requirementsOf(entry) {
    return (entry.requires ?? []).map(id => this.#byId.get(id));
  }

  /* -------------------------------------------- */

  /**
   * The entries the given entry requires, if none of them is applied yet; otherwise an empty array.
   * @param {object} entry
   * @param {ReadonlySet<string>|Iterable<string>} appliedIds  Ids of entries currently applied.
   * @returns {object[]}
   */
  findUnmetRequirements(entry, appliedIds) {
    const required = this.requirementsOf(entry);
    if ( !required.length ) return [];
    const applied = new Set(appliedIds);
    return required.some(other => applied.has(other.id)) ? [] : required;
  }
}
