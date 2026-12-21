# MEDEVAC C2

When I flew Army DUSTOFF missions, we called in over the radio and operations logged the time. A landing report alone couldn't tell a commander who had the patient or whether we could fly again.

In this simulation, DUSTOFF 1 and 2 fly together as one pair. DUSTOFF 1 carries the patient and makes the radio calls. The C-130 takes the second transport task.

[![Care handoffs at 1003Z: the DUSTOFF pair is refueling and the flight medic still has the patient](docs/dispatch.png)](https://willc121.github.io/hangar/?at=1003Z)

## Follow the patient

[Try the handoff at 1003Z](https://willc121.github.io/hangar/?at=1003Z). Both helicopters are back at Maymana. Confirm the handoff to GHOST. The care team changes, but the pair is still refueling. [At 1023Z](https://willc121.github.io/hangar/?at=1023Z), the pair is ready again.

[Open the handoff at 1130Z](https://willc121.github.io/hangar/#arrival). The C-130 has landed, but the surgical team still has the patient. Choose **Show the handoff**, then **Test a late update** and **Replay 1130Z report**. The old arrival report cannot undo the transfer.

[Start the exercise](https://willc121.github.io/hangar/) on **Care handoffs**. Select **Task DUSTOFF pair**, then **Play**. Playback pauses for the forward handoff and the Patient Movement Request (PMR). Confirm each action, then resume.

**Case record** pauses playback to show crew calls, the 9-line, MIST report and handoff history. **Dispatch** shows the full chart, fleet and tasks at the same time.

The crew launches 6 minutes after receiving the 9-line, within the exercise's 15-minute launch target. The patient's elapsed time starts at injury. At [0943Z](https://willc121.github.io/hangar/?at=0943Z), the estimated landing is 58 minutes after injury. The app records time to surgical care only when GHOST accepts the patient.

[Jump to 1040Z](https://willc121.github.io/hangar/?at=1040Z) to see the C-130 leave Bagram. Press **Step forward** twice to see it land, then once more to see who accepts care. **Reset** returns to the request.

## Case brief

1. **Timing.** Switch between an early request and waiting for the patient to be ready. With identical launch and flight intervals, the aircraft arrives 5 or 80 minutes after readiness. The 75-minute difference is scenario arithmetic, not a measured benefit of the software.
2. **Handoff.** The aircraft lands at 1130Z. The medical crew accepts care at 1150Z. Treating those as one event would put the wrong team on the record for 20 minutes.
3. **Platform.** Replay the older arrival report. The newer task status must hold, the number of tasks must stay at two and the care record must not change.

## Where Lattice fits

The [Platform view](https://willc121.github.io/hangar/#platform) illustrates four public Lattice concepts. This is a standalone simulation, not an SDK integration.

| Concept | Example |
| --- | --- |
| [Entities](https://developer.anduril.com/guides/entities/overview) | The three aircraft retain separate identities. Both Black Hawks share a track and a readiness state. |
| [Tasks](https://developer.anduril.com/guides/tasks/overview#task-versions) | T1.1 assigns the DUSTOFF pair. T1.2 assigns the C-130. The [replay](src/briefing.ts) uses local event order and flight labels, not Lattice status codes or delivery guarantees. |
| [Objects](https://developer.anduril.com/guides/objects/overview) | A stored file can be associated with an aircraft. Select **C-130 reference photo** to see a local example. |
| [Video](https://developer.anduril.com/guides/video/overview) | A live stream can be linked to an asset. A camera might show an aircraft landing, but it cannot establish who accepted care. No stream is connected. |

I'd share aircraft identity and versioned task updates across applications. The medical app would control patient details, who can accept care and when a case closes.

I'd try the example with a logistics team next. A driver arriving and a recipient signing for cargo also happen separately. I'd measure time to a correct integration, duplicate tasks and premature transfers. If the teams need different permissions or definitions of acceptance, keep the shared test and skip a new service.

## Run

From `projects/medevac/` with Node.js 22.12 or newer:

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. For an offline copy, run `npm run bundle` and open `dist/medevac-c2.html`. The build includes IBM Plex and its SIL Open Font License notices.

The [scenario](src/scenario.ts) holds the exercise data. The [clock](src/simulation.ts) derives coverage, custody, ETAs and task status from that record. The [map](src/flight.ts) uses a north-up equirectangular projection; straight lines illustrate the relative distances, not navigable routes.

This is a historical exercise with simulated patient information and timing. It has no live feeds, clinical decisions or aircraft connections. The time comparison describes the exercise, not an observed outcome.

[Reference photo](https://www.flickr.com/photos/usairforce/32546022423/) by Staff Sgt. Edward Eagerton, public domain. Cropped, monochrome, markings obscured. It does not depict this mission. The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.

## Checks

Run `npm test`, `npm run lint` and `npm run typecheck`. For browser coverage, install Chromium once with `npx playwright install chromium` and run `npm run test:browser`. `npm run build` produces a static site with relative paths. Publishing is [manual](../../.github/workflows/pages.yml).
