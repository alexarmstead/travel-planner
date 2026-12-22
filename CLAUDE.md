# Travel planner

Shared trip planner built phase by phase from a spec the owner attaches to the chat.
Live at https://alexarmstead.github.io/travel-planner/. This repo is public: never commit
trip data, email addresses, confirmation numbers or keys (the Firebase web config is fine).

## State

Phase 1 (foundation) is deployed: Google sign-in, security rules, trips, live sync,
offline reading, Undo on delete, update notice, iPhone Duo layout.

Phase 2 (planning) is deployed: places, search, pasted links, plans, calendar views, map,
status toggle. Short `maps.app.goo.gl` links go through the Cloudflare Worker, whose address
is in `src/workerConfig.ts`. The owner deploys `worker/index.js` by pasting it into the
Cloudflare editor, so tell them whenever it changes.

Phase 3 (travel time and costs) is deployed. The Worker's `/route` asks openrouteservice at
`api.heigit.org` (its old address is gone) with the secret `ORS_KEY`; never ask for that key in chat.
- `src/lib/travel.ts` works out each day's ways. `useTravel` asks for the missing ones, one at a time,
  and saves them in `legs` under an id made of both points and the mode.
- A chosen mode or typed minutes sit on the plan the way leads to, in `travel["<from>_<to>"]`. This
  replaces the spec's `travelMode` and `travelMinutesOverride`: one stay has a different way back each night.
- A plan's price is the `costs` record with the plan's own id. `payments` is a map by id, not the spec's
  list, so two people can edit different payments. Use `updateEntry` to change one entry of a map.

Phase 4 is built, changed from the spec at the owner's word:
- No PDF. The Overview tab is the readable trip: each day, each plan, and its place's details. It also
  holds the tables (with Copy), the calendar file, and the backup (export, and import as a new trip).
- Places and plans are grouped as activity, winery, restaurant (`food`), cocktails and hotel (`stay`);
  names are in `src/lib/kinds.ts`. `sight` is an old group that reads as activity.
- Saved places with no day sit in a row of chips on the Plan tab (`PlaceTray`). Dragging one onto a day in
  the strip, the agenda or the time grid adds it at once (`useTrayDrag`; a finger must rest first).
- A plan with a start time gets the usual length for its kind (`defaultMinutes`): 90 minutes for a
  restaurant, 2 hours for a winery, otherwise an hour. An edited length is kept.
- The Assistant tab (`AssistantPane`, state in `useAssistant` so it survives changing tabs) is a chat about the
  picked day or the whole trip. A new chat opens with "Worth a look": `tripChecks` in `src/lib/checks.ts`, worked
  out on the device from plans, payments, travel times and hours already known. Free time is in `src/lib/gaps.ts`.
  A message goes to the Worker's `/suggest`, which uses Workers AI (binding `AI`, free allowance, no key), with the
  days, saved places, movable plans (`movable`: not locked in, not reserved), checks and gaps. `clean` takes
  prices, emails and confirmation numbers out of what is sent. Fields an older Worker does not know, it ignores.
  Its `picks`, `moves` and `ideas` show as a card in the chat (`ProposalCard`), and nothing changes until its button.
  Every answer is checked: real ids, days and times, opening hours (`readPicks`, `readMoves`), and no overlaps
  (`withoutClashes`). An idea shows only when the map search finds that very place near the trip (`src/lib/ideas.ts`).
  Without an answer, `localReply` says what it can: an arrangement by `fallbackPicks`, free time, or the checks.
  Its memory is the record `assistant/memory`: lasting preferences (`notes`, sent with every request, listed under
  the note button with a Forget button; "Remember: …" adds one). Every other record under `assistant` is one chat
  session, with an id that sorts by when it began. A line may hold its proposal in words (`plan`), never opening
  hours, because Google does not allow keeping them. All per trip, shared by everyone on it.
- Opening hours come from Google Places through the Worker's `/hours` (secret `GOOGLE_MAPS_KEY`; never ask
  for it in chat). Google allows keeping a place's id (`googleId`) but not its hours, so hours live only in
  memory (`useHours`) and show beside the words "Google Maps". `readPicks` and `fallbackPicks` both refuse
  any time a place is known to be shut.
- Winery and restaurant plans have a "Reservation made" tick (`reserved`).
- Google Calendar syncs by itself (`useGoogleSync`, Worker `/google/*`, secrets `GOOGLE_CLIENT_ID` and
  `GOOGLE_CLIENT_SECRET`; never ask for them in chat). Each person's device pushes the plans to a calendar
  of their own, and writes their other events on the trip's dates to `busy/{uid}` for all to see, read-only.
  The Worker keeps only each person's Google permission, encrypted, in D1. Prices never leave the app.
  The Google consent screen must be "In production", or permissions lapse after a week.

