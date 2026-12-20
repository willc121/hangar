import type { Dispatch } from 'react'
import { Icon } from './Icon'
import { clinic, pickup, request, requestLines } from './scenario'
import { time } from './simulation'
import type { Action, DispatchView } from './simulation'

export function RequestSummary({ view }: { view: DispatchView }) {
  return (
    <details className="request">
      <summary>
        <img src={pickup.media.src} alt={pickup.media.alt} width="88" height="56" />
        <span className="request-copy">
          <strong>{pickup.name} <span className="destination"><Icon name="forward" /> {clinic.name}</span></strong>
          <span>{request.routine} patients · {view.equipment === 'Hoist' ? 'Hoist required' : 'No special equipment'}</span>
        </span>
        <span className="request-link">9-line<span> request</span></span><Icon name="down" />
      </summary>
      <div className="request-body">
        <h3>Fictional peacetime request · {request.id} · Rev {view.revision}</h3>
        <dl>
          {requestLines(view.equipment).map(([name, value], i) =>
            <div key={name}><dt><span>{i + 1}</span>{name}</dt><dd>{value}</dd></div>)}
        </dl>
        <p>Medical authorization is assumed before the simulation starts. Your approval covers the aircraft assignment only.</p>
      </div>
    </details>
  )
}

type PlaybackProps = { view: DispatchView; dispatch: Dispatch<Action> }

export function Playback({ view, dispatch }: PlaybackProps) {
  return (
    <>
      <span className="clock" title="Simulated time in minutes and seconds">
        <Icon name="clock" /> {time(view.now)}
        <span>{view.complete ? 'End' : view.playing ? '10×' : 'Paused'}</span>
      </span>
      {!view.complete && <div className="controls">
        <button onClick={() => dispatch({ type: 'togglePlayback' })}>
          <Icon name={view.playing ? 'pause' : 'play'} />{view.playing ? 'Pause' : 'Play'}
        </button>
        <button aria-label="Step 10 seconds" title="Pause and advance 10 seconds"
          onClick={() => dispatch({ type: 'step', seconds: 10 })}>+10 s</button>
        {view.stale && <button aria-label="Step one minute" title="Pause and advance one minute"
          onClick={() => dispatch({ type: 'step', seconds: 60 })}>+1 min</button>}
      </div>}
    </>
  )
}

export function Timeline({ view, dispatch }: PlaybackProps) {
  const idle = view.receivedAt === null
  return (
    <section className="timeline" aria-label="Mission timeline">
      <div className="timeline-header">
        <h2>Timeline</h2>
        {idle && <p>Choose an aircraft on the map, then submit, approve and send to watch the flight.</p>}
        {!idle && (!view.intent || view.complete) && <Playback view={view} dispatch={dispatch} />}
      </div>
      {!idle && <ol className="timeline-list">
        {view.timeline.map((entry, i) =>
          <li key={`${entry.at}-${entry.label}`} className={i === view.timeline.length - 1 ? 'latest' : ''}>
            <span className="event-time">{time(entry.at)}</span>
            <span className="event-label">{entry.label}
              {entry.at < entry.learnedAt && <small>Learned at {time(entry.learnedAt)}</small>}
            </span>
          </li>)}
      </ol>}
    </section>
  )
}

export function Inspector({ view }: { view: DispatchView }) {
  return (
    <details className="inspector">
      <summary><Icon name="steps" />Decision log &amp; platform concepts<Icon name="down" /></summary>
      <div className="inspector-body">
        <section>
          <h3>Assignment approvals</h3>
          {view.approvals.length === 0 && <p>No aircraft approved yet.</p>}
          {view.approvals.map(a =>
            <div className="approval" key={a.revision}>
              <strong>{a.superseded ? 'Superseded' : 'Approved'} · Rescue {a.aircraft} · Rev {a.revision}</strong>
              <p>{a.actor} at {time(a.at)}{a.superseded && ` · ${a.superseded.reason} at ${time(a.superseded.at)}`}</p>
            </div>)}
          {view.stale && <p>Original ID {view.intent!.id} is unconfirmed. The assignment remains on hold.</p>}
          {view.timeline.length > 0 && <table>
            <caption>Simulated times (minutes:seconds)</caption>
            <thead><tr><th>Event</th><th>At</th><th>Learned</th><th>App or task</th></tr></thead>
            <tbody>{view.timeline.map(entry =>
              <tr key={`${entry.at}-${entry.label}`}>
                <td>{entry.label}</td><td>{time(entry.at)}</td><td>{time(entry.learnedAt)}</td><td>{entry.owner}</td>
              </tr>)}</tbody>
          </table>}
        </section>
        <section>
          <h3>How this relates to Lattice</h3>
          <p>This simulation runs in your browser without an SDK connection. The app decides which aircraft qualify and when to ask for approval.</p>
          <p><strong>Entities.</strong> The aircraft list shows equipment and availability. A task catalog advertises pickup support, so the app checks it again before sending.</p>
          <p><strong>Tasks.</strong> Receipt (ACK) and acceptance (WILCO) happen before takeoff. If a reply goes missing, the app checks the original task ID instead of dispatching again.</p>
          <p><strong>Objects.</strong> The {pickup.name} record links to a local illustration. No file upload is needed.</p>
        </section>
      </div>
    </details>
  )
}
