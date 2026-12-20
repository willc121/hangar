# Wheels Up: MEDEVAC Dispatch

**[Play in your browser](https://willc121.github.io/hangar/)** · No sign-in or installation required.

Rescue 12 is closest to Cedar Clearing, but the pickup requires a hoist. Rescue 24 has one and is 3 km farther away. Change **Line 4** to **None** to see how that changes the recommendation.

[![Rescue 24 selected for the pickup at Cedar Clearing](docs/dispatch.png)](https://willc121.github.io/hangar/)

## Try a flight

Pick a helicopter on the map or keep the recommendation. **Submit request**, approve the named aircraft, then **Send simulated task**. The flight plays at 10× speed. Pause, step ahead or replay it after handoff.

Open **Try an interruption** before sending:

- **Aircraft unavailable.** With the hoist required, approve Rescue 24, then mark it unavailable. Rescue 36 can take the job, but the original approval names Rescue 24. You have to approve the switch.
- **Lost reply.** Turn on **Lose the reply and interrupt updates**, send, then press **+1 min** four times. The map still shows the last known position. **Reconnect by ID** reveals that the flight finished. Compare the event times with when the dispatcher learned about them. The record should show one task.

The clock measures **request receipt to wheels up**, including time spent reconsidering an assignment. The crew can accept a task before takeoff, and the dispatcher can learn about takeoff much later. Neither timestamp tells you when the aircraft left.

## Design notes

The [simulator](src/simulation.ts) separates the flight schedule from what the dispatcher can see. A missing reply leaves the assignment on hold until the dispatcher checks the original task ID.

Three ideas came from the public [Lattice SDK](https://www.anduril.com/lattice/lattice-sdk) and [developer guide](https://developer.anduril.com/guides/concepts/overview):

- **Entities:** The [aircraft list](src/scenario.ts) records availability, pickup support and equipment. A [task catalog](https://developer.anduril.com/guides/tasks/overview#task-catalog) advertises support but doesn't enforce it at creation, so the app checks again at send.
- **Tasks:** Acknowledgment (ACK), acceptance (WILCO) and departure are distinct. Unlike the [sample's executing-only check](https://github.com/anduril/sample-app-auto-reconnaissance/blob/7731446668b7016ee69f6882d3daff2935356c97/auto-reconnaissance/services/tasker.py#L116-L125), the simulator reserves the aircraft while the task is pending. [Lookup by ID](https://developer.anduril.com/reference/rest/tasks/get-task) can also recover a completed task.
- **Objects:** Cedar Clearing links to a bundled illustration, following the [thumbnail example](https://github.com/anduril/sample-app-thumbnail/blob/4f6757efda06cbd6ad71ce60eb6979e68e9908f3/app.py#L21-L42).

All locations, patients and timing are fictional. The peacetime request draws on [ATP 4-02.2](https://armypubs.army.mil/ProductMaps/PubForm/Details.aspx?PUB_ID=1007289), page 2-3 and table C-1. Medical authorization is assumed. The app runs in your browser without an SDK connection or live dispatch. Its behavior doesn't establish Lattice delivery guarantees or predict patient outcomes.

## Run locally

From `projects/medevac/` with Node.js 22.12+ and npm:

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. For an offline copy, run `npm run bundle` and open `dist/wheels-up-offline.html` directly.

Checks: `npm test`, `npm run lint`, `npm run typecheck`. Install Chromium once with `npx playwright install chromium`, then run `npm run test:browser` to build and test both the nested site and the offline file.

Publishing is manual. [Publish Wheels Up](../../.github/workflows/pages.yml) runs the build and publishes only `dist/` from `main` to GitHub Pages.
