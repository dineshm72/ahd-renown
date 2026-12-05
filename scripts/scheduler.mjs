import { CSS, FLAGS, MODULE_ID, SCHEDULER_WORLD_FLAGS } from "./constants.mjs";
import {
  MAX_TOKENS_PER_REALM, MAX_WIGHTS, NON_CHARACTER_NPCS, PERIODS, REALM_SCENES, REPORT_REALMS, SCENE_IDS,
  SCHEDULER_NPCS, SHIFTLESS_DEAD_AREAS, STATE_SCENE_NAME, STORY_FORMS, TYMNAS_CHOICES, WRAITH_STATES
} from "./data/schedule.mjs";
import {
  clampWightCount, createRoller, dayKey, defaultForm, findShiftlessDeadArea, formatHour12, hourOfDay, periodForHour,
  planSchedule, readCacheEntries, resolveTymnasRealm, scheduleCacheKey, shiftlessDeadHidden
} from "./logic/scheduler.mjs";
import { isAhdActive } from "./status.mjs";

const { DialogV2 } = foundry.applications.api;

const DIALOG_TEMPLATE = `modules/${MODULE_ID}/templates/scheduler-dialog.hbs`;
const REPORT_TEMPLATE = `modules/${MODULE_ID}/templates/scheduler-report.hbs`;

/** Width of the options dialog: room for the label column, the longest option, and four unwrapped buttons. */
const DIALOG_WIDTH = 600;

/** Preview width, capped to leave this much room at the window edges. */
const PREVIEW_WIDTH = 900;
const PREVIEW_MARGIN = 48;

/** Icon of the generated scheduler macro. */
const SCHEDULER_MACRO_ICON = "icons/svg/clockwork.svg";

/** The generated macro's command: it only calls the module, so module updates never leave it out of date. */
const SCHEDULER_MACRO_COMMAND = `game.modules.get("${MODULE_ID}").api.schedule();`;

/** Options dialog results. */
const RUN_KINDS = Object.freeze({ preview: "preview", reroll: "reroll", undo: "undo", cancel: "cancel" });

/** Values of the cottage select. */
const COTTAGE_VALUES = Object.freeze({ intact: "no", destroyed: "yes" });

/** Manor Wights are only managed in the Ruined realm, and nothing else is managed there. */
const WIGHT_NAME = "Manor Wight";
const RUINED_REALM = "Ruined";

/** Report realm for rows that apply to every realm. */
const ALL_REALMS = "Both";

/* -------------------------------------------- */
/*  Entry Point                                 */
/* -------------------------------------------- */

/**
 * Open the NPC scheduler: choose a period and story state, preview the placements, then apply or undo them.
 * Exposed as `game.modules.get("ahd-renown").api.schedule()`.
 * @returns {Promise<{applied: boolean, rows: object[], warnings: string[], errors: string[]}|void>}
 */
export async function runScheduler() {
  if ( !game.user.isGM ) {
    ui.notifications.warn("AHDRENOWN.Scheduler.Notify.GMOnly", { localize: true });
    return;
  }
  if ( !isAhdActive() ) {
    ui.notifications.warn("AHDRENOWN.Problem.AhdInactive", { localize: true });
    return;
  }
  try {
    return await schedule();
  } catch(error) {
    console.error(`${MODULE_ID} | Scheduler failed.`, error);
    ui.notifications.error(game.i18n.format("AHDRENOWN.Scheduler.Notify.Failed", { message: error.message }));
  }
}

/* -------------------------------------------- */

/**
 * Run the scheduler once.
 * @returns {Promise<object|void>}
 */
