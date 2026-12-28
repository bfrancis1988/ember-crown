# Ember Crown 1.4.2: What's new draft and phone test

Draft, Dec 28, 2026. Not built or released. It goes out after 1.4.1. The
version numbers still need bumping when Brad decides to build it.

## What's new (draft, both stores)

> A smoother start and easier account control.
>
> • New players go straight from choosing a faction to choosing a commander.
> • Clearer messages when you leave a match or skip the tutorial.
> • You can delete your account and all its data from Settings, whether you play as a guest or sign in with email, Google or Apple.

More first-ten-minutes fixes are planned for this version. Update this text
when they are in.

## What's in the branch

- Everything in 1.4.1 (`claude/ember/ad-rewards`)
- Account deletion for every sign-in type (`claude/ember/delete-account`)
- A check that stops Android release builds with the wrong AdMob app ID
  (`claude/ember/ad-id-check`)
- First-ten-minutes fixes #2 (pickers), #4 (Retreat words) and #7 (skip words)

## Phone test steps

Use a throwaway account, not your own.

1. Fresh install, Try as Guest, choose a faction. The commander picker opens
   next. You should not see Home or "No faction selected" in between.
2. Choose a commander. "Forging your destiny" shows, then the full Home.
3. Open Tutorial and tap Skip Tutorial. The message says you still get your
   starting rewards. Skip, then check that 100 coins, 1 shard and 1 key were
   added.
4. Start a Solo match and tap Retreat. The message says you can't come back to
   this match. Keep Playing stays in the match; Leave Match goes to Home.
5. Settings, delete the guest account (type DELETE). You end up signed out.
   This needs the updated `deleteUserAccount` function deployed first.

## Before building

1. Deploy functions (`deleteUserAccount` changed).
2. Bump the version in both `app.json` and `android/app/build.gradle`.
