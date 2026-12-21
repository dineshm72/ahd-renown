/** AHD's "The Journal of Lord Darius Corvinarus": pages of Darius' writing the party can find around the estate. */
export const DARIUS_JOURNAL_ID = "RhllE2L6PEe9jLh6";

/** AHD journals containing the places Darius' pages are found. Adventure import preserves these IDs. */
const RUINED_MANOR_JOURNAL_ID = "LN4SCKh6mrBB5fCB";
const SHADEWARD_MANOR_JOURNAL_ID = "5Azod2nX7loZuseo";
const PLANAR_SANCTUM_LOCATIONS_JOURNAL_ID = "qokqJHkJY1uv6PoD";

/**
 * @typedef {object} DariusPageLocation
 * @property {string} journalId  AHD journal containing the room or area.
 * @property {string} pageId     The room's or area's page.
 * @property {string} anchor     Table-of-contents slug of the section describing the find, as Foundry computes it.
 */

/** Sections of AHD's room pages where Darius' pages are found. */
const LOCATIONS = Object.freeze({
  libraryReadingTable: { journalId: RUINED_MANOR_JOURNAL_ID, pageId: "soZoOChqyxbwDfLh", anchor: "checking-the-reading-table" },
  galleryCases: { journalId: RUINED_MANOR_JOURNAL_ID, pageId: "1Bo1vfxHbLg8AAzw", anchor: "in-and-under-the-cases" },
  loungeFireplace: { journalId: RUINED_MANOR_JOURNAL_ID, pageId: "qr3PyeyxrEIEh4P2", anchor: "the-fireplace" },
  yellowRoomWardrobe: { journalId: RUINED_MANOR_JOURNAL_ID, pageId: "q36GQVwjaBVBfeij", anchor: "wardrobe" },
  masterBedroomDesk: { journalId: RUINED_MANOR_JOURNAL_ID, pageId: "bN8UThZWXJ04ndwk", anchor: "on-the-desk" },
  cloakroomLostAndFound: { journalId: SHADEWARD_MANOR_JOURNAL_ID, pageId: "ZsVLYph9SFSjhpCo", anchor: "lost-and-found" },
  librariumTomes: {
    journalId: PLANAR_SANCTUM_LOCATIONS_JOURNAL_ID, pageId: "Qn2CPMZEmdWXVmFA", anchor: "investigating-the-tomes"
  }
});

/**
 * Where each page of Darius' journal is found, keyed by the page's id in that journal. Taken from the room pages
 * that link to each page as a find; pages that are only mentioned elsewhere (in quests, or by other pages) are not
 * locations. Loss, Failure and Greed are orphaned: nothing in the adventure links to them or says where they are
 * found, so they have no locations and the GM has to place them. The journal's GM-facing pages ("A Note to GMs" and
 * "Darius' Arcane Research") are not listed.
 * @type {ReadonlyMap<string, ReadonlyArray<Readonly<DariusPageLocation>>>}
 */
export const DARIUS_PAGE_LOCATIONS = new Map(Object.entries({
  COygy3SGDGKqgyQH: [LOCATIONS.yellowRoomWardrobe],        // Letter to Kryn
  TLUoZ2MReI8RzkEj: [LOCATIONS.masterBedroomDesk],         // Letter to Usk, the Faithful
  cfJq0jMhEiweKC2m: [LOCATIONS.loungeFireplace],           // Disinheritance
  PeIL3j61bvT2JkYY: [LOCATIONS.masterBedroomDesk],         // Assorted Notes
  "4eXFvTe08XJkAWEN": [],                                   // Loss
  "39SRWnW4YJ1mJOHG": [],                                   // Failure
  jz6oyZ45hxw5FRFZ: [LOCATIONS.yellowRoomWardrobe],        // Suspicions
  mXGpNkaneD8eJRZ5: [LOCATIONS.libraryReadingTable],       // Letter to Elscieth
  "9JuGnv0905WGAvnw": [],                                   // Greed
  O54vcPHZMzHXgZWm: [LOCATIONS.masterBedroomDesk],         // Letter of Inheritance
  hiHnb3z8JkPlEhhB: [LOCATIONS.yellowRoomWardrobe],        // A Letter of Inheritance
  XJ4sG3rkIdqlqUDt: [LOCATIONS.masterBedroomDesk],         // Visibility
  sLPhKQVwmz0VxPCv: [LOCATIONS.cloakroomLostAndFound],     // Progress and Machinations
  GWiCxdvas91y0eEu: [LOCATIONS.galleryCases, LOCATIONS.masterBedroomDesk], // On Forging An Arcane Tether
  phY0AlsI8DFeEPuo: [LOCATIONS.masterBedroomDesk, LOCATIONS.librariumTomes], // On Planar Threading
  "30LPOSt4urlYGLWn": [LOCATIONS.masterBedroomDesk, LOCATIONS.librariumTomes], // On Planar Resonance
  APsx2JwnBGQ2zSRw: [LOCATIONS.masterBedroomDesk, LOCATIONS.librariumTomes], // On Planar Pearls
  lp7h10U7i5URsiF9: [LOCATIONS.masterBedroomDesk, LOCATIONS.librariumTomes], // On Quintessence
  PYJlgVAvVhITAopU: [LOCATIONS.masterBedroomDesk, LOCATIONS.librariumTomes], // On The Weight of Time
  TLUsz3iUBFIzIoaw: [LOCATIONS.masterBedroomDesk, LOCATIONS.librariumTomes], // On Planar Accretion
  K99rj77f9GGUnMmI: [LOCATIONS.masterBedroomDesk, LOCATIONS.librariumTomes], // On Tethered Planes
  vPWer0O82Cj0D5do: [LOCATIONS.masterBedroomDesk, LOCATIONS.librariumTomes]  // On Accretion Sites
}));