async function schedule() {
  const managed = Object.values(REALM_SCENES).flat().map(findScene);
  const stateScene = findScene(STATE_SCENE_NAME);
  const state = foundry.utils.deepClone(stateScene.getFlag("world", SCHEDULER_WORLD_FLAGS.state) ?? {});
  const snapshot = () => managed.flatMap(scene => scene.tokens.contents.map(token => ({ scene, token })));
  const existing = snapshot();
  const originalFingerprint = fingerprint(existing);
  // Only NPC tokens count: Faction actors (this module's) share NPC names but are never the creature.
  const npcTokens = existing.filter(({ token }) => token.actor?.type === "npc");
  const seenInFeyward = npcTokens.some(({ scene, token }) => (token.name === "Tymnas") && inRealm(scene, "Feyward"));
  const sylvariaPresent = npcTokens.some(({ token }) => token.name === "Sylvaria");
  const sylvariaActor = game.actors.find(actor => (actor.type === "npc") && (actor.name === SCHEDULER_NPCS.Sylvaria));
  const initialForm = defaultForm({
    savedForm: state.story?.form, sylvariaPresent, sylvariaHp: sylvariaActor?.system?.attributes?.hp?.value,
    elsciethPresent: npcTokens.some(({ token }) => token.name === "Elscieth")
  });

  const choice = await promptOptions(state.story ?? {}, initialForm);
  if ( !choice || (choice === RUN_KINDS.cancel) ) return;
  if ( choice.kind === RUN_KINDS.undo ) return undoLastRun(stateScene, managed);

  const story = {
    tymnas: resolveTymnasRealm(choice.tymnas, seenInFeyward, state.story?.tymnas),
    form: choice.form, wraiths: choice.wraiths, blocked: choice.blocked, wights: choice.wights, cottage: choice.cottage
  };
  const errors = [];
  const warnings = [];
  const rows = [];
  const protectedIds = new Set();
  const warn = text => {
    if ( !warnings.includes(text) ) warnings.push(text);
  };

  const actors = Object.fromEntries(Object.keys(SCHEDULER_NPCS).map(name => [name, findNpcActor(name, errors)]));
  errors.push(...findDuplicateTokens(npcTokens));
  const isAlive = name => {
    const actor = actors[name];
    if ( !actor ) return false;
    const hp = actor.system?.attributes?.hp?.value;
    if ( !Number.isFinite(hp) ) {
      errors.push(game.i18n.format("AHDRENOWN.Scheduler.Error.Hp", { name }));
      return false;
    }
    return hp > 0;
  };
  const protect = (name, realm, label) => {
    for ( const { scene, token } of npcTokens ) {
      if ( (token.name === name) && (!realm || inRealm(scene, realm)) ) protectedIds.add(tokenKey(scene.id, token.id));
    }
    rows.push({ npc: name, realm: realm ?? ALL_REALMS, label });
  };
  for ( const name of Object.keys(SCHEDULER_NPCS).filter(name => !NON_CHARACTER_NPCS.includes(name)) ) {
    if ( !isAlive(name) ) protect(name, null, game.i18n.localize("AHDRENOWN.Scheduler.Report.KeptDead"));
    else if ( !actors[name]?.prototypeToken?.actorLink ) warn(game.i18n.format("AHDRENOWN.Scheduler.Warning.Unlinked", { name }));
  }

  // Saved random choices for this day, period and story; story state and HP are rechecked on every run.
  const day = dayKey(game.time.components, game.time.worldTime);
  const cacheKey = scheduleCacheKey({ day, period: choice.period, story });
  const cacheEntries = readCacheEntries(state.cache, day);
  const cachedDecisions = cacheEntries.find(entry => entry.key === cacheKey)?.decisions;
  const reused = (choice.kind !== RUN_KINDS.reroll) && !!cachedDecisions;
  const roller = createRoller(reused ? structuredClone(cachedDecisions) : {});

  const shiftlessDead = collectShiftlessDead(npcTokens, story.wraiths);
  rows.push(shiftlessDead.row);
  for ( const area of shiftlessDead.emptyAreas ) warn(game.i18n.format("AHDRENOWN.Scheduler.Warning.NoShiftlessDead", { area }));

  const plan = planSchedule({ period: choice.period, story, isAlive, roller, sylvariaPresent });
  for ( const { key, data } of plan.warnings ) warn(game.i18n.format(`AHDRENOWN.Scheduler.Warning.${key}`, data));
  for ( const row of plan.statusRows ) {
    if ( row.keepTokens ) protect(row.npc, row.realm, row.label);
    else rows.push({ npc: row.npc, realm: row.realm, label: row.label });
  }
  const placements = plan.placements.map(placement => resolvePlacement(placement, managed));

  const managedNames = new Set(Object.keys(SCHEDULER_NPCS));
  const originals = npcTokens.filter(({ scene, token }) => managedNames.has(token.name)
    && !protectedIds.has(tokenKey(scene.id, token.id))
    && (inRealm(scene, RUINED_REALM) === (token.name === WIGHT_NAME)));

  // Fail closed before any token changes.
  const wightRows = new Map();
  for ( const placement of placements ) {
    errors.push(...validatePlacement(placement));
    if ( placement.name === WIGHT_NAME ) {
      let group = wightRows.get(placement.group);
      if ( !group ) {
        group = { realm: placement.realm, label: `${placement.area} → ${placement.label}`, reason: placement.reason,
          coords: [], elevation: placement.elevation };
        wightRows.set(placement.group, group);
      }
      group.coords.push([placement.x, placement.y]);
    } else {
      rows.push({ npc: placement.name + (placement.slot ? ` ${placement.slot}` : ""), realm: placement.realm,
        label: `${placement.area} → ${placement.label}`, reason: placement.reason,
        coords: [[placement.x, placement.y]], elevation: placement.elevation });
    }
  }
  for ( const group of wightRows.values() ) {
    rows.push({ ...group, npc: game.i18n.format("AHDRENOWN.Scheduler.Report.Wights", { count: group.coords.length }) });
  }
  if ( seenInFeyward && (story.tymnas === TYMNAS_CHOICES.feyward) ) warn(game.i18n.localize("AHDRENOWN.Scheduler.Warning.TymnasFreed"));

  const reportContext = {
    period: periodLabel(choice.period), replaced: originals.length, placed: placements.length, reused,
    errors: Array.from(new Set(errors)), rows, warnings
  };
  const apply = await DialogV2.wait({
    window: { title: "AHDRENOWN.Scheduler.Preview.Title" },
    classes: [CSS.schedulerPreview],
    position: { width: Math.min(PREVIEW_WIDTH, window.innerWidth - PREVIEW_MARGIN) },
    content: await renderReport(reportContext, { chat: false }),
    rejectClose: false,
    buttons: [
      { action: "apply", label: "AHDRENOWN.Scheduler.Preview.Apply", disabled: errors.length > 0 },
      { action: "cancel", label: "AHDRENOWN.Scheduler.Preview.Close", default: true }
    ]
  });
  if ( (apply !== "apply") || errors.length ) return { applied: false, rows, warnings, errors };

  // Refuse a stale preview if another GM or a manual edit changed things while it was open.
  if ( originalFingerprint !== fingerprint(snapshot()) ) throw new Error(game.i18n.localize("AHDRENOWN.Scheduler.Error.TokensChanged"));
  const currentState = stateScene.getFlag("world", SCHEDULER_WORLD_FLAGS.state) ?? {};
  if ( JSON.stringify(currentState) !== JSON.stringify(state) ) throw new Error(game.i18n.localize("AHDRENOWN.Scheduler.Error.StateChanged"));
  for ( const placement of placements ) {
    if ( !isAlive(placement.name) ) throw new Error(game.i18n.format("AHDRENOWN.Scheduler.Error.HpChanged", { name: placement.name }));
  }

  await applyPlan({
    stateScene, managed, state, story, placements, originals, npcTokens, actors,
    shiftlessDead, cache: { day, entries: [...cacheEntries.filter(entry => entry.key !== cacheKey), { key: cacheKey, decisions: roller.decisions }] }
  });
  ui.notifications.info(game.i18n.format("AHDRENOWN.Scheduler.Notify.Applied", { period: periodLabel(choice.period) }));
  try {
    await ChatMessage.implementation.create({
      content: await renderReport(reportContext, { chat: true }),
      speaker: { alias: game.i18n.localize("AHDRENOWN.Scheduler.ChatAlias") },
      whisper: ChatMessage.implementation.getWhisperRecipients("GM").map(user => user.id)
    });
  } catch(error) {
    console.warn(`${MODULE_ID} | Placements succeeded but the GM report could not be posted.`, error);
  }
  return { applied: true, rows, warnings, errors: [] };
}

