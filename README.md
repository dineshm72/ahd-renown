# A House Divided: Renown

## Overview of Features

Track approval in *A House Divided* with the dnd5e **Renown** system.  Track Milestone points achieved.  Move NPCs and related monsters according to their Routines and time of day.  Plus other small quality of life features, specifically aimed at helping GMs run this adventure.

Every approval change in the adventure becomes a named Renown item on your party's Group actor. The journal buttons now also track which outcomes have already been applied, so you never have to wonder whether you clicked an approval button already, and they also centrally report on each Faction actor which approvals related to that actor have already been harvested, which are no longer achievable, and which still remain outstanding.

Milestone points also become tracked and counted items, logically automated and easily clickable from both their journal entries and the central milestone journal location, automating bookkeeping towards future player level ups for the GM.

A macro is also provided to assist with moving the AHD NPCs around the house according to their journal-defined routines and the current story state.

To accomplish the above, this module will inject things into the default journal entries, and in some cases hide default elements, but nothing destructive is done to any AHD content itself, it will all appear as normal if this module is disabled.

This module was created using AI technologies for much of the code, but its requirements were created by the author and its behavior has been reviewed by the author.

## Requirements

- Foundry VTT v14 or later
- dnd5e 6.1 or later, with **Game Settings › Dungeons & Dragons Fifth Edition › Configure Variant Rules › Renown Scores** enabled
- Using this module requires having A House Divided purchased, installed, and enabled.  (Which you would already do anyway, since the maps won't display properly without that.)

## Setup

On enabling the module and going to its settings, you'll be greeted by a message that shows you what setup steps are needed in order to use Renown and Milestone tracking.

<img src="docs/images/setup-needed.png" alt="Setup needed" width="70%">

Click the Party & Factions "Configure" button, then follow the steps until all checkmarks are green if you wish to use Renown.  Milestones only need a party actor.  Other functionality is always available.

<img src="docs/images/setup-config.png" alt="Settings config" width="45%">  
<img src="docs/images/setup-complete.png" alt="Setup complete" width="45%">

## Renown

Depending on the options you select, beneath each *Approval Change* button in the adventure journals (quests, events, and room descriptions), the GM sees additional buttons for managing Renown:

- **Approval + Renown**: adds the Renown item *and* applies the approval change, like AHD's own button.
- **Renown Only**: adds the Renown item to the party, without changing AHD's Approval.

<img src="docs/images/journal-buttons-1.png" alt="Injected Renown buttons" width="70%">

Click either new button to apply the Renown changes.  Click it again to undo them and revert to the earlier state.  Once applied, the button used shows a green check. In some cases, other options which should automatically also be checked will also get green checks.  

<img src="docs/images/journal-buttons-2.png" alt="Selected Renown button" width="70%">

Other options which are no longer possible will show a red X and will no longer be interactable (a setting can disable this behavior if desired).  Some rare changes are repeatable and have a slightly different interface for reverting any renown changes.

<img src="docs/images/red-x.png" alt="Disabled Renown button" width="70%">

In some cases, a Renown button will show a lock icon if it cannot be completed until a previous outcome has been selected.  A tooltip will generally show the dependency.

<img src="docs/images/locked.png" alt="Locked change" width="50%">

A setting can hide AHD's own button and **Renown Only**, leaving just **Approval + Renown**. If starting a new game, or if you first manually set Renown and ensure all the Approval counts line up, then this setting is probably desirable to ensure no accidental misclicks on the old Approval buttons, and to ensure Renown and Approval stay in sync. 

<img src="docs/images/journal-buttons-3.png" alt="Approval and Renown buttons only" width="70%">

Approval can always be manually adjusted using the AHD Approval Tracker (which will also display any discrepancies between Renown and Approval).

<img src="docs/images/AHD-Approval-Tracker.png" alt="Mismatched Approval and Renown" width="40%">

An optional setting will also post the changes to chat, for GM or Everyone.

<img src="docs/images/chat-card.png" alt="Renown chat card" width="40%">

Each Renown item granted will be visible on the Renown tab of the Group actor, and the total Renown of the party with each Faction actor will appear on its Members tab (Renown section).  

<img src="docs/images/group-renown.png" alt="Group actor renown" width="50%"> <img src="docs/images/faction-renown.png" alt="Faction actor renown" width="45%">

In each Faction actor's Description is a link to their bio page, plus a consolidated list of all places in the adventure where Renown is granted for that actor.  Each objective is clickable to go directly to the journal entry where it is granted, and the list will show which Renown objectives have been granted, which are no longer achievable (because a mutually exclusive objective has already been granted), and which are locked until a dependency has been completed.  If the appropriate setting is enabled, it will also show the groupings of any exclusive objectives.  

<img src="docs/images/Faction-Actor.png" alt="Faction Actor Description" width="70%">

A few +0 Renown buttons are inserted where no native Approval button exists, in order to help GMs track game state better.  Similarly, a few additional +X buttons are added in places the native Approval buttons did not capture all the variations that the journal text indicated.  

## Milestones

The module also tracks the party's progress through the adventure's 30 milestones, each worth one milestone point toward the next level.

- On AHD's **Milestones and Advancement** page (in the Getting Started journal), in the level table, the party's current milestone points and level are shown, and the table highlights the levels already reached and the count to the next one.

<img src="docs/images/Milestone-levels.png" alt="Milestone chart" width="70%">

- Below the table, in the consolidated milestone list, each milestone shows a green check once earned, or a red X once it is no longer possible, along with a **Milestone** button for manual tracking. 

<img src="docs/images/Milestone-tracker.png" alt="Milestone button in the tracker" width="70%">

- Each Milestone also appears in the adventure journals, where a **Milestone** button appears after each paragraph that awards a milestone point.

<img src="docs/images/Milestone-journal.png" alt="Milestone button in the journal" width="70%">

- Many milestones are earned automatically when the Renown outcome that completes them is applied, and unearned again if that outcome is removed. Others are marked by clicking their button, and stay marked until clicked again. Hovering a button shows how the milestone was earned, or what prevents it.

<img src="docs/images/Linked-milestone.png" alt="Linked milestone" width="70%">

- Earning or losing a milestone shows a notification and, optionally, a chat card whispered to Gamemasters.  It can be clicked to open the Group actor, the Milestone in the Milestone list, or the Milestone table, and also notes the party's progress towards the next level.

<img src="docs/images/Milestone-chat-card.png" alt="Milestone chat card" width="40%">

Milestones are visible to Gamemasters only, and this module's Milestone tracking functionality can be turned off with the **Track Milestones in Journals** setting.

## NPC Scheduler

AHD describes the Routines that each NPC follows in their biography text, including some randomized behavior and some routines that depend on what other NPCs are doing.  It is very creative and fun to imagine, but as a practical matter it is very difficult for the GM to remember what each NPC is supposed to be doing at a given time of day, let alone how they should be interacting, and then move them all to the desired locations across floors and scenes.

To that end, this module also includes a scheduler script that moves the manor household's NPC tokens and selected monsters to where their daily routine schedules put them at that time of day, randomizing and setting dependencies where appropriate. Settings has a button to create a macro in your sidebar which calls the script.  This macro can be dragged to your hotbar if desired.  The scheduler can also be opened directly in the console or by your own scripts with `game.modules.get("ahd-renown").api.schedule()`.

<img src="docs/images/Scheduler.png" alt="AHD NPC Scheduler" width="70%"> 

The scheduler defaults to the period matching the current world time. First, optionally adjust the period and story state:
- **Manor Wights** (Ruined realm): how many remain, and whether the Groundskeeper's Cottage is destroyed. Wights are always placed hidden, so you reveal them only when you want. By day they rest inside the cottage (or shelter in the manor's dark rooms if the cottage is destroyed); from Dinner on they patrol in groups at up to four randomized posts, depending on their number remaining: the fountain at the center of the grounds, the first-floor hallway intersection, outside the front door, and the second-floor Eastern Hallway.
- **Tymnas's Status**: Not freed (Shadeward) or Freed (Feyward). "Keep current" uses the last applied choice, or Freed once his token is manually moved from Shadeward to a Feyward scene.
- **Elscieth / Sylvaria**: which form is active, or slain.
- **Greenhouse Wraiths** (the Shiftless Dead): Hidden (the quest to remove them has not yet been offered by Vivesna), Alive (so they block greenhouse access), or Dead. Hidden and Alive hide or show the hostile wraith, specter and shadow tokens at their three locations; Alive also keeps Tymnas and Vivesna out of the greenhouse.

