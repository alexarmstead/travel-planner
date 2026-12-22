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

Phase 3 (travel time and costs) is built. The Worker's `/route` asks openrouteservice at
`api.heigit.org` (its old address is gone) with the secret `ORS_KEY`; never ask for that key in chat.
- `src/lib/travel.ts` works out each day's ways. `useTravel` asks for the missing ones, one at a time,
  and saves them in `legs` under an id made of both points and the mode.
- A chosen mode or typed minutes sit on the plan the way leads to, in `travel["<from>_<to>"]`. This
  replaces the spec's `travelMode` and `travelMinutesOverride`: one stay has a different way back each night.
- A plan's price is the `costs` record with the plan's own id. `payments` is a map by id, not the spec's
  list, so two people can edit different payments. Use `updateEntry` to change one entry of a map.

Decided for phase 4, replacing the spec's one-way Google Calendar button: sync runs by itself,
always. Trip plans go to their own Google calendar, and each person's Google events on the
trip dates show in the trip, read-only, to everyone on it. Prices still never leave the app.
A browser-only sign-in lapses after about an hour, so this needs the Worker to hold each
person's Google permission, and the Google consent screen set to "In production".

"Save to Trips": an iPhone shortcut posts a shared Google Maps link and a personal key to the
Worker's `/save`. It waits in the Worker's D1 database (binding `DB`) until `useShared` collects
it. A place saves itself when it is near the trip or this is the only trip coming up.
The owner has it working on an iPhone. Google offers no way to read saved Google Maps lists for accounts in the US.

`deleteTrip` in `src/data/trips.ts` lists the collections it removes. The phone's tab bar has Plan,
Places and Costs so far; Share joins it in phase 4.
Offered but not built: a "Search here" button on the map, importing Google Takeout lists.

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