/* -------------------------------------------- */
/*  Options Dialog                              */
/* -------------------------------------------- */

/**
 * Ask for the period and story state.
 * @param {object} savedStory    Story saved by the last apply.
 * @param {string} initialForm   Elscieth / Sylvaria form to preselect.
 * @returns {Promise<object|string|null>}  The chosen options with `kind`, "cancel", or null if closed.
 */
async function promptOptions(savedStory, initialForm) {
  const savedWraiths = Object.values(WRAITH_STATES).includes(savedStory.wraiths) ? savedStory.wraiths : WRAITH_STATES.hidden;
  const currentPeriod = periodForHour(hourOfDay(game.time.components, game.time.worldTime));
  const localizeOptions = (prefix, values) => Object.fromEntries(values.map(value => [value, game.i18n.localize(`${prefix}.${value}`)]));
  const content = await foundry.applications.handlebars.renderTemplate(DIALOG_TEMPLATE, {
    cssClass: CSS.scheduler,
    periodOptions: Object.fromEntries(PERIODS.map(period => [period.id, game.i18n.format("AHDRENOWN.Scheduler.Dialog.PeriodOption", {
      period: periodLabel(period.id), start: formatHour12(period.start), end: formatHour12(period.end)
    })])),
    period: currentPeriod ?? PERIODS[0].id,
    wights: savedStory.wights ?? MAX_WIGHTS,
    maxWights: MAX_WIGHTS,
    cottageOptions: {
      [COTTAGE_VALUES.intact]: game.i18n.localize("AHDRENOWN.Scheduler.Dialog.No"),
      [COTTAGE_VALUES.destroyed]: game.i18n.localize("AHDRENOWN.Scheduler.Dialog.Yes")
    },
    cottage: savedStory.cottage ? COTTAGE_VALUES.destroyed : COTTAGE_VALUES.intact,
    tymnasOptions: localizeOptions("AHDRENOWN.Scheduler.Dialog.Tymnas", Object.values(TYMNAS_CHOICES)),
    tymnas: TYMNAS_CHOICES.auto,
    formOptions: localizeOptions("AHDRENOWN.Scheduler.Dialog.Form", Object.values(STORY_FORMS)),
    form: initialForm,
    wraithOptions: localizeOptions("AHDRENOWN.Scheduler.Dialog.Wraiths", Object.values(WRAITH_STATES)),
    wraiths: savedWraiths
  });
  const read = kind => (event, button) => ({ kind, ...readOptions(button.form.elements, savedStory, savedWraiths, initialForm) });
  return DialogV2.wait({
    window: { title: "AHDRENOWN.Scheduler.Dialog.Title" },
    classes: [CSS.schedulerDialog],
    position: { width: DIALOG_WIDTH },
    content,
    rejectClose: false,
    buttons: [
      { action: RUN_KINDS.preview, label: "AHDRENOWN.Scheduler.Dialog.Preview", default: true, callback: read(RUN_KINDS.preview) },
      { action: RUN_KINDS.reroll, label: "AHDRENOWN.Scheduler.Dialog.Reroll", callback: read(RUN_KINDS.reroll) },
      { action: RUN_KINDS.undo, label: "AHDRENOWN.Scheduler.Dialog.Undo", callback: () => ({ kind: RUN_KINDS.undo }) },
      { action: RUN_KINDS.cancel, label: "AHDRENOWN.Scheduler.Dialog.Cancel" }
    ]
  });
}

