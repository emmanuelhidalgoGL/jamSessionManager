# Jam Session Manager

Jam Session Manager helps hosts run a live jam from one browser tab. Register musicians and the instruments they play, time each set, and see who's on stage and who's waiting. When the set ends, the app records who played and prepares the next lineup.

![Set 1 in progress with Nico on drums, Sofía waiting, and Inés ready to join on flute](docs/screenshots/live-set.png)

## Run locally

Use Node.js 22.12+ and pnpm 10.26.1. Run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL printed by Vite, usually [http://localhost:5173](http://localhost:5173). Choose **Load demo session** to try a six-musician jam, or **Start jam session** to build your own.

## Set up the stage

Mark the instruments each set needs and add optional slots for anyone else who might sit in. Use **Register** to add each musician and select all the instruments they play. If a required slot is empty, the dashboard shows what's missing and disables **Play**.

![Stage setup with drums, guitar, and bass required and vocals and saxophone optional](docs/screenshots/stage-setup.png)

## Try a rotation in the demo

1. Press **Play**. Nico starts on drums and Sofía waits for a turn. Sets default to 12 minutes. You can change the set length before playing or adjust the remaining time during a set.
2. Register Inés with **Flute** under **Other instruments**. In the waiting queue, choose **Join current set**, select **Flute**, and press **Confirm join**. Since nobody is playing flute, Inés can sit in without changing the stage setup.
3. Choose **End set** and confirm, or let the timer expire. Sofía takes the next turn on drums, Luz stays on bass, and Inés appears in the first set's history. The next timer waits for you to press **Play**.

![Sofía in the next lineup, Nico and Inés in the waiting queue, and all six performers in Set 1 history](docs/screenshots/next-lineup.png)

The app fills required slots first. Among eligible musicians, it prioritizes first turns, then the longest wait since a previous set. Registration order breaks ties. You can mark someone unavailable and bring them back when they're ready.

## Resume or end a session

The jam saves automatically in this browser's local storage. Reopen the same URL in the same browser profile to continue. A paused timer stays paused. If a running timer expires while you're away, the app records that set once and prepares the next group.

**End set** keeps the jam going. Confirm **End session** to clear the saved roster, stage, queue, and history. Clearing the site's browser data also removes the save.

## Development

The app uses React and Vite. Run `pnpm test` for the Vitest suite, `pnpm build` for a production build, and `pnpm preview` to serve that build locally.
