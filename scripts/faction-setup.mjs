import { AHD_BIOGRAPHY_JOURNAL_ID, FLAGS, MODULE_ID, ROOT_FOLDER_KEY } from "./constants.mjs";
import { ENTRIES } from "./data/entries.mjs";
import { FACTIONS, REALMS } from "./data/factions.mjs";
import { buildFactionDescription } from "./logic/faction-description.mjs";
import { buildFactionRanks } from "./logic/tiers.mjs";

/** Folder sorting mode that orders contents by their `sort` value. */
const MANUAL_SORTING = "m";

/** Gap between consecutive `sort` values, matching Foundry's own spacing. */
const SORT_STEP = CONST.SORT_INTEGER_DENSITY;

/**
 * Whether an actor is a Faction actor this module manages for the given faction.
 * @param {Actor} actor
 * @param {object} definition
 * @returns {boolean}
 */
function isManagedFaction(actor, definition) {
  return (actor.type === "faction") && (actor.getFlag(MODULE_ID, FLAGS.factionKey) === definition.key);
}

/* -------------------------------------------- */

/**
 * Find the world Faction actor this module manages for a faction in a given realm.
 * @param {object} definition
 * @param {string} realm
 * @returns {Actor|undefined}
 */
export function findFactionActor(definition, realm) {
  return game.actors.find(actor => isManagedFaction(actor, definition)
    && (actor.getFlag(MODULE_ID, FLAGS.realm) === realm));
}

/* -------------------------------------------- */

/**
 * Find a managed Faction actor created before factions were tracked per realm (no realm flag).
 * @param {object} definition
 * @returns {Actor|undefined}
 */
function findLegacyFactionActor(definition) {
  return game.actors.find(actor => isManagedFaction(actor, definition) && !actor.getFlag(MODULE_ID, FLAGS.realm));
}

/* -------------------------------------------- */

/**
 * Count how many of the expected Faction actors exist in the world. Reads the world's actors once, since the module's
 * status checks call this on every journal and sheet render.
 * @returns {{present: number, expected: number}}
 */
export function countFactionActors() {
  const managed = new Set();
  for ( const actor of game.actors ) {
    if ( actor.type !== "faction" ) continue;
    const key = actor.getFlag(MODULE_ID, FLAGS.factionKey);
    const realm = actor.getFlag(MODULE_ID, FLAGS.realm);
    if ( key && realm ) managed.add(`${key}.${realm}`);
  }
  let present = 0;
  let expected = 0;
  for ( const definition of FACTIONS ) {
    for ( const realm of definition.realms ) {
      expected++;
      if ( managed.has(`${definition.key}.${realm}`) ) present++;
    }
  }
  return { present, expected };
}

/* -------------------------------------------- */

/**
 * Find or create an Actor folder managed by this module. Folders sort their contents manually so subfolders and
 * faction actors keep the order defined in the faction data.
 * @param {string} folderKey
 * @param {string} name
 * @param {Folder|null} parent
 * @param {number} sort      Position within the parent folder.
 * @returns {Promise<Folder>}
 */
async function ensureFolder(folderKey, name, parent, sort) {
  const existing = game.folders.find(folder => (folder.type === "Actor")
    && (folder.getFlag(MODULE_ID, FLAGS.folderKey) === folderKey));
  if ( !existing ) {
    return Folder.implementation.create({
      name,
      type: "Actor",
      folder: parent?.id ?? null,
      sorting: MANUAL_SORTING,
      sort,
      flags: { [MODULE_ID]: { [FLAGS.folderKey]: folderKey } }
    });
  }
  if ( (existing.sorting !== MANUAL_SORTING) || (existing.sort !== sort) ) {
    await existing.update({ sorting: MANUAL_SORTING, sort });
  }
  return existing;
}

/* -------------------------------------------- */

/**
 * World NPC actors that belong to a faction, located by their AHD id.
 * @param {object} definition
 * @returns {Actor[]}
 */
function findMemberActors(definition) {
  return definition.npcActorIds.map(id => game.actors.get(id)).filter(actor => actor?.system?.isCreature);
}

/* -------------------------------------------- */

/**
 * The portrait for a faction's actor in a given manor: that manor's NPC actor if one is defined, otherwise the first
 * member, falling back to the AHD module image when the actor is missing from the world.
 * @param {object} definition
 * @param {string} realm
 * @param {Actor[]} members
 * @returns {string}
 */
function getPortrait(definition, realm, members) {
  const realmPortrait = definition.realmPortraits[realm];
  if ( realmPortrait ) return game.actors.get(realmPortrait.actorId)?.img ?? realmPortrait.img;
  return members[0]?.img ?? definition.img;
}

