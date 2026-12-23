# Ember Crown: the first ten minutes (proposals)

Written by the App Desk on Dec 23, 2026 from the code on `claude/ember/screens-redesign` (commit a11f5ca). Copied from the review doc (https://claude.ai/artifact/5b5mPfK4RrX8vQ2318ik52). Proposals only: nothing here is built, and each fix waits for Brad's call.

## The path a new player walks today

1. **Cold launch.** Native splash (crown icon), then the full title poster until sign-in, fonts and profile load. It stays at least 1.2 s and fades over 0.4 s. A 4 s failsafe hides it if loading stalls.
2. **Login screen.** Email, Google, Apple, or Try as Guest.
3. **Home, step 0.** "Your campaign begins with a choice." One button: Choose Your Faction.
4. **Faction picker.** Saves step 2, then goes **back to Home**.
5. **Home, step 2.** "A leader is needed." One button: Choose Your Commander.
6. **Commander picker.** Saves step 3, then goes **back to Home** again.
7. **Home, step 3.** "Forging your destiny…" spinner while the server grants the starter deck and coins.
8. **Home, full layout.** The tutorial is only a small Tutorial shortcut tile. Nothing sends the player into it.
9. **Tutorial intro.** Begin Tutorial / Skip Tutorial / "New to CCGs? Read the rules first."
10. **Tutorial match.** 3 rounds against a scripted bot, with 8 one-time tips.
11. **Match complete.** Tutorial reward claim, then back to Home.
12. **Matches 2 and 3.** Home → Battle tab → Solo (or Campaign).

## What's confusing or slow, with proposed fixes

| # | Where | Problem | Proposed fix | Size |
|---|---|---|---|---|
| 1 | Cold launch | The poster gives no sign of progress, so on a slow network it can sit up to 4 s looking frozen. If sign-in is still loading when the failsafe fires, it fades to a plain spinner on black. | Add a small "Loading…" line or ember shimmer on the poster after 1.5 s, and keep the poster (not the bare spinner) up while sign-in finishes. | Small, no gameplay change |
| 2 | Faction → Commander | Two trips back to a nearly empty Home between pickers. Feels like the app lost its place. | Go straight from faction picker to commander picker, and from commander picker straight to "Forging your destiny". | Small |
| 3 | After onboarding | The player lands on the full Home and has to find the small Tutorial tile. Many will tap Battle and play without knowing the lanes. | After "Forging your destiny", open the Tutorial intro (still skippable), or make Tutorial the big hero card on Home until done or skipped. | Small; **Brad decides** which |
| 4 | Retreat during a match | The Retreat warning shows developer text to players: "will not update Firestore yet — the match becomes orphaned." The match is left hanging. | Plain words: "Leave this match? It will count as a loss." or "Leave for now? You can come back from Home." (with #5). | Copy small; the loss rule is **Brad decides** |
| 5 | Leaving or closing mid-match | No way back into an in-progress match. A call, notification or the phone killing the app loses the match. | A **Resume match** card on Home and Battle when the player has an in_progress match, opening it. Optional Abandon link. | Medium (query + card; check Firestore index) |
| 6 | Tutorial tips | Shown tips are kept only in memory, so an app restart mid-tutorial repeats all 8. The Lane Power tip explains green, gold and red before gold or red have appeared. | Save shown tips (profile or local storage). Trim Lane Power to green; explain gold with the Commander tip and red with the Spell tip. | Small |
| 7 | Tutorial skip | "The tutorial will not be available again" makes Skip feel risky. | "You'll still get your starting rewards. How to Play is always on Home." | Copy only |
| 8 | Matches 2-3 | After the tutorial reward the player is dropped on Home with no next step. | Add "Play your first battle" on the tutorial-complete screen. **Brad decides** Solo or Campaign stage 1. | Small |
| 9 | Measuring it | Only tutorial-complete is logged on this path, so drop-off can't be seen. | Log faction picked, commander picked, tutorial started/skipped, first solo match, first win. | Small |

## Suggested build order (one per run, once decided)

1. Retreat copy (#4) and skip copy (#7).
2. Pickers without the Home bounces (#2).
3. Resume match card (#5).
4. Tutorial entry (#3) and first-battle button (#8), after Brad picks.
5. Splash progress line (#1), tips memory (#6), funnel events (#9).

## Open calls for Brad

- **#3:** auto-open the tutorial after onboarding, or a big Tutorial card on Home?
- **#4:** does leaving a match count as a loss, or can it be resumed later?
- **#8:** is the first real match Solo or Campaign stage 1?

## Phone test steps (once built)

1. Fresh install, Try as Guest: pick faction and commander; you never see the bare Home in between.
2. Start the tutorial, close the app from the app switcher, reopen: Home shows Resume match and tips don't repeat.
3. In a solo match tap Retreat: the warning uses plain words.
4. Finish the tutorial: the next button offers your first battle.
