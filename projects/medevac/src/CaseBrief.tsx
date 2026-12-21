import { useRef, useState } from 'react'
import { acceptance, arrival, onward, replayReports } from './briefing'
import type { Chapter } from './briefing'
import { Icon } from './Icon'
import { aircraft, arrivalWithoutAlert, comparison, flightMinutes, launchMinutes, locations, patient, times, transports } from './scenario'
import { zulu } from './simulation'
import airplane from './assets/c130.webp?inline'
import './brief.css'

const minutes = (interval: number) => interval / 60
const aircraftName = onward.aircraft.callsign

function ReferencePhoto() {
  return (
    <>
      <img src={airplane} width="1800" height="890"
        alt={`Reference photograph of a ${aircraftName} banking over snow-covered mountains. Not from this mission.`} />
      <figcaption>Reference photo · Edward Eagerton · Not this mission</figcaption>
    </>
  )
}

function TimingFigure({ waiting }: { waiting: boolean }) {
  const span = arrivalWithoutAlert - times.alert
  return (
    <figure className="timing-figure">
      <ReferencePhoto />
      <div className="timing-chart">
        <div className="chart-key"><span>Request</span><span>{launchMinutes} min launch + {flightMinutes} min flight</span><span>Arrival</span></div>
        {comparison.map((option, i) => (
          <div className="timing-row" key={option.name} data-selected={waiting === (i === 1)}>
            <span>{option.name}</span><time>{zulu(option.request)}</time>
            <div className="interval" aria-hidden="true">
              <i style={{ left: `${100 * (option.request - times.alert) / span}%`, width: `${100 * (option.arrival - option.request) / span}%` }}>
                <b style={{ width: `${100 * launchMinutes / (launchMinutes + flightMinutes)}%` }} />
              </i>
            </div>
            <time>{zulu(option.arrival)}</time>
          </div>
        ))}
      </div>
    </figure>
  )
}

function Timing() {
  const [waiting, setWaiting] = useState(false)
  const selected = comparison[waiting ? 1 : 0]
  return (
    <>
      <TimingFigure waiting={waiting} />
      <section className="narrative">
        <div className="intro">
          <div className="label">{patient.id} / Request timing</div>
          <h2>When do you call the <span>{aircraftName}?</span></h2>
          <p>I flew Army DUSTOFF missions. My flight could end while the patient still needed another one. Here, the next aircraft takes {launchMinutes + flightMinutes} minutes to arrive.</p>
        </div>
        <div className="compare" role="group" aria-label="Compare request times">
          <button aria-pressed={!waiting} onClick={() => setWaiting(false)}>Pre-alert now</button>
          <button aria-pressed={waiting} onClick={() => setWaiting(true)}>Wait until ready</button>
        </div>
        <div className="comparison-result" role="status" aria-atomic="true">
          <div className="wait">
            <div><span className="label">Wait for aircraft</span><strong>{minutes(selected.arrival - times.movementReady)} min</strong></div>
            <span>Patient ready <time>{zulu(times.movementReady)}</time><br />Aircraft arrives <time>{zulu(selected.arrival)}</time></span>
          </div>
          <p>{waiting
            ? `Waiting keeps the plane available. It arrives ${minutes(arrivalWithoutAlert - times.aeArrival)} minutes later in this simulation.`
            : 'An early request shortens the wait but can tie up an aircraft for a transfer that never happens.'}</p>
        </div>
        <a className="primary" href="#arrival">Follow the pre-alert case <Icon name="arrow" /></a>
      </section>
    </>
  )
}