/* -------------------------------------------- */

/**
 * Read the options dialog's fields.
 * @param {HTMLFormControlsCollection} elements
 * @param {object} savedStory
 * @param {string} savedWraiths
 * @param {string} initialForm
 * @returns {{period: string, tymnas: string, form: string, wraiths: string, blocked: boolean, wights: number,
 *   cottage: boolean}}
 */
function readOptions(elements, savedStory, savedWraiths, initialForm) {
  const wraiths = elements.wraiths?.value ?? savedWraiths;
  const cottage = elements.cottage?.value ?? (savedStory.cottage ? COTTAGE_VALUES.destroyed : COTTAGE_VALUES.intact);
  return {
    period: elements.period.value,
    tymnas: elements.tymnas.value,
    form: elements.storyForm?.value ?? initialForm,
    wraiths,
    blocked: wraiths === WRAITH_STATES.alive,
    wights: clampWightCount(elements.wights?.value ?? savedStory.wights ?? MAX_WIGHTS),
    cottage: cottage === COTTAGE_VALUES.destroyed
  };
}

/* -------------------------------------------- */
/*  Scenes, Actors and Tokens                   */
/* -------------------------------------------- */

/**
 * Find a scene by name, or by id for names AHD uses twice.
 * @param {string} name
 * @returns {Scene}
 */
