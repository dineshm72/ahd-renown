import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  BUTTON_LAYOUTS, CHAT_CARD_MODES, EXCLUSIVE_OUTLINE_MODES, SETTING_DEFAULTS, SETTINGS
} from "../../scripts/constants.mjs";

describe("SETTING_DEFAULTS", () => {
  it("has the intended defaults", () => {
    assert.deepEqual({ ...SETTING_DEFAULTS }, {
      [SETTINGS.partyActorId]: "",
      [SETTINGS.partyChosenByGM]: false,
      [SETTINGS.injectButtons]: true,
      [SETTINGS.buttonLayout]: BUTTON_LAYOUTS.all,
      [SETTINGS.exclusiveOutline]: EXCLUSIVE_OUTLINE_MODES.factionsAndJournals,
      [SETTINGS.enforceExclusive]: true,
      [SETTINGS.chatCards]: CHAT_CARD_MODES.everyone,
      [SETTINGS.milestoneTracking]: true,
      [SETTINGS.milestoneChatCards]: true,
      [SETTINGS.dariusJournalIndex]: false
    });
  });

  it("covers every setting except the configuration menu", () => {
    const settingKeys = Object.values(SETTINGS).filter(key => key !== SETTINGS.configMenu);
    assert.deepEqual(Object.keys(SETTING_DEFAULTS).sort(), settingKeys.sort());
  });

  it("uses a valid choice for each setting with choices", () => {
    assert.ok(Object.values(BUTTON_LAYOUTS).includes(SETTING_DEFAULTS[SETTINGS.buttonLayout]));
    assert.ok(Object.values(EXCLUSIVE_OUTLINE_MODES).includes(SETTING_DEFAULTS[SETTINGS.exclusiveOutline]));
    assert.ok(Object.values(CHAT_CARD_MODES).includes(SETTING_DEFAULTS[SETTINGS.chatCards]));
  });
});