function Handoff({ accepted }: { accepted: boolean }) {
  const { reports, holder } = accepted ? acceptance : arrival
  const gap = minutes(times.aeReturn - times.aeArrival)
  return (
    <>
      <figure className="case-trace">
        <figcaption><span>{patient.id}</span> Two transport tasks</figcaption>
        <ol className="task-trace">
          {reports.map((report, i) => (
            <li key={report.id}>
              <span>{report.id}</span>
              <strong>{transports[i].aircraft.callsign}</strong>
              <span>{report.status}</span>
              <time>{zulu(report.at)}</time>
            </li>
          ))}
        </ol>
        <div className="receipt-timeline">
          <div className="receipt-point" aria-current={!accepted ? 'step' : undefined}>
            <span>Aircraft arrival</span><time>{zulu(times.aeArrival)}</time>
          </div>
          <div className="gap">{gap} min</div>
          <div className="receipt-point" aria-current={accepted ? 'step' : undefined}>
            <span>Care accepted</span><time>{zulu(times.aeReturn)}</time>
          </div>
        </div>
        <div className="holder">
          <span className="label">Patient with</span>
          <strong>{holder.with}</strong>
          <span>{accepted ? 'Receiving medical crew' : 'Surgical team'}</span>
        </div>
      </figure>
      <section className="narrative handoff">
        <div className="intro">
          <div className="label">{patient.id} / Transfer of care</div>
          <h2>{accepted ? 'The air medical crew accepts care.' : `The ${aircraftName} has landed. Who has the patient?`}</h2>
          <p>{accepted
            ? 'The case stays open until the hospital accepts the patient.'
            : `${holder.with}, the surgical team at ${locations[onward.via].short}, still has the patient.`}</p>
        </div>
        <div className="compare" role="group" aria-label="Inspect the handoff">
          <a href="#arrival" aria-current={!accepted ? 'step' : undefined}>{zulu(times.aeArrival)} · Arrival</a>
          <a href="#acceptance" aria-current={accepted ? 'step' : undefined}>{zulu(times.aeReturn)} · Handoff</a>
        </div>
        <p className="decision-rule">{accepted
          ? <>The flight report and the medical handoff are <strong>separate events</strong>. What if the earlier flight report arrives again?</>
          : <>An app that infers a handoff from landing would show the wrong team for <strong>{gap} minutes</strong>.</>}</p>
        <a className="primary" href={accepted ? '#platform' : '#acceptance'}>
          {accepted ? 'Test a late update' : 'Show the handoff'}<Icon name="arrow" />
        </a>
      </section>
    </>
  )
}

function Platform() {
  const [replayed, setReplayed] = useState(false)
  const photo = useRef<HTMLDialogElement>(null)
  const { reports, holder, trace } = replayReports(replayed)
  const latest = reports[1]
  return (
    <>
      <section className="case-trace replay-trace" aria-label="Local event replay">
        <div className="trace-heading"><span>Message history</span> Local replay</div>
        <ol className="task-trace">
          {trace.map((entry, i) =>
            <li key={i}>
              <span>{entry.id}</span>
              <time>{zulu(entry.at)}</time>
              <span>{entry.status}</span>
              <strong>{entry.applied ? 'Applied' : 'Ignored'}</strong>
            </li>)}
        </ol>
        <div className="replay-result" role="status" aria-atomic="true">
          <p>{replayed
            ? <>Last message: <strong>{trace.at(-1)?.status}</strong>. Older update ignored.</>
            : 'Replay the arrival report after takeoff. Watch the task status and the care team.'}</p>
          <dl>
            <div><dt>{latest.id} / {reports.length} tasks total</dt><dd>{latest.status} · {zulu(latest.at)}</dd></div>
            <div><dt>{patient.id} / Patient with</dt><dd>{holder.with}</dd></div>
          </dl>
        </div>
      </section>
      <section className="narrative">
        <div className="intro">
          <div className="label">Lattice concepts · Simulation only</div>
          <h2>What should the platform share?</h2>
          <p>Share flight updates across apps. Keep the authority to accept care with the receiving team.</p>
        </div>
        <dl className="scope-list">
          <div><dt>Entities</dt><dd>{aircraft.length} aircraft, each with its own position and readiness.</dd></div>
          <div><dt>Tasks</dt><dd>{patient.id} links two assignments: {transports.map(task => `${task.aircraft.callsign} (${task.id})`).join(' and ')}.</dd></div>
          <div><dt>Objects</dt><dd>A stored file, like this <button className="photo-link" aria-haspopup="dialog"
            onClick={() => photo.current?.showModal()}>{aircraftName} reference photo</button>.</dd></div>
          <div><dt>Video</dt><dd>A live feed could show a landing, not who accepted care. No feed is connected.</dd></div>
        </dl>
        <dialog className="case-record photo-example" ref={photo} aria-labelledby="photo-title">
          <form method="dialog">
            <h2 id="photo-title">{aircraftName} reference photo</h2>
            <button>Close</button>
          </form>
          <figure><ReferencePhoto /></figure>
          <p>This file is bundled with the demo. In Lattice, an aircraft Entity could link to the stored Object. A photo cannot confirm a handoff.</p>
        </dialog>
        <div className="trace-action">
          <button className={replayed ? '' : 'primary'} onClick={() => setReplayed(!replayed)}>
            {replayed ? 'Reset replay' : `Replay ${zulu(times.aeArrival)} report`}<Icon name="checkBack" />
          </button>
          <a className={replayed ? 'primary' : ''} href="#handoffs">Full exercise<Icon name="arrow" /></a>
        </div>
      </section>
    </>
  )
}