function findScene(name) {
  const id = SCENE_IDS[name];
  if ( id ) {
    const scene = game.scenes.get(id);
    if ( scene?.name !== name ) throw new Error(game.i18n.format("AHDRENOWN.Scheduler.Error.SceneId", { name, id }));
    return scene;
  }
  return findUnique(game.scenes.contents, name, game.i18n.localize("AHDRENOWN.Scheduler.Error.Scene"));
}

/**
 * The one document in a list with a given name.
 * @template {{name: string}} T
 * @param {T[]} list
 * @param {string} name
 * @param {string} kind  What is being looked up, for the error message.
 * @returns {T}
 */
function findUnique(list, name, kind) {
  const matches = list.filter(entry => entry.name === name);
  if ( matches.length !== 1 ) throw new Error(game.i18n.format("AHDRENOWN.Scheduler.Error.NotUnique", { kind, name, count: matches.length }));
  return matches[0];
}

/**
 * Whether a managed scene belongs to a realm.
 * @param {Scene} scene
 * @param {string} realm
 * @returns {boolean}
 */
function inRealm(scene, realm) {
  return REALM_SCENES[realm].includes(scene.name);
}

/**
 * Key identifying a token across scenes.
 * @param {string} sceneId
 * @param {string} tokenId
 * @returns {string}
 */
function tokenKey(sceneId, tokenId) {
  return `${sceneId}.${tokenId}`;
}

/**
 * Serialized token data of every managed token, to detect changes while the preview is open.
 * @param {Array<{scene: Scene, token: TokenDocument}>} entries
 * @returns {string}
 */
function fingerprint(entries) {
  return JSON.stringify(entries.map(({ scene, token }) => [scene.id, token.toObject()])
    .sort((a, b) => `${a[0]}${a[1]._id}`.localeCompare(`${b[0]}${b[1]._id}`)));
}

/**
 * The single NPC actor for a scheduled NPC, or null with an error explaining what was found.
 * @param {string} name     Scheduler name.
 * @param {string[]} errors
 * @returns {Actor|null}
 */
function findNpcActor(name, errors) {
  const actorName = SCHEDULER_NPCS[name];
  const npcs = game.actors.filter(actor => (actor.type === "npc") && (actor.name === actorName));
  if ( npcs.length === 1 ) return npcs[0];
  if ( !npcs.length ) errors.push(game.i18n.format("AHDRENOWN.Scheduler.Error.NoActor", { name: actorName }));
  else {
    errors.push(game.i18n.format("AHDRENOWN.Scheduler.Error.ManyActors", {
      name: actorName, count: npcs.length, actors: npcs.map(actor => `${folderPath(actor)} [${actor.uuid}]`).join("; ")
    }));
  }
  return null;
}

/**
 * An actor's folder path, e.g. "NPCs / Shadeward".
 * @param {Actor} actor
 * @returns {string}
 */
function folderPath(actor) {
  const folders = actor.folder ? [...actor.folder.ancestors].reverse().concat(actor.folder) : [];
  return folders.map(folder => folder.name).join(" / ") || game.i18n.localize("AHDRENOWN.Scheduler.Error.NoFolder");
}

/**
 * Where a token is, for messages.
 * @param {{scene: Scene, token: TokenDocument}} entry
 * @returns {string}
 */
function describeToken({ scene, token }) {
  const level = scene.levels.get(token.level)?.name;
  return game.i18n.format(token.hidden ? "AHDRENOWN.Scheduler.TokenHidden" : "AHDRENOWN.Scheduler.Token", {
    scene: level ? `${scene.name} / ${level}` : scene.name, x: Math.round(token.x), y: Math.round(token.y)
  });
}

/**
 * Errors for scheduled NPCs with more tokens in a realm than expected, listing where each token is.
 * In the Ruined realm only Manor Wights are checked, since nothing else is managed there.
 * @param {Array<{scene: Scene, token: TokenDocument}>} npcTokens
 * @returns {string[]}
 */
function findDuplicateTokens(npcTokens) {
  const errors = [];
  for ( const name of Object.keys(SCHEDULER_NPCS) ) {
    for ( const realm of Object.keys(REALM_SCENES) ) {
      if ( (realm === RUINED_REALM) !== (name === WIGHT_NAME) ) continue;
      const found = npcTokens.filter(({ scene, token }) => (token.name === name) && inRealm(scene, realm));
      const limit = MAX_TOKENS_PER_REALM[name] ?? 1;
      if ( found.length <= limit ) continue;
      errors.push(game.i18n.format("AHDRENOWN.Scheduler.Error.Duplicates", {
        name, realm, count: found.length, limit, tokens: found.map(describeToken).join("; ")
      }));
    }
  }
  return errors;
}

