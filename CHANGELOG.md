# Changelog

## v1.4.2 — unreleased

### A smoother first ten minutes

- After choosing a faction, new players go straight to choosing a commander,
  then to "Forging your destiny". No more stops on an empty Home in between.
- The Retreat warning is in plain words: leaving means you can't come back to
  that match.
- The Skip Tutorial message now says you still get your starting rewards and
  that How to Play is always on Home.

### Account deletion

- Works for guest, email, Google and Apple players, and erases all of a
  player's data.

### Notes

- Deploy functions first: `deleteUserAccount` changed.
- Android release builds now stop if the AdMob app ID in the local
  AndroidManifest.xml doesn't match app.json.

## v1.4.1 — unreleased

### Better ad rewards (Brad, Dec 23, 2026)

- Free Common Summon: watch an ad, one every 4 hours (Forge, Summon tab).
- Swap a daily quest: watch an ad to replace an unfinished daily, up to 3
  a day (Quests screen).
- Solo, Battle Mode and event-boss matches with an ad pay 130 coins for a
  win (was 97) and 40 for a loss (was 7). The buttons now show the amount.
  The old "Double Rewards" button paid 1.5x.
- Campaign ad rewards are unchanged; the win button now says +50%.
- If the connection drops after an ad, the free summon or swap can be
  retried without watching another one.
- Failed ads are logged to Analytics as `ad_failed` with AdMob's reason.

### Events: 4 daily goals, 4 weekly events, Season Marks (Brad, Dec 23, 2026)

- Four daily goals at a time, with a new set every 6 hours (midnight, 6 AM,
  noon, 6 PM on the player's phone). One ad a day resets them early.
- All four weekly events run every week, instead of taking turns.
- Goals pay a few coins plus Season Marks. Marks fill a five-step season
  reward track that ends in the season chest and a badge. The track is
  finite, so more goals don't flood the economy. This replaces "finish 3 of
  4 weekly events" as the way to earn the chest.
- Goal rewards show the doubled amount while Frostfall runs.
- Balance check (scripts/simulateEventEconomy.ts), regular player: events add
  16% coins and 78% shards, against 11% and 70% in 1.4.0.
- 1.4.0 apps keep working: they show one open daily and one weekly.

### New look, part 2

- Campaign: faction art banners, a drawn stage path, and a stage screen with
  the opponent's portrait, boss rules and reward icons.
- Events, Quests and the Home quest panel match the Battle tab.

### Battle tab

- Each mode is an art banner with a drawn icon and a clear button; the rank
  panel shows a tier emblem and how many wins to the next tier.
- When Solo can't start (no commander after switching factions, or an
  unfinished deck), its button now goes to the Guild Hall to fix it.

### Notes

- Deploy functions first: new `swapDailyQuest` and `resetDailyEvents`, changed
  `summonCard`, `claimMatchRewardsWithAd` and `syncEventState`. The app buttons depend on them.
- All ad numbers are in functions/src/lib/adRewards.ts, mirrored in
  src/lib/adRewards.ts (a test checks they match).

## v1.4.0 — unreleased

### New features

- Events. A daily event that changes each day of the week, a weekly
  event that rotates every week (Faction War, Boss Gauntlet, Forge Week,
  Lane Lord), and a 4-week season: finish 3 of 4 weekly events for a
  season chest and a badge. Titles at 3, 6 and 13 badges.
- Boss Gauntlet: on boss weeks, fight that week's boss from the Events
  screen. Bosses use existing cards with campaign-style boss rules.
- Holiday events (Frostfall, The Greening, Crown Day, Summer Siege,
  Night of the Hallow, Ashes of the Crown) sit on top of the loops.
- Days and weeks follow the player's own time zone. Bonuses are paid
  automatically when a goal is met.

### Smarter opponents

- The bot now reads the board: optimal-lane bonuses, lane curses, Rally,
  Cleave and Swarm. It aims Curse and Cleanse where they matter, uses its
  commander, saves cards in early rounds and passes tactically.
- Campaign difficulty climbs with each stage, peaks at the boss, and is
  higher in later factions.
- Solo, Battle Mode and event bosses adapt to the player: a hidden level
  rises a little after a win and falls a little more after a loss, so the
  bot settles where the player wins a bit more than half the time. The bot
  also eases off when it's ahead in a match and pushes when it's behind.
- The bot replies faster: the app asks for its move right away (new
  `runBotTurn` function) instead of waiting for the database trigger, and
  its first turn no longer stalls when it wins the coin flip.

### New look

