/**
 * Manors used to group factions, in the order of AHD's NPC actor folders.
 * `factionOrder` lists the factions (by AHD NPC id) shown in that manor's folder, in display order: Usk first, then
 * the order of AHD's NPC actor folders (Shadeward's is alphabetical). An NPC listed in several manors gets one
 * Faction actor per manor; they share a name and therefore an identifier, so dnd5e pools their renown as a single
 * faction. Usk serves all three manors, and Tymnas moves from Shadeward to Feyward during the adventure.
 * @type {Readonly<Record<string, {key: string, label: string, factionOrder: string[]}>>}
 */
export const REALMS = Object.freeze({
  ruined: Object.freeze({
    key: "ruined", label: "The Ruined Manor",
    factionOrder: Object.freeze(["usk", "byscilla"])
  }),
  shadeward: Object.freeze({
    key: "shadeward", label: "The Shadeward Manor",
    factionOrder: Object.freeze(["usk", "kryn", "lyranth", "tymnas", "vaxillus", "vivesna", "vostolas"])
  }),
  feyward: Object.freeze({
    key: "feyward", label: "The Feyward Manor",
    factionOrder: Object.freeze(["usk", "chirneros", "saedia", "elscieth", "tymnas", "sprites"])
  })
});

/**
 * One faction per NPC tracked by AHD's Approval Tracker.
 *
 * - `key`: AHD's NPC id, as used in `%APPROVAL%` markers and the `house-divided.reputation` setting.
 * - `name`: the Faction actor name. dnd5e derives a faction's identifier from its name, so this must stay fixed.
 * - `identifier`: the dnd5e faction identifier used in Renown item modifiers (the slugified `name`).
 * - `realms`: derived from REALMS; the manors whose folders contain this faction, in manor order.
 * - `npcActorIds`: AHD actor ids whose actors become faction members. Adventure import preserves these IDs.
 * - `img`: fallback portrait from the AHD module, used when the NPC actor is missing from the world.
 * - `realmPortraits` (optional): per-manor portrait source, for an NPC represented by different actors in different
 *   manors: `{ [realm]: { actorId, img } }`, where `img` is the fallback if that actor is missing.
 * - `biographyPageIds`: the NPC's pages in AHD's Character Biographies journal.
 * @type {ReadonlyArray<Readonly<FactionDefinition>>}
 */