/**
 * The Shiftless Dead tokens and the visibility change the wraith state asks for.
 * @param {Array<{scene: Scene, token: TokenDocument}>} npcTokens
 * @param {string} wraithState
 * @returns {{hidden: boolean|null, changes: Array<{scene: Scene, token: TokenDocument}>, row: object,
 *   emptyAreas: string[]}}
 */
function collectShiftlessDead(npcTokens, wraithState) {
  const areas = SHIFTLESS_DEAD_AREAS.map(area => ({ area, tokens: [] }));
  for ( const entry of npcTokens ) {
    const { scene, token } = entry;
    const area = findShiftlessDeadArea({
      sceneName: scene.name, levelName: scene.levels.get(token.level)?.name, name: token.name,
      disposition: token.disposition, x: token.x, y: token.y
    });
    if ( area ) areas.find(candidate => candidate.area === area).tokens.push(entry);
  }
  const tokens = areas.flatMap(area => area.tokens);
  const hidden = shiftlessDeadHidden(wraithState);
  const changes = hidden === null ? [] : tokens.filter(({ token }) => token.hidden !== hidden);
  const counts = areas.map(({ area, tokens }) => `${area.label}: ${tokens.length}`).join(", ");
  let label;
  if ( !tokens.length ) label = game.i18n.localize("AHDRENOWN.Scheduler.Report.ShiftlessNone");
  else if ( hidden === null ) label = game.i18n.format("AHDRENOWN.Scheduler.Report.ShiftlessDead", { total: tokens.length, counts });
  else {
    label = game.i18n.format(hidden ? "AHDRENOWN.Scheduler.Report.ShiftlessHidden" : "AHDRENOWN.Scheduler.Report.ShiftlessVisible", {
      changed: changes.length, total: tokens.length, counts
    });
  }
  return {
    hidden, changes,
    row: { npc: game.i18n.localize("AHDRENOWN.Scheduler.Report.Shiftless"), realm: "Shadeward", label },
    emptyAreas: areas.filter(({ tokens }) => !tokens.length).map(({ area }) => area.label)
  };
}

/**
 * Resolve a planned destination to its scene, level and standing elevation.
 * @param {object} placement  A placement from `planSchedule`.
 * @param {Scene[]} managed
 * @returns {object}          The placement with `sceneId`, `levelId` and `elevation`.
 */
function resolvePlacement(placement, managed) {
  const scene = findUnique(managed, placement.sceneName, game.i18n.localize("AHDRENOWN.Scheduler.Error.Scene"));
  const level = findUnique(scene.levels.contents, placement.levelName,
    game.i18n.format("AHDRENOWN.Scheduler.Error.Level", { scene: scene.name }));
  const elevation = level.elevation.bottom;
  if ( !Number.isFinite(elevation) ) {
    throw new Error(game.i18n.format("AHDRENOWN.Scheduler.Error.Elevation", { level: placement.levelName }));
  }
  return { ...placement, sceneId: scene.id, levelId: level.id, elevation };
}

/**
 * Problems with a resolved placement that should stop the apply.
 * @param {object} placement
 * @returns {string[]}
 */
function validatePlacement(placement) {
  const errors = [];
  const scene = game.scenes.get(placement.sceneId);
  const level = scene?.levels.get(placement.levelId);
  const format = key => game.i18n.format(`AHDRENOWN.Scheduler.Error.${key}`, { name: placement.name });
  if ( !level ) errors.push(format("LevelMissing"));
  if ( ![placement.x, placement.y, placement.elevation].every(Number.isFinite) ) errors.push(format("Coordinates"));
  const dimensions = scene?.dimensions;
  if ( dimensions && ((placement.x < 0) || (placement.y < 0) || (placement.x >= dimensions.width)
    || (placement.y >= dimensions.height)) ) errors.push(format("Bounds"));
  if ( level && ((placement.elevation < level.elevation.bottom) || (placement.elevation >= level.elevation.top)) ) {
    errors.push(format("LevelElevation"));
  }
  return errors;
}

