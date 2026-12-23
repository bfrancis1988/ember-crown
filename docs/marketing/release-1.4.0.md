# Ember Crown 1.4.0 release kit

Copied by the App Desk on Dec 23, 2026 from the Ember Crown section of the marketing doc for the week of Dec 20 (https://claude.ai/artifact/DNPvDVPFBKJq3B2FMqLDLA), checked against the code. Changes are listed at the bottom.

**Status:** live on both stores. Google Play was updated Dec 21, 2026; the App Store showed 1.4.0 as "2d ago" on Dec 23.

## Check first: is the event switch on?

Both live store pages already promise daily and weekly events, a season chest and Frostfall. In the code, events stay hidden until `config/live` is switched on. This run can't see whether that has been done. If the Events screen is empty on your phone, run this from the repo root on your PC:

    npx tsx scripts/setEventSwitch.ts --status
    npx tsx scripts/setEventSwitch.ts --on
    npx tsx scripts/setEventSwitch.ts --special frostfall

Hold every event post and card below until the Events screen shows Frostfall. To end Frostfall later: `--special none`.

## What's new

> Events arrive: daily and weekly events, season chests and Frostfall, our first winter event. A new look for Home, Guild Hall, Forge and battles, smarter opponents, and playtest fixes.

Both stores already carry their own longer 1.4.0 text. Use this short version for posts; no store edit is needed.

## Frostfall: Google Play promotional content and App Store in-app event

Frostfall doubles the coin bonus from daily events. **Dates are Brad's to set**; the marketing doc suggested about two weeks. Submit both cards about a week before the start date.

| Field | Text |
|---|---|
| Event name (30 max) | Frostfall |
| Short description (50 max) | Double daily event bonuses all through Frostfall |
| Long description (120 max) | Ember Crown’s first winter event. Finish daily events to earn double the usual coins, all through Frostfall. |
| App Store badge | Special Event |
| Play promotion type | Limited-time event |
| Image | Frost-tinted battle screen, no text in the image |
| Start and end | Brad to set |

## Screenshot plan (8, portrait, one-line captions)

| # | Screen | Caption |
|---|---|---|
| 1 | Battle screen mid-match, lanes close | Three lanes. One crown. |
| 2 | Summon crystal animation, legendary reveal | Summon legendary cards |
| 3 | Guild Hall collection, full grid | 144+ cards across six factions |
| 4 | Faction picker or six faction crests | Pick your faction |
| 5 | Campaign map or boss stage | A story campaign, boss by boss |
| 6 | Events screen with the weekly event and season chest | New events every day and week |
| 7 | Battle Mode tier screen | Climb from Bronze to Emerald |
| 8 | Home with the big Battle button | Free to play. Earn cards by playing. |

Shoot on a guest account with a full collection: no debug text, no test usernames. Shoot #6 only once the event switch is on.

## Copy rules

- Say "free to play, earn cards through gameplay". See the store copy rule in CLAUDE.md.
- No invented numbers, ratings or quotes.

## What changed from the marketing doc, and why

- **Long description:** it said to "win daily events" and "earn the Frostfall badge". Daily events are finished, not always won (some ask for cards or spells played). The badge comes from finishing a *weekly* event (`eventRules.ts`), and the app never shows it: `special_badges` is saved but no screen displays it. So the badge is out of the text and the image.
- **Screenshot 2:** "Summon legendary commanders" became "Summon legendary cards". Summons give cards only; commanders come from the starter set, unlocks and level rewards.
- **"Turn Frostfall on the day 1.4.0 goes live":** that day has passed, so the start date is now open.
- **For the full store description in the marketing doc:** "18 commanders" is out of date (18 plus 12 level-reward commanders in the seed data, 30 in all), and the spelling is "Feral Hollow" everywhere in the code.
