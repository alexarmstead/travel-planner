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

Phase 4 is built, changed from the spec at the owner's word (the Dec 23 notes further down replace what they contradict):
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
- One box adds anything (`AddSheet`): a Google Maps link, any web page, a pasted booking or a few words
  ("dinner at Long Table Friday 7", read by `src/lib/quickText.ts`). With no
  time in it, the place is carried onto the calendar (below). Every quick add can be undone. A place just shared shows as `ArrivalCard`
  at the top of the Plan tab. `guessKind` picks its kind from its name.
- Opening a place or a plan shows what to expect there (`src/components/place`, `useAbout`): Google Maps through the
  Worker's `/place` and `/photos`, and Wikipedia straight from the phone. One lookup per place per session, one photo
  until more are asked for.
- Google's rules, checked Dec 2026: its content is never saved (only `googleId`), always has "Google Maps" beside it, and
  may not share the screen with another company's map, so `Sheet` hides ours while any shows. Never show Google hours or
  ratings in the agenda, the assistant or the map. AI summaries keep their disclosure and links, photos their author.
- The agenda is one line of stops with the numbers of the map's pins. `PlanBar` holds the view;
  `NextUp` shows what is next today and when to leave. Directions open in Google Maps; whole-day routes are on the Overview.
- `askNew` in `src/data/worker.ts` is for Worker paths that may not be pasted in yet: a 404 means an older Worker, and
  the app must do without. `/read` reads web pages and, with Workers AI, pasted text. Optional `GOOGLE_EMBED_KEY`: a
  separate browser key for the Maps Embed API only, which shows Google's own map of a place.
- Opening hours come from Google Places through the Worker's `/hours` (secret `GOOGLE_MAPS_KEY`; never ask
  for it in chat). Google allows keeping a place's id (`googleId`) but not its hours, so hours live only in
  memory (`useHours`) and show only on a place's or plan's own page. `readPicks` and `fallbackPicks` both refuse
  any time a place is known to be shut.
- Winery and restaurant plans have a "Reservation made" tick (`reserved`).
- Google Calendar syncs by itself (`useGoogleSync`, Worker `/google/*`, secrets `GOOGLE_CLIENT_ID` and
  `GOOGLE_CLIENT_SECRET`; never ask for them in chat). Each person's device pushes the plans to a calendar
  of their own, and writes their other events on the trip's dates to `busy/{uid}` for all to see, read-only.
  The Worker keeps only each person's Google permission, encrypted, in D1. Prices never leave the app.
  The Google consent screen must be "In production", or permissions lapse after a week.

The Dec 23, 2026 redesign, on top of all that:
- The look is white, near-black text and one deep green accent ("Woodland, soft", chosen by the owner from mockups on
  Dec 23: camouflage colors as light tints on a white page), in the system sans throughout; squared off at the owner's word
  ("more angular"): the radius tokens in `index.css` are all a few pixels, and `rounded-full` is overridden to match; `font-serif` is kept as the
  name of the heading style and is the same face, heavier. Every plan and place carries its kind's drawing (`KindIcon`).
- "Trip days" (view `7day`) is the clock from the trip's first day, up to seven days side by side; a longer trip shows
  the seven that hold the picked day.
- Beside the map the Plan tab starts on Trip days; a phone starts on the agenda.
- The kind of a place is a picker in the heading of its page and of its plans' pages (`PlaceFacts`). Changing it also
  retypes the plans there that had their type from the place (`retyped`).
- An address typed on a saved place moves its pin there (`moveToAddress`, `findAddress`), so travel times follow; when it
  moves far, `googleId` is cleared and found again by name. "Move pin to this address" does the same for one typed earlier.