/* -------------------------------------------- */
/*  Report                                      */
/* -------------------------------------------- */

/**
 * Localized label of a period.
 * @param {string} period
 * @returns {string}
 */
function periodLabel(period) {
  return game.i18n.localize(`AHDRENOWN.Scheduler.Period.${period}`);
}

/**
 * Render the preview or chat report.
 * @param {object} context
 * @param {{chat: boolean}} options
 * @returns {Promise<string>}
 */
function renderReport({ period, replaced, placed, reused, errors, rows, warnings }, { chat }) {
  const realms = REPORT_REALMS.map(realm => ({
    label: realm === ALL_REALMS ? game.i18n.localize("AHDRENOWN.Scheduler.Report.AllRealms") : realm,
    rows: rows.filter(row => row.realm === realm)
  })).filter(realm => realm.rows.length);
  const coordinates = rows.filter(row => row.coords).map(row => game.i18n.format("AHDRENOWN.Scheduler.Report.Coordinates", {
    npc: row.npc, coords: row.coords.map(([x, y]) => `(${x}, ${y})`).join(", "), elevation: row.elevation
  }));
  return foundry.applications.handlebars.renderTemplate(REPORT_TEMPLATE, {
    cssClass: CSS.schedulerReport, chat, period, replaced, placed, reused, errors, realms,
    notes: [...coordinates, ...warnings]
  });
}

/* -------------------------------------------- */
/*  Apply and Undo                              */
/* -------------------------------------------- */

/**
 * Create the planned tokens, then delete the ones they replace, then change Shiftless Dead visibility. All
 * replacements are created before any original is deleted; the state flag holds a backup for Undo.
 * @param {object} options
 * @returns {Promise<void>}
 */
async function applyPlan({ stateScene, managed, state, story, placements, originals, npcTokens, actors, shiftlessDead, cache }) {
  const runId = foundry.utils.randomID();
  const groups = managed.map(scene => ({
    sceneId: scene.id, tokens: originals.filter(entry => entry.scene === scene).map(entry => entry.token.toObject())
  })).filter(group => group.tokens.length);
  const backup = {
    runId, groups, previousStory: state.story ?? {}, previousCache: state.cache ?? null,
    wraiths: shiftlessDead.changes.map(({ scene, token }) => ({ sceneId: scene.id, id: token.id, hidden: token.hidden }))
  };

  // Build every token before touching the originals.
  const creations = new Map();
  for ( const placement of placements ) {
    const { name, x, y, levelId: level, elevation, sceneId, realm } = placement;
    const data = (await actors[name].getTokenDocument({ x, y, level, elevation })).toObject();
    delete data._id;
    Object.assign(data, { name, x, y, level, elevation });
    const prior = npcTokens.find(entry => (entry.token.name === name) && inRealm(entry.scene, realm));
    if ( prior ) data.hidden = prior.token.hidden;
    if ( placement.hidden !== undefined ) data.hidden = placement.hidden;
    foundry.utils.setProperty(data, `flags.world.${SCHEDULER_WORLD_FLAGS.run}`, runId);
    if ( !creations.has(sceneId) ) creations.set(sceneId, []);
    creations.get(sceneId).push(data);
  }

  await stateScene.setFlag("world", SCHEDULER_WORLD_FLAGS.state, { story, cache, backup });
  let deleting = false;
  try {
    for ( const [sceneId, data] of creations ) await game.scenes.get(sceneId).createEmbeddedDocuments("Token", data);
    deleting = true;
    for ( const group of groups ) {
      await game.scenes.get(group.sceneId).deleteEmbeddedDocuments("Token", group.tokens.map(token => token._id));
    }
  } catch(error) {
    if ( !deleting ) {
      await deleteRunTokens(managed, runId);
      await stateScene.setFlag("world", SCHEDULER_WORLD_FLAGS.state, state);
    }
    throw new Error(game.i18n.format(deleting ? "AHDRENOWN.Scheduler.Error.ApplyPartial" : "AHDRENOWN.Scheduler.Error.ApplyFailed", {
      message: error.message
    }));
  }

  try {
    const updates = new Map();
    for ( const { scene, token } of shiftlessDead.changes ) {
      if ( !updates.has(scene.id) ) updates.set(scene.id, []);
      updates.get(scene.id).push({ _id: token.id, hidden: shiftlessDead.hidden });
    }
    for ( const [sceneId, changes] of updates ) await game.scenes.get(sceneId).updateEmbeddedDocuments("Token", changes);
  } catch(error) {
    console.error(`${MODULE_ID} | Shiftless Dead visibility update failed.`, error);
    ui.notifications.warn(game.i18n.format("AHDRENOWN.Scheduler.Notify.VisibilityFailed", { message: error.message }));
  }
}

