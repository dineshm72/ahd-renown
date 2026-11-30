import { deepFreeze } from "./entries.mjs";

/**
 * AHD journal pages containing approval outcomes, keyed by a readable name.
 * @type {Readonly<Record<string, string>>}
 */
export const PAGES = deepFreeze({
  // The Ruined Manor
  r04Library: "soZoOChqyxbwDfLh",
  r14DanceHall: "WdWkhlKZVKrE7qs5",
  r15bCloakroom: "24cw6QH3tw5hrCOs",
  r35RustingGreenhouse: "7sc6B9vQ2ClXjgnS",
  r38GreatTree: "JezR262gGav5xh6t",
  wightPatrol: "UABNLlUeQ63FhlnD",
  occupied: "8UNfZQarhJg9llja",
  desperateEscape: "tfp0I9VUbtICy5xY",
  inAMirrorDarkly: "gZcmW4fALCF3iwkH",
  theDescendant: "OGC18Svpu60HT8zQ",

  // The Shadeward Manor
  s14DiningHall: "1dClw8TQYJAPuvGi",
  s16Parlor: "JmPjF9bwmjqgjvIP",
  s28aSculptorsRefuge: "ghf19ISNNmwmvng3",
  s30Solarium: "3eaYdpp62n6hY2JY",
  meetingTymnas: "2lPKQjSYa6V7sWwO",
  meetingVaxillus: "6nhldnQufRZFO6R8",
  meetingVivesna: "QSQbwrl9AiI8CmcB",
  shadeUsksIntroduction: "zdq5Q3JuOatSJcWq",
  eruditePassage: "NxPNP0H1U6M0yRqp",
  theShiftlessDead: "3KyagCw1Wuw83itW",
  aMacabreSoiree: "Q5ML0pgGYPyQa3zg",
  lyranthsMasterpiece: "g5v5OSDpCfd3I1Ku",
  severance: "zQxjtTe64pDvdGrI",
  keepersCrescent: "eOsuAgxEzsRVmyAg",
  homeSweetHome: "NtaWniCfrRJ2806l",
  thatBastardSon: "lRG0gOguAZCbKZzZ",
  theShadowHunt: "vTy3pbvT9rXbvC82",
  destroySomethingBeautiful: "gk0LADbuSUquBhKl",
  widowmaker: "UPEYpvmHfXqfOJEX",
  trimmingTheWill: "ogTkXNCVctvmUp2t",
  sororicide: "L1YXWE3eswx8YDDp",
  patricide: "BFtVhqxIqqQSZPU2",

  // The Feyward Manor
  f24OvergrownSuite: "AX0KTyW8xMlYiysD",
  meetingChirneros: "DCZ7EE1qpVaweoPW",
  feyUsksIntroduction: "oXEijSlp4NluWWdT",
  fowlPlay: "eTK5Btcz4zbUBooA",
  wateryImpasse: "3cQ2Q8C3DyucQmhb",
  overstayedWelcome: "cOhDmPNxfDcpKMmg",
  aSpritelyStew: "o3U63yPs3hTzTSux",
  aMealToDieFor: "06korcrbV4pOyn4g",
  chirnerosLove: "RDt48DcdLD9cqDOo",
  reveriesEnd: "96c5HpUZiBTOatFO",
  ourRevelNowIsEnded: "90H60cSix9ma9Sgk",
  myBrothersKiller: "yEahhspi0pne1ZGS",
  materialPossessions: "HK5dhhPNIaF96Lta"
});

/**
 * The order in which each NPC's approval outcomes are listed, per manor, as keys of PAGES. Outcomes on the same
 * page keep their order in ENTRIES.
 *
 * Each list starts with rooms, whose outcomes can happen whenever the party explores, then follows the story in a sensible practical order:
 * introductions and early quests first, and quests that conclude an NPC's storyline last. NPCs have separate
 * lists with different orders because the same quests fall at different points in their different storylines.
 * @type {Readonly<Record<string, Readonly<Record<string, string[]>>>>}
 */
export const STORY_ORDER = deepFreeze({
  usk: {
    shadeward: ["shadeUsksIntroduction", "theShiftlessDead", "aMacabreSoiree"],
    feyward: [
      "feyUsksIntroduction", "fowlPlay", "wateryImpasse", "overstayedWelcome", "aMealToDieFor", "chirnerosLove",
      "ourRevelNowIsEnded"
    ]
  },
  byscilla: {
    ruined: [
      "r04Library", "r14DanceHall", "r15bCloakroom", "r35RustingGreenhouse", "r38GreatTree", "wightPatrol", "occupied",
      "desperateEscape", "inAMirrorDarkly", "theDescendant"
    ],
    shadeward: ["sororicide"]
  },
  kryn: {
    shadeward: [
      "s14DiningHall", "theShiftlessDead", "theShadowHunt", "eruditePassage", "lyranthsMasterpiece", "severance",
      "homeSweetHome", "thatBastardSon", "widowmaker", "trimmingTheWill", "sororicide", "patricide"
    ],
    feyward: ["myBrothersKiller"]
  },
  lyranth: {
    shadeward: ["s28aSculptorsRefuge", "lyranthsMasterpiece", "severance"]
  },
  tymnas: {
    shadeward: [
      "meetingTymnas", "keepersCrescent", "theShiftlessDead", "lyranthsMasterpiece", "severance", "homeSweetHome"
    ]
  },
  vaxillus: {
    shadeward: [
      "s16Parlor", "s14DiningHall", "meetingVaxillus", "aMacabreSoiree", "lyranthsMasterpiece", "severance",
      "theShadowHunt", "destroySomethingBeautiful", "thatBastardSon", "widowmaker", "trimmingTheWill"
    ],
    feyward: ["myBrothersKiller"]
  },
  vivesna: {
    shadeward: [
      "s14DiningHall", "s16Parlor", "s30Solarium", "meetingVivesna", "meetingVaxillus", "theShiftlessDead",
      "aMacabreSoiree", "lyranthsMasterpiece", "severance", "theShadowHunt", "thatBastardSon", "widowmaker",
      "trimmingTheWill", "patricide"
    ],
    feyward: ["myBrothersKiller"]
  },
  vostolas: {
    shadeward: ["s30Solarium", "eruditePassage"]
  },
  chirneros: {
    shadeward: ["destroySomethingBeautiful", "sororicide"],
    feyward: [
      "meetingChirneros", "aSpritelyStew", "aMealToDieFor", "chirnerosLove", "reveriesEnd", "ourRevelNowIsEnded"
    ]
  },
  saedia: {
    shadeward: ["destroySomethingBeautiful", "sororicide"],
    feyward: [
      "f24OvergrownSuite", "meetingChirneros", "fowlPlay", "wateryImpasse", "overstayedWelcome", "aSpritelyStew",
      "aMealToDieFor", "chirnerosLove", "reveriesEnd", "ourRevelNowIsEnded", "materialPossessions"
    ]
  },
  elscieth: {
    shadeward: ["sororicide"],
    feyward: [
      "aMealToDieFor", "chirnerosLove", "reveriesEnd", "ourRevelNowIsEnded", "myBrothersKiller", "materialPossessions"
    ]
  },
  sprites: {
    shadeward: ["destroySomethingBeautiful"],
    feyward: ["aMealToDieFor", "aSpritelyStew", "chirnerosLove", "reveriesEnd"]
  }
});
