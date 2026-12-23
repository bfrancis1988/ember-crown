# Design-change request: ask for a store rating after a win

Written by the App Desk on Dec 23, 2026. Proposal only: no code until Brad decides.

## Problem

Neither store shows a rating for Ember Crown (App Store: "not enough ratings or reviews"; Google Play: 10+ downloads, no rating shown; both read Dec 23, 2026). The app never asks: there is no review prompt in the code.

## Proposed change

Use the phone's own rating pop-up (Apple's and Google's, through `expo-store-review`). We never build our own rating screen.

**When.** After a win in Solo, Campaign or Battle Mode, once the reward is claimed and the player taps the button to leave the results screen. The pop-up opens on the next screen, so it never covers rewards.

**Who.** All of these must be true:

- At least 5 lifetime wins (`player_stats.total_wins`, already kept by the server; the tutorial doesn't count).
- The match just finished was a win, and claiming it showed no error.
- No rewarded ad was watched on that results screen.
- The guest "save your progress" pop-up isn't showing. It keeps priority.

**How often.** At most once every 60 days, and at most once per app version. The last date and version are saved on the phone (AsyncStorage is already installed), so no server or rules change.

**Never.**

- Offer coins, shards, keys or anything else for a rating.
- Ask "Are you enjoying the game?" first, or send only happy players to the store. Google and Expo both say not to ask questions before the pop-up.
- Say in the app that a rating was given. The stores don't tell us.

**Optional extra.** A "Rate Ember Crown" row in Settings that opens the store page. It must be a link, not the pop-up: Google says a button shouldn't trigger the pop-up, because it may not appear.

## Expected effect

More players see a rating request at a good moment. We can't promise a number: the stores decide whether the pop-up really appears, and with 10+ downloads the first ratings will be slow. Installs still matter more.

## Risks

| Risk | How it's handled |
|---|---|
| Players find it annoying | 5-win minimum, 60-day gap, once per version |
| The store silently skips it | Expected. Google sets a changing quota (asking more than about once a month may show nothing). Apple limits it too; its limit is to be re-checked when this is built |
| Two pop-ups at once | The save-progress pop-up wins; the rating waits for a later win |
| Needs a new app build | `expo-store-review` is native code, so it ships in the next store version, not as a server change |

## Size

Small: one helper file, one call when leaving the results screen, one package.

## Brad decides

1. Build it: yes or no?
2. Is 5 wins the right first ask? (Options: 3 reaches more players; 10 asks only regulars.)
3. Add the Settings link too?

## Phone test steps (once built)

1. Android: install from the Play **internal test track** (Google doesn't enforce the quota there). iPhone: use a development build; the prompt is not available in TestFlight.
2. On an account with 4 wins, win a solo match, claim, tap Return Home: the rating pop-up shows on Home.
3. Win again straight away: no pop-up.
4. Lose a match on a fresh account that has 5 wins: no pop-up.
5. As a guest on the first solo win: only the save-progress pop-up shows.

## Sources

- https://docs.expo.dev/versions/latest/sdk/storereview/
- https://developer.android.com/guide/playcore/in-app-review
- https://developer.android.com/guide/playcore/in-app-review/test