- The clock views show the drive from home and back as a hatched stretch as long as the drive (`homeDrive`,
  `HomeDriveBlock`): it ends when the first plan or check-in begins, and starts when the last plan is over.
  With no such time it goes by the day's first or last timed plan (`nearHome`), or check-out; with nothing on the clock, or no
  travel time yet, it sits in the "Any time" row (`LooseDrives`), as does the way back to the hotel. Home's days are the first
  and last with anything planned, not the trip's dates.
  Such a drive can be carried to a time on its own day (`placeDrive`, kept as `time` in the way's `travel` entry, with Undo),
  and carried back to the "Any time" row to find its own time again. The same time is "Leave at" in the travel sheet.
- A row of the Places list is swiped left to archive it (`SwipeRow`), at the owner's word in place of a button on
  the row; the place's own page has an Archive button too.
- A price is paid or not: one "Paid" tick (`paid` on the cost, `isPaid`), at the owner's word in place of deposits, due
  dates and a list of payments. Older `payments` still count toward what is paid until the tick is touched, which clears them.
- A plan shows small signs beside its lock for a reservation made and a price paid (`Marks`).
- A place can be archived (`archived`): off the Places list, the tray, the map and Arrange, listed under "Archived" at the
  foot of the Places tab with Restore, and still found by plans made there. Saving the same place again restores it.
- A plan is "removed" from the calendar, never "deleted": its place stays saved until it is deleted on the Places tab.
- The clock views end each day with the way back to that night's hotel under the last plan (`wayBack`, `BackTag`);
  the agenda has it as the row above the hotel.
- A week is Monday to Sunday whatever day the trip starts (`visibleDays`, `weekOf`), so it can show days outside the trip,
  dimmed. Saturday and Sunday are shaded as one (`data-weekend`), and three days never split them when they can help it.
- The whole-trip view (`TripGrid`, view `trip`) lays the trip out in weeks. Plans there, in the agenda and in the time grid
  can be carried to another day: a mouse drags at once, a finger must rest first (`useTrayDrag` for days, `useGridDrag`
  for the clock; both stop the page scrolling once something is held). Every such move offers Undo (`moveToDay`).
- "N to book" on the Costs tab opens `ToBookSheet`: the checks about hotels, reservations, flights and payments.
  Costs show a figure per night.
- `ArrangeSheet` fits every saved place without a day around what is planned, with `fallbackPicks`, on the device and
  without the assistant. It is reached from the tray row, from the places beside the calendar, and after a pasted list.
- A pasted list of names, one to a line (`listLines`), is looked up line by line and saved (`ListAdd`).
- Beside the calendar (`WideLayout`) a switch shows the map, which is the default, or the saved places still waiting for
  a day (`WaitingPlaces`), each of which can be carried onto the calendar.
- A trip can be shared to look at only: `viewerEmails` is a subset of `memberEmails`, so such a person still finds the
  trip. The rules let them read the trip, plans, places, routes and home and change nothing, and keep `costs`,
  `bookings`, `busy`, `assistant`, `link` and `joins` from them. In the app `plan.viewer` hides the Costs and Assistant tabs and every way to add, and
  `plan.offline` is true for them, which disables editing everywhere. A plan's
  booking number is the record of the same id in `bookings`, because the rules cannot hold back one field of a plan;
  `items` in `src/data/records.ts` splits it off on every write, and `useRecords` puts it back for editors and moves
  the numbers older versions left in the plan (`moveBookings`).
- A trip can have one view-only link (`ShareLink` in the trip details), `#/join/<trip>/<code>`: the code is `link/view`, and without
  that record there is no link. `JoinTrip` writes `joins/<email>` with the code and adds the person to `memberEmails`
  and `viewerEmails` in one batch, which `joinsByLink` in the rules checks. Google sign-in is required, at the owner's
  word. Replacing or ending the link stops new people only; whoever joined stays until removed.
- Adding a place to the calendar is dragging it there, at the owner's word in place of suggested times and day and time
  pickers; do not bring those back. `plan.schedule` starts it (`Carry` in `usePlanner`): the calendar takes the screen
  (`CarryDays` over `TimeGrid`), and `CarryBar` holds the place, on the open Duo's right half. A drop or a tap on the
  clock adds the plan at once; it can then be moved, pulled longer by `.pull`, or lifted again with Undo. A hotel has its
  nights beside it. `carryDays` runs on without gaps and pages past both ends of the trip, because the owner logs places
  they have been to after the fact: never rule out a day for being over or outside the trip. The trip's dates stay.
- A new trip asks where, then when (`NewTrip`); an empty trip shows `StartCard`.
- A bare hour is read as people mean it ("Spa Friday 7" is the evening, "Saturday night 12" the first minute of Sunday).

The Dec 23 simplification of the Plan tab, at the owner's word: a hotel shows only as its card on the line (no row of
nights above); a Google Calendar event that repeats a plan of the day is left out (`withoutPlanned`); the day strip has no
dots; a day's heading has no buttons (the round + adds to the picked day); the locked-in/tentative filter lives in the trip
details and on Costs, and the header says "Tentative only" while one is on. Do not add controls back to this screen unasked.
On a phone (`PhoneLayout`) each tab has the whole screen, at the owner's word after finding map, search, tray and plan on
one screen too much: the map is a screen of its own, opened by the map button beside the trip's name, with the search box
above it and the days below; a picked pin or a search brings the list up under it. The back arrow there, or any tab,
returns. The view choice sits at the end of the day strip. The tray of places is not on the phone's Plan tab: places
waiting for a day are the first group of the Places tab, with Arrange. Several Google Calendar events on a day fold
into one line ("2 from your calendar").
Beside the map (`WideLayout`) the navigation is the closed phone's: the same heading with ••• and the round +, and the
same icon tabs as a rail down the far right edge (`.rail`), gathered at the bottom for the thumb. The rail fills the
right safe-area inset, in line with the Duo's clock and Wi-Fi, which take only the top of that column. There is no bar
across the top: the back arrow is beside the trip's name and the search box is above the map.
Upright, the open Duo has its clock and Wi-Fi in the top right corner but reports a top inset across the whole width,
and keeps reporting it after turning back on its side. Side by side, `--safe-top` is zero for such a tall inset (over
4rem) or whenever there is a right inset, so nothing moves down; what sits in that corner keeps clear with
`--corner-top` and `--corner-wide` (the search row, the rail, side panels, `page`). Use these, never the top inset itself.

