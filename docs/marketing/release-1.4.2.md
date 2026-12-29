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
> • Clearer messages when you leave a match or skip the tutorial.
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
- First-ten-minutes #6: tutorial tips you dismiss are saved on the phone, per
  account. Not done from #6: trimming the Lane Power tip's wording.
- First-ten-minutes #9: funnel events in Firebase Analytics, once per player:
  `faction_picked`, `commander_picked`, `tutorial_started`, `tutorial_skipped`,
  `first_win` (any mode but the tutorial). `first_match` already covered the
  first Solo match.

Reading the numbers: skipping the tutorial no longer counts as
`tutorial_complete`, so that number drops from this version on. Players from
before 1.4.2 send `first_win` on their next win, so judge the funnel on new
players only.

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
5. Start a Solo match and tap Retreat. The message says you can't come back to
   this match. Keep Playing stays in the match; Leave Match goes to Home.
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

## Before building

1. Deploy functions (`deleteUserAccount` changed).
2. Bump the version in both `app.json` and `android/app/build.gradle`.
