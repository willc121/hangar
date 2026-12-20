# Wheels Up: MEDEVAC Dispatch

Two patients need a pickup at Cedar Clearing. The closest aircraft has no hoist. Decide which aircraft to assign, then see what the dispatcher can confirm if the reply disappears.

![The fictional Alder Valley map with Rescue 24 recommended over the closer Rescue 12](docs/dispatch.png)

## Run locally

From `projects/medevac/` with Node.js 22.12+ and npm:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. `npm run bundle` also creates **`dist/wheels-up-offline.html`**. Open that file directly without a server. The regular `npm run build` produces relative assets in `dist/` for a nested site path. Neither command publishes anything.

Checks: `npm test`, `npm run lint`, `npm run typecheck`. Install Chromium once with `npx playwright install chromium`, then run `npm run test:browser` to build and test both the nested site and the offline file.

## What to try

1. **Compare aircraft.** Expand the 9-line request. Switch Line 4 from Hoist to None and back. Rescue 12 becomes eligible without the hoist. Submit the request, approve Rescue 24, then send the simulated task. These are separate decisions.
2. **Change the assignment.** After approval, open **Try an interruption** and make Rescue 24 unavailable. Rescue 36 needs fresh approval. Even changing a selection back cannot revive an old approval.
3. **Lose the reply.** Before sending, switch on **Lose the reply and interrupt updates**. Reconnect by ID after one simulated minute or after four. Compare event times with when the dispatcher learned them. Check the task count, then replay the same record or reset for a new request.

The clock runs at 10×. Stepping pauses it. The dispatch interval includes deliberation from **request receipt to wheels up**, not acknowledgment, acceptance, reconnection or handoff. It is not a clinical score. Medical authorization is assumed; you approve only the assignment. The fictional peacetime fields draw on [ATP 4-02.2, p. 2-3 and Table C-1](https://armypubs.army.mil/ProductMaps/PubForm/Details.aspx?PUB_ID=1007289).

## Conceptual mapping

The public [Lattice SDK](https://www.anduril.com/lattice/lattice-sdk) and [developer concepts](https://developer.anduril.com/guides/concepts/overview) inform the vocabulary, not the runtime.

| Concept | What the simulator does |
| :--- | :--- |
| Entities | Uses aircraft and site data. The [task catalog](https://developer.anduril.com/guides/tasks/overview#task-catalog) advertises support but is not checked at creation. The app rechecks pickup support, equipment and availability at send. |
| Tasks | Separates receipt (ACK), acceptance (WILCO), execution and handoff (DONE_OK). Unlike the [sample’s executing-only check](https://github.com/anduril/sample-app-auto-reconnaissance/blob/7731446668b7016ee69f6882d3daff2935356c97/auto-reconnaissance/services/tasker.py#L116-L125), pending assignments stay reserved. Recovery models a [lookup by the original ID](https://developer.anduril.com/reference/rest/tasks/get-task), even after completion. |
| Objects | Cedar Clearing references a bundled illustration, following the [thumbnail sample’s distinction between storing and linking media](https://github.com/anduril/sample-app-thumbnail/blob/4f6757efda06cbd6ad71ce60eb6979e68e9908f3/app.py#L21-L42). Nothing is uploaded. |

**Simulation only.** All state is local and synthetic. No credentials, patient data, real locations, map services, telemetry, live dispatch, authentication or SDK connection. No delivery guarantee or operational guidance is implied.