Once you've adjusted these options as desired, then preview the resulting NPC moves by clicking one of the buttons on the bottom of the dialog:
- **Preview Saved Plan** reuses the random choices already made for that day (if any), given the current period and story state, so the household stays put if you run it multiple times. 
- Alternately, **Preview New Plan** rolls new randomized choices.
- The preview lists every related token placement; nothing changes until you click **Apply this plan** in the next dialog.
- **Undo last apply** restores the tokens, visibility, and story state from before the last apply, in case you need to revert the moves.

If an NPC has more tokens than expected in a realm, the preview will not allow you to apply the changes, and it will list each token's scene, level and position so you can remove the stray copies then try again. NPCs at 0 HP are ignored.

The preview will generate a table of NPC moves:

<img src="docs/images/Scheduler-preview.png" alt="AHD NPC Scheduler Preview" width="70%"> 

Click "Apply this plan" to implement the changes shown.  The Apply button will be disabled there are any issues, and it will fail with a warning message if anything changed while the preview was open; you'll need to return to the macro and try again (pause the game if needed).

## Index of Darius' Journal

As a quality of life aid to the GM, if selected in the settings, an extra page will be added to the beginning of "The Journal of Lord Darius Corvinarus" from the Appendix, showing and linking to each journal entry where these pages of his journal can be found by the players.  

