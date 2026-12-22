# Travel planner

A shared trip planner. React, Firestore, GitHub Pages.

- `npm run dev` starts the app
- `npm test` runs the unit tests
- `npm run test:emulator` tests the security rules and two-device sync (needs Java 21)
- Pushing to `main` runs every test, then deploys

This repo is public. Never commit trip data, email addresses, confirmation numbers or keys.

## Setup

1. Put the Firebase web config in `src/firebaseConfig.ts`.
2. Publish `firestore.rules` in Firebase console > Firestore > Rules.
3. Create the document `config/access` with an array field `emails` (lowercase).
4. In GitHub, set Settings > Pages > Source to GitHub Actions.