- Battle screen: one framed row per lane with both sides, a score shield
  and a Winning / Tied / Losing tag; power gems ringed gold (yours) or ember
  (opponent's); crown VP pill, turn ribbon and a bold Pass button.
- Home: player strip with a settings gear, currency bar, commander card
  with a deck-ready chip, a big Battle button, events, quests, shortcuts.
  Logout now lives in Settings only.
- Guild Hall: the card collection gets most of the screen; commander and
  saved decks open in sheets; Save updates the deck you're on.
- Forge: currency bar (tap a currency to see what it's for), Summon | Craft
  tabs; each summon shows its drop rates and how many you can afford.
- Summons play the crystal animation every time (it was only on a
  developer test button), with plain error messages.
- Cinzel display font and one drawn icon set in place of emoji.

### Fixes from the Dec 2026 playtest

- Summon no longer fails with "INTERNAL" when a pull unlocks a faction.
- Solo Match counts only the active faction's deck (was "15 cards
  (currently 30)" with two finished faction decks).
- Full-screen title splash while the app loads; Android's system splash
  shows the crown icon.
- Commander portraits show faces (Guild Hall, battle, library, onboarding).
- Battle screen: your commander, Pass and your hand stay pinned at the
  bottom; only the lanes scroll.

### Notes

- Deploy functions before releasing the app (`runBotTurn` must exist).
  Run `node scripts/generate-splash-logo.cjs` before the Android build.
- Everything is off until `config/live` is switched on
  (`npx tsx scripts/setEventSwitch.ts --on`). Server-side event content
  lives in functions/src/events/eventDefinitions.ts.
- Built on top of 1.3.2 (versionCode 23, iOS build 18).

## v1.3.2 — 2026-06-19

### Polish

- Dark-fantasy visual styling pass on the Forge and Battle card
  panels: richer accent borders, deep gradient fills, and a soft
  accent-colored glow so cards lift off the background. Forge
  summon banners are tinted by rarity tier; Battle cards keep
  their own identity colors (rank tier, faction, mode). Cosmetic
  only — no gameplay, economy, or balance changes.

## v1.3.1 — 2026-06-13

### New features

- Sign in with Apple, available on the login screen and the Save
  Progress prompt (iOS).

## v1.3.0 — 2026-06-12

### New features

- Player levels: earn XP from every match — win or lose — and
  level up. Your level and progress show on the home screen and
  your Record.
- Level rewards track: every level grants coins, with shards and
  keys at milestones. Every 5th level unlocks a brand-new
  commander — 12 new commanders to earn, two per faction.
- Ranked Battle Mode: climb six tiers from Bronze to Emerald.
  Wins earn rank points, and a tier you reach is never lost.
  Below Platinum, losses cost nothing.
- Ascended boss legendaries: six exclusive legendary cards — one
  per faction — earned only through the ranked ladder. Your first
  Battle Mode win grants the first; each new tier grants another.
  They can never be summoned, crafted, or destroyed.
- New cards in summons: four new units join the summon pool —
  Mechanic, Shieldwarden, Looter Ghoul, and Necromancer.

### Changes

- Match results now show XP earned, plus rank points on Battle
  Mode wins.
- Battle Mode opponents now scale with your rank tier.
- Existing players: your past matches count. You'll start at the
  level your match history already earned, with all those level
  rewards waiting to claim.

## v1.2.1 — 2026-05-29

### New features

- Sign in with Google. Sign up or sign in using your Google
  account on the login screen, or upgrade a guest account to
  Google from the "Save Progress" prompt.
- Browse all commanders. The Card Library now includes a
  Commanders section so you can see every commander across all
  factions. In the Guild Hall, long-press a commander to view
  its details.

### Changes

- Quest swap: the "win without losing cards" daily quest has
  been replaced with "win 3 matches in a row" — a better fit
  for lane-based play. Solo and Battle Mode wins count toward
  the streak.

### Polish

- Bigger, more prominent splash screen logo on both iOS and
  Android.
- Password reset emails now mention checking the spam folder.

### Stability

- Fixed a startup crash on certain Android devices.
- Various reliability improvements.

## v1.2.0 — 2026-05-26

### New features

- Commander passives are now active. Activating a commander
  grants a lane-based passive that lasts the rest of the match:
  - Melee commanders: your Melee lane ignores debuffs
  - Ranged commanders: +1 card at the start of every subsequent
    round
  - Siege commanders: +2 power to your highest-power Siege unit,
    recalculated each turn
- Match history is now tracked per player. Every completed match
  records its outcome, faction, commander, and key stats. This
  enables future contests, leaderboards, and detailed stat
  breakdowns.

### Fixes

- Ad-claimed matches now count toward player_stats and quest
  progress (a 1.1.0 gap)

### Public launch

This is the first release available on the Google Play production
track, marking Ember Crown's public Android launch.

## v1.1.1 — 2026-05-23

### Bug fixes

- Match reward claiming now succeeds correctly. (Previously, claims
  after the 1.1.0 update could fail with an "internal error" message
  due to a Firestore quirk in the quest tracking code.)

## v1.1.0 — 2026-05-23

### New features

- Daily and weekly quest system. Complete quests to earn coins,
  shards, and keys.
- Brand new summon animation with rarity-themed crystal effects.

### Animation polish

- Cards now fly from your hand to the lane when played.
- Damage and healing numbers float above affected cards.
- Card power numbers smoothly transition color when buffed or
  debuffed.
- Lane debuffs now pulse to draw attention.

### Bug fixes (from 1.0.7)

- Cleave now properly damages enemy units.
- Ritual now properly grants the played card a power bonus.

### Match record fix

Your Record screen now correctly tracks lifetime match totals.
Previously, completed matches were being archived from our servers
after 12 hours, which caused your win count to slowly shrink over
time. Now every match is permanently recorded the moment it ends.

Note: counts shown are matches played from 1.1.0 forward. Earlier
matches couldn't be recovered.

## v1.0.7 — 2026-05-21

### Bug fixes

- Cleave now properly damages enemy units (previously, non-lethal
  Cleave damage was being reverted).
- Ritual now properly grants the played card a power bonus from
  sacrificed allies (previously, the bonus was being lost).
- Removed unused visual code from card rendering.

## v1.0.6 — 2026-05-19

### Polish

- Splash screen now displays correctly across all devices.
- Card status effects (buffs, debuffs, curses) now fade in with a
  subtle pulse to draw attention.
- Lane debuff indicators now have a gentle pulse animation while
  active.

## v1.0.5 — 2026-05-18

### Balance update

- Adjusted match and campaign rewards for better long-term progression.
- Win streaks now grant bonus shards, rewarding consistent play.
- Summon prices and rare banner odds retuned for a more balanced pull experience.
- Ad reward values rebalanced.
- Behind-the-scenes migration ensures existing campaign progress carries over fairly.

### Internal

- Added test coverage for economy systems.

## v1.0.4 — 2026-05-17

- Added Card Library button to the home screen for quick deck reference.

## v1.0.3 — 2026-05-15

### Tutorial improvements

- Tutorial tooltips now appear at the right moments — when you need
  to know, not after you've already done it.
- New "It's your turn" prompt explains tap-to-select.
- New optimal lane hint points out the green-glowing lane when you
  select a unit.
- The Pass button is now explained when the enemy passes (instead
  of after you accidentally tap it).
- The Commander tooltip now appears once your commander is buffing
  your lanes, with clear "tap your Commander" direction.
- Spell card hint explains that effects vary and to read each card.
- Several wording fixes: tutorial no longer says "drag" when the UI
  is tap-based.

### AI difficulty fixes

- Solo and campaign AI opponents now cap their deck rarity at the
  highest rarity in your active deck, not your inventory. Pulling a
  Legendary in a faction you don't play no longer makes your starter
  matches unwinnable.

### Internal

- Removed dead tutorial_complete tooltip code.

## v1.0.2 — 2026-05-14

### New: Play as Guest

- Added a "Try as Guest" option on the sign-in screen
- Guests can access the full single-player experience: tutorial, solo
  matches, campaign, deck building, and the card library
- Battle Mode (async multiplayer) still requires an account
- Guests are reminded at key moments that creating an account preserves
  their progress
- A "Save Progress" button on the home screen lets guests upgrade
  anytime, keeping all their progress

### Internal

- Firebase Anonymous Auth support
- linkWithCredential flow for guest-to-account upgrades

## v1.0.1 (Update 1) — 2026-05-13

### Battle Mode improvements
- Card thumbnails now show base power alongside current power
- Long-press a card in your hand to see full art and details mid-match
- Lane indicator highlights the optimal lane when a card is selected

### Bug fixes (Cloud Functions)
- Fixed potential double-credit exploit in match reward claiming
- Fixed cleanup of completed solo/campaign/battle-mode matches (Firestore growth)
- Fixed cleanup of cancelled matches from account deletion
- Made commander activation transactional to prevent rare double-fire

### Internal
- MatchStatus type now includes 'cancelled' state