<img src="docs/images/Darius-index.png" alt="Index of Darius' Journals" width="70%"> 

Note that three of these journal entries do not appear anywhere in the adventure for the players to find.  As a GM you should feel free to place them anywhere you feel is useful.

## Settings

Settings are grouped into sections:

<img src="docs/images/Renown-settings.png" alt="Renown settings" width="70%"> 

- **Add Renown Buttons to Journals**: on by default, generally required for this module to work with Renown.
- **Journal Buttons Shown**: All Buttons (default) / Approval + Renown Only.
- **Outline Mutually Exclusive Outcomes**: None / Faction Descriptions / Faction Descriptions and Journals (default). Once one of a set of mutually exclusive outcomes is applied, the set is boxed. In journals the box spans the page text between the outcomes, so it can include unrelated buttons.
- **Enforce Mutually Exclusive Outcomes**: on by default.
- **Renown Chat Cards**: Off / Gamemasters Only / Everyone (default).

<img src="docs/images/Milestone-settings.png" alt="Milestone settings" width="70%"> 

- **Track Milestones in Journals**: on by default. Shows which milestones the party has earned on the Milestones and Advancement page, and adds milestone buttons to journals where they award milestone points (Gamemasters only).
- **Milestone Chat Cards**: on by default. Whispers Gamemasters when the party earns or loses a milestone.

<img src="docs/images/QOL-settings.png" alt="QOL settings" width="70%"> 

- **Index Darius' Journal Pages**: off by default. When turned on, adds a Gamemaster-only page at the top of *The Journal of Lord Darius Corvinarus* listing where each of its pages is found, linking to both the page and the room section where it's found. Turning it off deletes that page. This is the only setting that changes an AHD document.

## Notes

- Changing the party actor offers to move the existing renown items to the new party. Approval is not changed.
- Deleting a Renown item directly from the party sheet removes the renown but does not reverse approval.
- AHD caps approval at ±10 before applying each change; renown has no cap. Removing an outcome that was applied while an NPC was at the cap can therefore leave approval and renown different. The tracker warning explains this case.

## Credits

- The NPC scheduler is adapted from a macro shared on the community AHD Discord: the original idea and first version by Scyrizu, polished by Una, extended by Acceptance, then further enhanced by this module.

## Legal

*A House Divided* and Foundry Virtual Tabletop © Foundry Gaming, LLC. All rights reserved. This module is an unofficial fan project. It is not affiliated with, endorsed by, or sponsored by Foundry Gaming, LLC, and claims no ownership of *A House Divided*, Foundry Virtual Tabletop, or their trademarks.

To identify and link to the adventure's approval changes, this module includes short references to *A House Divided*: journal page and section titles, brief outcome labels (some as they appear in the adventure, some reworded or written for this module), approval values, and the IDs of the adventure's journal pages and actors. It does not include the adventure's narrative text, maps, or art, and it only works with your own purchased copy of *A House Divided*.

Dungeons & Dragons and D&D are trademarks of Wizards of the Coast LLC. This module is not affiliated with or endorsed by Wizards of the Coast.

## Development

- `npm test` runs the unit tests (Node 22+, no dependencies needed).
- In-world integration tests run with the [Quench](https://foundryvtt.com/packages/quench) module. Use a test world.
