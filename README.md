# A House Divided: Renown

Track approval in *A House Divided* with the dnd5e **Renown** system.  Track Milestone points achieved.  Help move NPCs and related monsters according to their Routines and time of day.  

Every approval change in the adventure becomes a named Renown item on your party's Group actor. The journal buttons also track which outcomes have already been applied, so you never have to wonder whether you clicked an approval button already.  And they include logic to automatically lock out some options that are no longer possible, or in some cases select other options that should automatically also be applied.

Milestone points are automated and easily clickable from their journal entries, then tracked and counted for you, automating bookkeeping for level ups.

A macro is also provided to assist with moving the AHD NPCs around the house according to their defined routines and the current story state.

Using this module requires having A House Divided purchased, installed, and enabled.  (Which you would already do anyway, since the maps won't display properly without that.)

This module will inject things into the default journal entries, and in some cases hide default elements, but nothing destructive is done to any AHD content itself, it will all appear as normal if this module is disabled.

This module was created using AI technologies for much of the code and logic, but its behavior has been reviewed by the author.

## Requirements

- Foundry VTT v14 or later
- dnd5e 6.1 or later, with **Game Settings › Dungeons & Dragons Fifth Edition › Configure Variant Rules › Renown Scores** enabled
- The *A House Divided* module, enabled in the world

## Setup

1. Enable the module, then open **Game Settings › A House Divided: Renown › Party & Factions**.
2. Create a **Group** actor for the party, if necessary, then select it. If a single group actor named "Party" or "Group" exists already, it will be selected by default.
3. Click **Create / Update Faction Actors**. This creates the Faction actors used for the Renown system, which you will find on the Actors tab.  Each Faction actor also has in its description a list of journal areas where Renown/Approval for that actor can be changed, and their current status, to help GMs keep track.  Usk and Tymnas also appear in all manors they might be relevant, rather than in just one section.

![Settings config](docs/images/settings%20setup%20config.png)

Until all requirements are met, a party is selected and the Faction actors are created, the Renown features stay off and their settings are locked, and the module's settings tab lists what is missing. Milestones only need a party selected, since they can all be marked by hand.
![Settings with error](docs/images/settings.png)

## Renown

Depending on the options you select, beneath each *Approval Change* button in the adventure journals (quests, events, and room descriptions), the GM sees additional buttons for managing Renown:

- **Approval + Renown**: adds the Renown item *and* applies the approval change, like AHD's own button.
- **Renown Only**: adds the Renown item to the party, without changing AHD's Approval.
![Injected Renown buttons](docs/images/journal%20buttons.png)

Click either new button to apply the Renown changes.  Click it again to undo them and revert to the earlier state.  These changes will be visible on both the Renown tab of the Group actor selected, and on the Members tab (Renown section) of the individual Faction actors.  An optional setting will also post the changes to chat, for GM or Everyone.
![Group actor renown](docs/images/group%20renown.png)
![Renown chat card](docs/images/chat%20card%202.png)

Once applied, the button used shows a green check. Other options which are no longer possible will show a red X and will no longer be interactable (a setting can disable this behavior if desired).  In some cases, other options which should automatically also be checked will also get green checks.  Some rare changes are repeatable and have a slightly different interface for reverting any renown changes.
![Red X in option](docs/images/red%20x.png)

In some cases, a Renown button will show a lock icon if it cannot be completed until a previous outcome has been selected.  A tooltip will generally show the dependency.
![Locked change](docs/images/locked.png)

A setting can hide AHD's own button and **Renown Only**, leaving just **Approval + Renown**. If starting a new game, or if you first manually set Renown and ensure all the Approval counts line up, then this setting is probably desirable to ensure no accidental misclicks on the old Approval buttons, and to ensure Renown and Approval stay in sync.  Approval can always be manually adjusted using the AHD Approval Tracker (which will also display any discrepancies between Renown and Approval).
![Approval and Renown buttons only](docs/images/journal%20buttons%202.png)
![Mismatched Approval and Renown](docs/images/AHD%20Approval%20Tracker%202.png)

Renown will also be displayed on the Faction actors, along with a link to their character bio, and a clickable list of all journal locations where Approval and Renown can be adjusted for that actor.
![Faction Actor](docs/images/Faction%20Actor%20Description.png)

A few +0 Renown buttons are inserted where no native Approval button exists, in order to help GMs track game state better.  Similarly, a few additional +X buttons are added in places the native Approval buttons did not capture all the variations that the journal text indicated.  

## Milestones

The module also tracks the party's progress through the adventure's 30 milestones, each worth one milestone point toward the next level.

- On AHD's **Milestones and Advancement** page (in the Getting Started journal), each listed milestone shows a green check once earned, or a red X once it is no longer possible, along with a **Milestone** button. Beneath the level table, the party's milestone points and level are shown, and the table highlights the levels reached and the next one.
- In the adventure journals, a **Milestone** button appears after each paragraph that awards a milestone point.
- Many milestones are earned automatically when the Renown outcome that completes them is applied, and unearned again if that outcome is removed. Others are marked by clicking their button, and stay marked until clicked again. Hovering a button shows how the milestone was earned, or what prevents it.
- Earning or losing a milestone shows a notification and, optionally, a chat card whispered to Gamemasters, which also notes when the party has enough points for a new level.

Milestones are visible to Gamemasters only, and this module's Milestone tracking functionality can be turned off with the **Track Milestones in Journals** setting.

## NPC Scheduler

The module also includes a scheduler macro that moves the manor household's NPC tokens and selected monsters to where their daily routine schedules put them, randomizing where approproiate. Setup creates the macro for it in your sidebar.  The scheduler can also be opened with `game.modules.get("ahd-renown").api.schedule()`.

The scheduler opens on the period matching the current world time. Optionally adjust the period and story state, then preview:

- **Preview Saved Plan** reuses the random choices already made for that day (if any), given the current period and story state, so the household stays put if you run it again. 
- Alternately, **Preview New Plan** rolls new randomized choices.
- The preview lists every related token placement; nothing changes until you click **Apply this plan**, and it refuses to apply if anything changed while the preview was open.
- **Undo last apply** restores the tokens, visibility, and story state from before the last apply.

Story options:

- **Manor Wights** (Ruined realm): how many remain, and whether the Groundskeeper's Cottage is destroyed. Wights are always placed hidden, so you reveal them only when you want. By day they rest inside the cottage (or shelter in the manor's dark rooms if it is destroyed); from Dinner on they patrol in groups at up to four randomized posts, depending on their number remaining: the fountain at the center of the grounds, the first-floor hallway intersection, outside the front door, and the second-floor Eastern Hallway.
- **Tymnas's Status**: Not freed (Shadeward) or Freed (Feyward). "Keep current" uses the last applied choice, or Freed once his token is manually moved from Shadeward to a Feyward scene.
- **Elscieth / Sylvaria**: which form is active, or slain.
- **Greenhouse Wraiths** (the Shiftless Dead): Hidden (the quest has not started), Alive (so they block greenhouse access), or Dead. Hidden and Alive hide or show the hostile wraith, specter and shadow tokens at their three locations; Alive also keeps Tymnas and Vivesna out of the greenhouse.