/* -------------------------------------------- */

/**
 * Delete the tokens one apply created.
 * @param {Scene[]} managed
 * @param {string} runId
 * @returns {Promise<void>}
 */
async function deleteRunTokens(managed, runId) {
  for ( const scene of managed ) {
    const ids = scene.tokens.filter(token => token.getFlag("world", SCHEDULER_WORLD_FLAGS.run) === runId).map(token => token.id);
    if ( ids.length ) await scene.deleteEmbeddedDocuments("Token", ids);
  }
}

/* -------------------------------------------- */

/**
 * Restore the tokens, Shiftless Dead visibility and story state saved by the last apply.
 * Restores deleted originals before removing replacements, so a partial failure leaves a retryable backup.
 * @param {Scene} stateScene
 * @param {Scene[]} managed
 * @returns {Promise<void>}
 */
async function undoLastRun(stateScene, managed) {
  const backup = stateScene.getFlag("world", SCHEDULER_WORLD_FLAGS.state)?.backup;
  if ( !backup ) {
    ui.notifications.warn("AHDRENOWN.Scheduler.Notify.NothingToUndo", { localize: true });
    return;
  }
  const confirmed = await DialogV2.confirm({
    window: { title: "AHDRENOWN.Scheduler.Undo.Title" },
    content: `<p>${game.i18n.localize("AHDRENOWN.Scheduler.Undo.Content")}</p>`,
    rejectClose: false
  });
  if ( !confirmed ) return;
  for ( const group of backup.groups ) {
    const scene = game.scenes.get(group.sceneId);
    if ( !scene ) throw new Error(game.i18n.format("AHDRENOWN.Scheduler.Error.UndoScene", { id: group.sceneId }));
    const absent = group.tokens.filter(token => !scene.tokens.has(token._id));
    if ( absent.length ) await scene.createEmbeddedDocuments("Token", foundry.utils.deepClone(absent), { keepId: true });
  }
  await deleteRunTokens(managed, backup.runId);
  for ( const saved of backup.wraiths ?? [] ) {
    const token = game.scenes.get(saved.sceneId)?.tokens.get(saved.id);
    if ( token ) await token.update({ hidden: saved.hidden });
  }
  const current = stateScene.getFlag("world", SCHEDULER_WORLD_FLAGS.state) ?? {};
  await stateScene.setFlag("world", SCHEDULER_WORLD_FLAGS.state, {
    ...current, story: backup.previousStory ?? {}, cache: backup.previousCache ?? null, backup: null
  });
  ui.notifications.info("AHDRENOWN.Scheduler.Notify.Undone", { localize: true });
}

/* -------------------------------------------- */
/*  Macro                                       */
/* -------------------------------------------- */

/**
 * Find the world macro this module created to run the scheduler.
 * @returns {Macro|undefined}
 */
export function findSchedulerMacro() {
  return game.macros.find(macro => macro.getFlag(MODULE_ID, FLAGS.schedulerMacro));
}

/**
 * Create the world macro that runs the scheduler, or restore its command if it already exists.
 * The macro is recognized by a flag, so it can be renamed or moved to any folder.
 * @returns {Promise<{macro: Macro, created: boolean}>}
 */
export async function createSchedulerMacro() {
  const existing = findSchedulerMacro();
  if ( existing ) {
    if ( (existing.type !== "script") || (existing.command !== SCHEDULER_MACRO_COMMAND) ) {
      await existing.update({ type: "script", command: SCHEDULER_MACRO_COMMAND });
    }
    return { macro: existing, created: false };
  }
  const macro = await Macro.implementation.create({
    name: game.i18n.localize("AHDRENOWN.Scheduler.MacroName"),
    type: "script",
    img: SCHEDULER_MACRO_ICON,
    command: SCHEDULER_MACRO_COMMAND,
    flags: { [MODULE_ID]: { [FLAGS.schedulerMacro]: true } }
  });
  return { macro, created: true };
}