function DesignNote() {
  return (
    <details className="details">
      <summary>Design notes and sources<Icon name="chevron" /></summary>
      <div className="brief">
        <section>
          <h2>Why I built this</h2>
          <p>I wanted to test which facts dispatch and medical apps should share. A flight can finish while the case stays open. A late aircraft update should never undo a medical handoff.</p>
          <p>The timing comparison changes only the request time. It measures aircraft arrival, not medical outcomes or time saved by software.</p>
        </section>
        <section>
          <h2>What I'd test next</h2>
          <p>Give two app teams the same out-of-order reports. Measure how long they take to handle them correctly, and count duplicate tasks and premature transfers.</p>
          <p>Consider a shared receipt service only if both teams need the same identity, permissions and acceptance rules.</p>
        </section>
        <section>
          <h2>Reference material</h2>
          <p>Public Lattice guides: <a href="https://developer.anduril.com/guides/entities/overview" rel="noreferrer" target="_blank">Entities</a>, <a href="https://developer.anduril.com/guides/tasks/overview#task-versions" rel="noreferrer" target="_blank">Tasks</a>, <a href="https://developer.anduril.com/guides/objects/overview" rel="noreferrer" target="_blank">Objects</a> and <a href="https://developer.anduril.com/guides/video/overview" rel="noreferrer" target="_blank">Video</a>. The demo uses local data and its own flight labels, not a live SDK connection.</p>
          <p><a href="https://www.flickr.com/photos/usairforce/32546022423/" rel="noreferrer" target="_blank">Reference photograph</a> by Staff Sgt. Edward Eagerton, public domain. Cropped, monochrome, markings obscured. The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.</p>
        </section>
      </div>
    </details>
  )
}

export function CaseBrief({ chapter }: { chapter: Chapter }) {
  const handoff = chapter === 'arrival' || chapter === 'acceptance'
  return (
    <main className="wrap briefing">
      <nav className="chapters" aria-label="Brief chapters">
        <a href="#brief" aria-current={chapter === 'timing' ? 'step' : undefined}><span>01</span> Timing</a>
        <a href="#arrival" aria-current={handoff ? 'step' : undefined}><span>02</span> Handoff</a>
        <a href="#platform" aria-current={chapter === 'platform' ? 'step' : undefined}><span>03</span> Platform</a>
      </nav>
      <div className="spread" key={chapter}>
        {chapter === 'timing' ? <Timing /> : handoff ? <Handoff accepted={chapter === 'acceptance'} /> : <Platform />}
      </div>
      <DesignNote />
    </main>
  )
}