The scheduler only matches NPC actors and their tokens on the realm scenes, never Faction actors. If an NPC has more tokens than expected in a realm, the preview lists each token's scene, level and position so you can remove the stray copies. NPCs at 0 HP are ignored.

## Settings

- **Add Renown Buttons to Journals**: on by default, generally required for this module to work with Renown.
- **Journal Buttons Shown**: All Buttons (default) / Approval + Renown Only.
- **Outline Mutually Exclusive Outcomes**: None / Faction Descriptions / Faction Descriptions and Journals (default). Once one of a set of mutually exclusive outcomes is applied, the set is boxed. In journals the box spans the page text between the outcomes, so it can include unrelated buttons.
- **Enforce Mutually Exclusive Outcomes**: on by default.
- **Renown Chat Cards**: Off / Gamemasters Only / Everyone (default).
- **Track Milestones in Journals**: on by default. Shows which milestones the party has earned on the Milestones and Advancement page, and adds milestone buttons to journals where they award milestone points (Gamemasters only).
- **Milestone Chat Cards**: on by default. Whispers Gamemasters when the party earns or loses a milestone.
- **Index Darius' Journal Pages**: off by default. When turned on, adds a Gamemaster-only page at the top of *The Journal of Lord Darius Corvinarus* listing where each of its pages is found, linking to both the page and the room section where it's found. Turning it off deletes that page. This is the only setting that changes an AHD document.

## Notes

- Changing the party actor offers to move the existing renown items to the new party. Approval is not changed.
- Deleting a Renown item directly from the party sheet removes the renown but does not reverse approval.
- AHD caps approval at ±10 before applying each change; renown has no cap. Removing an outcome that was applied while an NPC was at the cap can therefore leave approval and renown different. The tracker warning explains this case.

## Credits

- The NPC scheduler is adapted from a macro shared on the community AHD Discord: the original idea and first version by Scyrizu, polished by Una, extended by Acceptance.

## Legal

*A House Divided* and Foundry Virtual Tabletop © Foundry Gaming, LLC. All rights reserved. This module is an unofficial fan project. It is not affiliated with, endorsed by, or sponsored by Foundry Gaming, LLC, and claims no ownership of *A House Divided*, Foundry Virtual Tabletop, or their trademarks.

To identify and link to the adventure's approval changes, this module includes short references to *A House Divided*: journal page and section titles, brief outcome labels (some as they appear in the adventure, some reworded or written for this module), approval values, and the IDs of the adventure's journal pages and actors. It does not include the adventure's narrative text, maps, or art, and it only works with your own purchased copy of *A House Divided*.

Dungeons & Dragons and D&D are trademarks of Wizards of the Coast LLC. This module is not affiliated with or endorsed by Wizards of the Coast.

## Development

- `npm test` runs the unit tests (Node 22+, no dependencies needed).
- In-world integration tests run with the [Quench](https://foundryvtt.com/packages/quench) module. Use a test world.