"Save to Trips": an iPhone shortcut posts a shared Google Maps link and a personal key to the
Worker's `/save`. It waits in the Worker's D1 database (binding `DB`) until `useShared` collects
it. A place saves itself when it is near the trip or this is the only trip coming up.
The owner has it working on an iPhone. Google offers no way to read saved Google Maps lists for accounts in the US.

`deleteTrip` in `src/data/trips.ts` lists the collections it removes.
Offered but not built: a "Search here" button on the map, importing Google Takeout lists.

## Overnight brief (from the owner, Dec 2026)

The owner asked for an unattended run to improve the app, with no questions asked of them. Their words:
"it feels generic and basic. I want it to be an intuitive utility where I have to enter less information and
simply share a resource and add it to my calendar more seamlessly. Less manual input fields and more
information about the places that can describe what we can expect for each place."

- Focus: look and feel; the assistant's quality; Google Maps woven in, so its links do not read like any
  other link and a place shows what to expect there.
- Freedom: free to redesign screens and flows. Keep white and dark olive, the token colors, both iPhones,
  every iPhone Duo size, and the no-explainer-text rule. Do not remove a feature the owner asked for.
- Deploying: push to `main` whenever all tests pass. Small commits, so a bad one is easy to revert.
- The owner pastes Worker code by hand and will not be there. Every app change must keep working with the
  Worker as deployed at the start of the run (compare `git log -- worker/index.js`). New Worker features
  must fail soft in the app. Hand over one final `worker/index.js` at the end, with any new secret or binding.
- The run cannot reach Cloudflare, Google, openrouteservice or a real iPhone. Say plainly what was only
  tested against stand-ins.
- Google Places content may be shown only with "Google Maps" beside it and may not be stored, except place
  ids. Check Google's current policy before showing photos, ratings or summaries. The project is on Google's
  free trial, so keep lookups few: ask only when a person opens something.
- End with: what changed, what the owner must do in Cloudflare or Google, and what to try on the iPhone.
  Update this file's State section, and delete this brief when the work is done.

## Working here

- `npm test` runs unit tests. `npm run test:emulator` runs the rules tests and the
  two-browser sync test against the Firebase emulators (Java 25, Node 24).
- The emulator download is often blocked in cloud workspaces. If so, push and read the
  GitHub Actions run instead; pushing to `main` tests, then deploys only if all pass.
- `firestore.rules` is published by hand: when it changes, the owner must paste it into
  Firebase console > Firestore > Rules. Records under a trip (`places`, `items`, `costs`,
  `legs`) are already covered, so most work needs no rules change.
- `tests/planning.mjs` stubs map tiles, place search and the Worker; `tests/travelCosts.mjs` builds on its trip. Test data is invented:
  nothing from the owner's real trip, including flight times, belongs in this repo.
- To look at the interface without the emulators, build with a throwaway Vite config outside the
  repo that swaps `src/data/{records,trips,session}`, `src/firebase` and `useUser` for in-memory
  ones, then screenshot it with Playwright. Check light, dark and every iPhone Duo size.
- `VITE_EMULATOR=1` builds add `window.testSignIn(email)`; the deployed build has none.

## Conventions

- Small files, few dependencies. Calculations live in `src/lib` with unit tests.
- All Firestore access goes through `src/data`. Write only changed fields, and stamp
  `updatedAt` and `updatedBy` on every write (the rules require it).
- Search looks near the zoomed-in map, else `plan.near`: the day's places, the trip's places, or
  the town in the trip's name. Flights search everywhere.
- `usePlaceFinder` runs the main search. Results replace the plan pane and share letters with
  their map pins. Google ratings may only be shown on a Google map, so places link out instead.
- `usePlanner` holds everything the calendar, map and sheets share for one trip.
- Text fields use `useAutosave`; there is no Save button, but new records are drafts until
  Add or Save. Editing is disabled offline.
- Dates are `YYYY-MM-DD` strings handled in UTC (`src/lib/dates.ts`).
- Money is whole cents in `src/lib/money.ts`; a price typed as $0 counts as priced.
- Plan times are local wall-clock time plus a zone; real lengths come from `src/lib/zones.ts`.
- `SIDE_BY_SIDE` in `useMedia.ts` picks calendar-beside-map or the phone's map and sheet;
  `index.css` repeats the same query.
- Details open in `Sheet`: a bottom sheet under 640 px, a side panel above.
- The look: white, dark olive text, thin lines, serif headings, soft clay, brass and sage fills
  with dark text. The owner dislikes plum, tan backgrounds and harsh, saturated colors.
- Colors are the tokens in `src/index.css`, light and dark. Targets are 44 px or more,
  inputs 16 px, and safe-area insets are respected everywhere.
- iPhone Duo viewports to keep working (CSS px): 382x580 and 594x368 outer, 669x867 and
  951x585 inner, 385x571 split view. The home-screen app gets the full outer display, about
  466x678, with the status area as a right-hand inset over the top third. Two-column layouts put the gap on the fold.
- No in-app explainer text. Field notes go in parentheses after the label. Approximate
  values use "~".