/* -------------------------------------------- */

/**
 * Verify that dnd5e will derive the expected identifier from a faction's name. A mismatch would silently
 * disconnect every Renown item from its faction.
 * @param {object} definition
 */
function assertIdentifier(definition) {
  const derived = dnd5e.utils?.formatIdentifier?.(definition.name) ?? definition.name.slugify({ strict: true });
  if ( derived !== definition.identifier ) {
    throw new Error(`Faction "${definition.name}" derives identifier "${derived}", expected "${definition.identifier}".`);
  }
}

/* -------------------------------------------- */

/**
 * The managed description for a faction: biography link plus every journal section that changes its approval.
 * @param {object} definition
 * @returns {string}
 */
function buildDescription(definition) {
  return buildFactionDescription({
    faction: definition,
    entries: ENTRIES,
    realms: Object.values(REALMS),
    biographyUuids: definition.biographyPageIds
      .map(pageId => `JournalEntry.${AHD_BIOGRAPHY_JOURNAL_ID}.JournalEntryPage.${pageId}`),
    heading: game.i18n.localize("AHDRENOWN.Setup.ApprovalSources")
  });
}

/* -------------------------------------------- */

/**
 * Create or update the Faction actors for every AHD approval NPC, one per manor the NPC belongs to. Safe to run
 * repeatedly: actors and folders are matched by flags, renamed actors are restored to the name their identifier
 * depends on, missing NPC members are added, the description is regenerated, and portraits are only replaced if the
 * GM has not changed them.
 * @returns {Promise<{created: number, updated: number}>}
 */
export async function setupFactions() {
  if ( !game.user.isGM ) throw new Error("Only a Gamemaster can set up faction actors.");
  const root = await ensureFolder(ROOT_FOLDER_KEY, game.i18n.localize("AHDRENOWN.Setup.RootFolder"), null, 0);
  const realmFolders = {};
  for ( const [index, realm] of Object.values(REALMS).entries() ) {
    realmFolders[realm.key] = await ensureFolder(realm.key, realm.label, root, (index + 1) * SORT_STEP);
  }

  const ranks = buildFactionRanks();
  const toCreate = [];
  const toUpdate = [];
  for ( const definition of FACTIONS ) {
    assertIdentifier(definition);
    const members = findMemberActors(definition);
    const description = buildDescription(definition);
    let legacy = findLegacyFactionActor(definition);

    for ( const realm of definition.realms ) {
      const folder = realmFolders[realm].id;
      const img = getPortrait(definition, realm, members);
      const sort = (REALMS[realm].factionOrder.indexOf(definition.key) + 1) * SORT_STEP;
      let existing = findFactionActor(definition, realm);
      if ( !existing && legacy ) {
        existing = legacy;
        legacy = null;
      }

      if ( !existing ) {
        toCreate.push({
          name: definition.name,
          type: "faction",
          img,
          folder,
          sort,
          prototypeToken: { name: definition.name, texture: { src: img } },
          system: {
            description: { full: description },
            members: members.map(actor => ({ uuid: actor.uuid })),
            ranks
          },
          flags: { [MODULE_ID]: { [FLAGS.factionKey]: definition.key, [FLAGS.realm]: realm, [FLAGS.managedImg]: img } }
        });
        continue;
      }

      const memberData = existing.system.toObject().members;
      const memberUuids = new Set(memberData.map(member => member.uuid));
      for ( const actor of members ) {
        if ( !memberUuids.has(actor.uuid) ) memberData.push({ uuid: actor.uuid });
      }
      const update = {
        _id: existing.id,
        name: definition.name,
        folder,
        sort,
        "system.description.full": description,
        "system.members": memberData,
        "system.ranks": ranks,
        [`flags.${MODULE_ID}.${FLAGS.realm}`]: realm
      };
      const imageUntouched = existing.img === existing.getFlag(MODULE_ID, FLAGS.managedImg);
      if ( imageUntouched && (existing.img !== img) ) {
        Object.assign(update, {
          img,
          "prototypeToken.texture.src": img,
          [`flags.${MODULE_ID}.${FLAGS.managedImg}`]: img
        });
      }
      toUpdate.push(update);
    }
  }

  if ( toCreate.length ) await Actor.implementation.createDocuments(toCreate);
  if ( toUpdate.length ) await Actor.implementation.updateDocuments(toUpdate);
  return { created: toCreate.length, updated: toUpdate.length };
}
