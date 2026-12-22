# Travel planner

A shared trip planner. React, Firestore, GitHub Pages.

- `npm run dev` starts the app
- `npm test` runs the unit tests
- `npm run test:emulator` tests the security rules and two-device sync (needs Java 25)
- `worker/index.js` is the Cloudflare Worker; paste it into the Cloudflare editor to deploy, then put its
  address in `src/workerConfig.ts`
- Pushing to `main` runs every test, then deploys

This repo is public. Never commit trip data, email addresses, confirmation numbers or keys.