Home, where a trip starts and ends: the record `home/home` under the trip (`HomeFields`, set in the trip details by
`HomeField`, which also keeps the last one on the device to offer to the next trip). It is not one of `places`, so no
list of places has to leave it out; `homePlace` gives it the shape of one, with the id `home`. `dayLegs` starts the first
day there and ends the last day there, so the way leads to the first stop, or to the airport a flight leaves from, and
back from the last stop or the airport a flight lands at. Typed minutes and the mode are kept as for any way; the way
home is kept on the trip's last plan. The agenda shows "Leave home" and "Back home" rows with a time (`homeTime`, to
five minutes, and two hours early for a flight). Home is not in the backup.

"Save to Trips": an iPhone shortcut posts a shared Google Maps link and a personal key to the
Worker's `/save`. It waits in the Worker's D1 database (binding `DB`) until `useShared` collects
it. A place saves itself when it is near the trip or this is the only trip coming up.
The owner has it working on an iPhone. Google offers no way to read saved Google Maps lists for accounts in the US.

`deleteTrip` in `src/data/trips.ts` lists the collections it removes.
Offered but not built: a "Search here" button on the map, importing Google Takeout lists.

## Working here

- `npm test` runs unit tests. `npm run test:emulator` runs the rules tests and the
  two-browser sync test against the Firebase emulators (Java 25, Node 24).
- The emulator download is often blocked in cloud workspaces. If so, push and read the
  GitHub Actions run instead: `gh workflow run deploy.yml --ref <branch>` only tests a branch; pushing to `main`
  tests, then deploys only if all pass.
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
  their map pins. Google content may not show beside our map, so results link out instead.
- `usePlanner` holds everything the calendar, map and sheets share for one trip.
- Text fields use `useAutosave`; there is no Save button, but new records are drafts until
  Add or Save. Editing is disabled offline.
- Dates are `YYYY-MM-DD` strings handled in UTC (`src/lib/dates.ts`).
- Money is whole cents in `src/lib/money.ts`; a price typed as $0 counts as priced.
- Plan times are local wall-clock time plus a zone; real lengths come from `src/lib/zones.ts`.
- `SIDE_BY_SIDE` in `useMedia.ts` picks calendar-beside-map or the phone's map and sheet;
  `index.css` repeats the same query.
- Details open in `Sheet`: a bottom sheet under 640 px, a side panel above.
- The look: white, near-black text, thin lines, one deep woodland green accent, soft camouflage tints per kind (sage,
  khaki, sand, grey-green) with dark text, and a drawing for every kind. The owner found serif headings too much like
  Claude, and dislikes plum, tan backgrounds and harsh, saturated colors; the page itself stays white.
- Colors are the tokens in `src/index.css`, light and dark. Targets are 44 px or more,
  inputs 16 px, and safe-area insets are respected everywhere.
- iPhone Duo viewports to keep working (CSS px): 382x580 and 594x368 outer, 669x867 and
  951x585 inner, 385x571 split view. The home-screen app gets the full outer display, about
  466x678, with the status area as a right-hand inset over the top third. Two-column layouts put the gap on the fold.
- No in-app explainer text. Field notes go in parentheses after the label. Approximate
  values use "~".