export const FACTIONS = Object.freeze([
  {
    key: "usk", name: "Usk", identifier: "usk",
    // "Usk" is the living butler of the Shadeward and Feyward Manors; "Usk (Shattered)" is the undead Ruined Manor one.
    npcActorIds: ["I8HET6eCUvhMILDP", "numGvhXBimwHEO3d"],
    img: "modules/house-divided/assets/creatures/portraits/usk.webp",
    realmPortraits: {
      ruined: { actorId: "numGvhXBimwHEO3d", img: "modules/house-divided/assets/creatures/portraits/usk-shade.webp" }
    },
    // The Shattered (Ruined), Shadowed (Shadeward), and Morning (Feyward) Butler biographies.
    biographyPageIds: ["uJ8F15Har6MVMj6a", "DgKfcMseZCzmxqg8", "3yPIFSCFMwqqONX6"]
  },
  {
    key: "byscilla", name: "Byscilla", identifier: "byscilla",
    npcActorIds: ["vvcaOaq7cKHA6cxR"],
    img: "modules/house-divided/assets/creatures/portraits/byscilla-corvinarus.webp",
    biographyPageIds: ["xbxnzgARPDPigG4e"]
  },
  {
    key: "kryn", name: "Kryn", identifier: "kryn",
    npcActorIds: ["CnaNkZZQmowYRqWS"],
    img: "modules/house-divided/assets/creatures/portraits/kryn-corvinarus.webp",
    biographyPageIds: ["TxmjQWotcshN0E21"]
  },
  {
    key: "lyranth", name: "Lyranth", identifier: "lyranth",
    npcActorIds: ["0Y1HB4Cua7nsM2wV"],
    img: "modules/house-divided/assets/creatures/portraits/lyranth.webp",
    biographyPageIds: ["5JoTaG5u80O1Ohsw"]
  },
  {
    key: "tymnas", name: "Tymnas", identifier: "tymnas",
    npcActorIds: ["HHRNpgk9VhQeuNCN"],
    img: "modules/house-divided/assets/creatures/portraits/tymnas.webp",
    biographyPageIds: ["ihU4PkZ1kW0EJZTc"]
  },
  {
    key: "vaxillus", name: "Vaxillus", identifier: "vaxillus",
    npcActorIds: ["WzeQ8waID9uqv1HZ"],
    img: "modules/house-divided/assets/creatures/portraits/vaxillus.webp",
    biographyPageIds: ["Gw3iiZla1BZ1sqdv"]
  },
  {
    key: "vivesna", name: "Vivesna", identifier: "vivesna",
    npcActorIds: ["PzJIrTDpLyWNboVH"],
    img: "modules/house-divided/assets/creatures/portraits/vivesna.webp",
    biographyPageIds: ["CHPlHOdAOkk9F3l4"]
  },
  {
    key: "vostolas", name: "Vostolas", identifier: "vostolas",
    npcActorIds: ["PqZa1Q0bYx0LvnSQ"],
    img: "modules/house-divided/assets/creatures/portraits/vostolas-2.webp",
    biographyPageIds: ["5zgB2b6vG4z8aM1a"]
  },
  {
    key: "chirneros", name: "Chirneros", identifier: "chirneros",
    npcActorIds: ["PfrU5EHMjzhKIN8p"],
    img: "modules/house-divided/assets/creatures/portraits/chirneros.webp",
    biographyPageIds: ["9Pf6tWcNRd4W760i"]
  },
  {
    key: "saedia", name: "Saedia", identifier: "saedia",
    npcActorIds: ["9ZpxboHICNZBYhQu"],
    img: "modules/house-divided/assets/creatures/portraits/saedia.webp",
    biographyPageIds: ["lUVjMazN4aeVfm9r"]
  },
  {
    key: "elscieth", name: "Elscieth", identifier: "elscieth",
    npcActorIds: ["X4yeHCCN9izB7j5Q"],
    img: "modules/house-divided/assets/creatures/portraits/elscieth-corvinarus.webp",
    biographyPageIds: ["OSoaOvATFXQ3MiU0"]
  },
  {
    key: "sprites", name: "The Sprites", identifier: "the-sprites",
    npcActorIds: ["5KzDeEDMtrrgb58B", "d9iIK7yY1Gykaq3h", "RVNmaLddSDWZm4xA"],
    img: "modules/house-divided/assets/creatures/portraits/sprites.webp",
    biographyPageIds: ["e6XKTpQcnGuIeiEv"]
  }
].map(faction => Object.freeze({
  ...faction,
  realms: Object.freeze(Object.values(REALMS).filter(realm => realm.factionOrder.includes(faction.key))
    .map(realm => realm.key)),
  npcActorIds: Object.freeze(faction.npcActorIds),
  biographyPageIds: Object.freeze(faction.biographyPageIds),
  realmPortraits: Object.freeze(Object.fromEntries(Object.entries(faction.realmPortraits ?? {})
    .map(([realm, portrait]) => [realm, Object.freeze({ ...portrait })])))
})));

/**
 * Factions keyed by AHD NPC id.
 * @type {ReadonlyMap<string, Readonly<FactionDefinition>>}
 */
export const FACTIONS_BY_KEY = new Map(FACTIONS.map(faction => [faction.key, faction]));

/**
 * @typedef {object} FactionDefinition
 * @property {string} key
 * @property {string} name
 * @property {string} identifier
 * @property {string[]} realms
 * @property {string[]} npcActorIds
 * @property {string} img
 * @property {Record<string, {actorId: string, img: string}>} [realmPortraits]
 * @property {string[]} biographyPageIds
 */
