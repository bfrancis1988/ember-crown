# Ember Crown 1.4.2: What's new draft and phone test

Draft, Dec 28, 2026. Not built or released. It goes out after 1.4.1. The
version numbers still need bumping when Brad decides to build it.

## What's new (draft, both stores)

> A smoother start and easier account control.
>
> • New players go straight from choosing a faction to choosing a commander.
> • The tutorial now opens by itself for new players, and you can still skip it.
> • A loading message on the title screen, so a slow start no longer looks frozen.
> • Tutorial tips you've already read don't repeat if you close the app.
> • Leaving a match now counts as a loss, and the game tells you before you go.
> • Finish the tutorial and go straight into your first battle.
> • A clearer message when you skip the tutorial.
> • You can delete your account and all its data from Settings, whether you play as a guest or sign in with email, Google or Apple.

## What's in the branch

- Everything in 1.4.1 (`claude/ember/ad-rewards`)
- Account deletion for every sign-in type (`claude/ember/delete-account`)
- A check that stops Android release builds with the wrong AdMob app ID
  (`claude/ember/ad-id-check`)
- First-ten-minutes fixes #2 (pickers), #4 (Retreat words) and #7 (skip words)
- First-ten-minutes #1: a "Loading…" line on the title poster after 1.5 seconds.
  The phone's crown icon now gives way to the poster as soon as the poster is
  drawn, and the poster stays up until sign-in finishes.
- First-ten-minutes #3: the Tutorial intro opens by itself after "Forging your
  destiny", once per account on the phone. It is still skippable. Players who
  finished onboarding before 1.4.2 don't get it; they keep the Tutorial tile.
- First-ten-minutes #4, Brad's call of Dec 29: choosing to leave a match counts
  as a loss. Retreat and Android's back button both ask first, and the iPhone
  back swipe is off during a match. New server function: `leaveMatch`.
- First-ten-minutes #8, Brad's call of Dec 29: the tutorial-complete screen
  offers "Play your first battle", which starts a Solo match. "Continue to Home"
  is still there.
- First-ten-minutes #6: tutorial tips you dismiss are saved on the phone, per
  account. Not done from #6: trimming the Lane Power tip's wording.
- First-ten-minutes #9: funnel events in Firebase Analytics, once per player:
  `faction_picked`, `commander_picked`, `tutorial_started`, `tutorial_skipped`,
  `first_win` (any mode but the tutorial). `first_match` already covered the
  first Solo match.
- Store rating pop-up, Brad's call of Dec 29: the phone's own pop-up, from 3
  lifetime wins. Design: `docs/proposals/rating-prompt.md` on
  `claude/ember/first-ten-minutes`, without the Settings link.

Reading the numbers: skipping the tutorial no longer counts as
`tutorial_complete`, so that number drops from this version on. Players from
before 1.4.2 send `first_win` on their next win, so judge the funnel on new
players only.

## How leaving works

- The loss goes on the player's record, match history, Battle Mode rank (same
  rule as any loss) and the hidden AI level (same as any loss).
- It pays no coins, shards or XP and moves no quests or event goals. Otherwise
  starting and leaving matches would be a way to collect rewards.
- Leaving a campaign match is recorded as a loss. Finishing and losing one
  isn't always recorded today: only if the player watches the reward ad.
- The tutorial never counts. Its message says so.
- If the phone is offline, the loss can't be saved, so the player stays in the
  match and can try again.
- **Not a loss:** a phone call, a crash, or the app closing (#5, not decided).
  Today nothing is recorded. The player can't get back into the match, and the
  server deletes it at the nightly cleanup once it is 12 hours old.

## How the rating pop-up works

- It can open about 1.5 seconds after the player leaves the results screen of a
  Solo, Campaign or Battle Mode win. The Boss Gauntlet and Battle Again don't
  ask, but Boss Gauntlet wins do count toward the 3.
- At most every 60 days and once per app version on a phone. No reward, and no
  question from us first.
- It is skipped, and waits for a later win, if an ad played on that
  screen, a claim failed, or the save-progress, level-up or new-tier pop-up is
  showing.
- The app counts a request as asked even if the store shows nothing. The stores
  limit how often it appears and don't tell us.

## Known issue, not changed

Several tutorial tips can come due at the same moment (for example, right after
the first card is played), and only the last one shows. Tips that were never
read are not saved as read, so they can still appear in a later tutorial match.
Showing them one after another is a small fix for a later run.

## Phone test steps

Use a throwaway account, not your own.

1. Fresh install, Try as Guest, choose a faction. The commander picker opens
   next. You should not see Home or "No faction selected" in between.
2. Choose a commander. "Forging your destiny" shows, then the Tutorial intro
   opens by itself. The full Home should not flash in between.
3. Go back with the phone's back button or swipe. The full Home shows. Close the
   app fully and reopen it: Home shows and the tutorial does not open by itself.
4. Open the Tutorial tile and tap Skip Tutorial. The message says you still get your
   starting rewards. Skip, then check that 100 coins, 1 shard and 1 key were
   added.
5. Note your losses on the Record tab. Start a Solo match and tap Retreat. The
   message says "Leave this match? It will count as a loss." Keep Playing stays;
   Leave Match goes to Home. Record shows one more loss, and your coins are the
   same. This needs `leaveMatch` deployed first.
6. Close the app fully, turn on a slow connection, and open it. The title
   poster shows, then "Loading…" near the bottom, then the app. No bare spinner
   on black.
7. On a new guest account, let the tutorial open, tap Begin Tutorial and dismiss the first two tips.
   Close the app fully, reopen it and start the tutorial again. Those two tips
   don't come back; ones you haven't read still do.
8. Settings, delete the guest account (type DELETE). You end up signed out.
   This needs the updated `deleteUserAccount` function deployed first.
9. Update over an account that already finished onboarding (your own is fine for
   this one). The tutorial does not open by itself.
10. In a match on Android, press the back button: the same question appears. On
    iPhone, swiping from the left edge does nothing.
11. Turn on airplane mode in a match, tap Retreat, then Leave Match. A message
    says the result wasn't saved. Turn airplane mode off and tap Try Again: you
    go to Home with one loss, not two.
12. Finish the tutorial and tap Complete Tutorial. Tap "Play your first battle":
    a Solo match opens with a fresh board and no tutorial tips. On another new
    account, "Continue to Home" goes to Home.
13. In the tutorial, tap Retreat. The message says it won't count as a loss.
14. Rating, Android: install from the Play **internal test track**. On an account
    with 2 wins, win a Solo match, claim without an ad and tap Return Home. The
    rating pop-up shows on Home. If a level-up shows instead, win once more.
15. Win again straight away: no rating pop-up.
16. On a phone that hasn't asked yet, with 3 or more wins: lose a match, then win
    one using the ad. No rating pop-up either time.
17. Rating, iPhone: use a development build. Apple doesn't show it in TestFlight.

## Before building

1. Deploy functions first (`deleteUserAccount` changed, `leaveMatch` is new).
   Without `leaveMatch`, players can't leave a match from the new app.
2. `expo-store-review` is new native code, so the rating pop-up needs this new
   app build. It has no server part.
3. Bump the version in both `app.json` and `android/app/build.gradle`.
