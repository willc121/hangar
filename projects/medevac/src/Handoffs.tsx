import { useRef } from 'react'
import { Icon } from './Icon'
import { aircraft, custody, events, leadTime, patient, precedence, targets, times } from './scenario'
import { zulu } from './simulation'
import type { Mission } from './simulation'

function callsignText(text: string) {
  const asset = aircraft.find(a => text.includes(a.callsign))
  if (!asset) return text
  const [before, after] = text.split(asset.callsign)
  return <>{before}<span className="callsign">{asset.callsign}</span>{after}</>
}

function CaseClock({ view }: { view: Mission }) {
  const { event, eta, injuryToLandingMinutes, injuryToCareMinutes, pending } = view
  const atHandoff = event.at === times.role2
  return (
    <div className="case-clock">
      <dl>
        <div><dt>{view.closed ? 'Total time' : 'Since injury'}</dt><dd>{view.elapsed}</dd></div>
        {view.now < times.launch && <div><dt>Launch by</dt><dd>{zulu(targets.launch)}</dd></div>}
        {atHandoff && pending && <div><dt>Injury + 1 hr</dt><dd>{zulu(targets.surgicalCare)}</dd></div>}
        {eta && view.now >= times.launch &&
          <div className="eta"><dt>{eta.location} ETA</dt><dd>{zulu(eta.at)}</dd></div>}
      </dl>
      {injuryToLandingMinutes !== null &&
        <p>Estimated landing: {injuryToLandingMinutes} min after injury.</p>}
      {(atHandoff || view.closed) && injuryToCareMinutes !== null &&
        <p>Surgical team accepted care {injuryToCareMinutes} min after injury.</p>}
    </div>
  )
}

type CaseProps = { view: Mission; onConfirm: () => void; onPause: () => void }

export function CasePanel({ view, onConfirm, onPause }: CaseProps) {
  const { event, pending } = view
  const flight = view.tasks.at(-1)
  const enRoute = flight?.status === 'EN ROUTE' && flight.route.departure === event.at
  const update = enRoute ? `${flight.aircraft.callsign} en route` : !pending && event.recorded
  return (
    <section className="case-panel" aria-label={patient.id}>
      <div className="case-line">
        <span>{patient.id}</span>
        {view.closed ? <span className="status green">CLOSED</span> :
          <span className="status red">{patient.precedence} · {precedence[patient.precedence]}</span>}
      </div>
      <div className="event" role="status" aria-atomic="true">
        <h2>{callsignText(update || event.title)}</h2>
        {event.at === times.role2 && pending && <p>Handoff pending</p>}
        {!update && event.note && <p>{callsignText(event.note)}</p>}
        {view.closed && <p>{event.handoff}</p>}
      </div>
      <CaseClock view={view} />
      {pending && event.action && <button className="primary" onClick={onConfirm}>
        <span>{callsignText(event.action)}{event.at === times.alert && <small>{leadTime}</small>}</span>
        <Icon name="arrow" />
      </button>}
      <CaseRecord view={view} onPause={onPause} />
    </section>
  )
}

function CaseRecord({ view, onPause }: Pick<CaseProps, 'view' | 'onPause'>) {
  const dialog = useRef<HTMLDialogElement>(null)
  const calls = events.filter(event => event.radioCall && event.at <= view.now)
  function inspect() {
    if (view.playing) onPause()
    dialog.current?.showModal()
  }
  return (
    <>
      <button className="record-link" aria-haspopup="dialog" onClick={inspect}>
        Case record <span>Radio, 9-line &amp; MIST</span><Icon name="arrow" />
      </button>
      <dialog className="case-record" ref={dialog} aria-labelledby="record-title">
        <form method="dialog">
          <h2 id="record-title">Case record · {patient.id}</h2>
          <button>Close</button>
        </form>
        <div className="last-report">
          <p><time>{zulu(view.event.at)}</time> · {view.event.title}</p>
          {view.event.handoff && !view.pending && <p>{view.event.handoff}</p>}
          {view.eta &&
            <p>{view.eta.aircraft} → {view.eta.location} · ETA {zulu(view.eta.at)} · {view.eta.remaining} remaining</p>}
        </div>
        {calls.length > 0 && <section className="radio-log" aria-label="Simulated radio calls">
          <h3>Simulated radio calls</h3>
          <ol>{calls.map(call =>
            <li key={call.at}><time>{zulu(call.at)}</time><span>{call.radioCall}</span></li>)}</ol>
          <p>POI: Point of injury · RTB: Return to base</p>
        </section>}
        <div className="reports">
          <details className="report request" open={!calls.length}>
            <summary>9-line MEDEVAC request<Icon name="chevron" /></summary>
            <dl>{patient.nineLine.map((line, i) =>
              <div key={line}><dt>L{i + 1}</dt><dd>{line}</dd></div>)}</dl>
          </details>
          <details className="report mist" open={!calls.length}>
            <summary>MIST report<Icon name="chevron" /></summary>
            <dl>{patient.mist.map(([code, text]) =>
              <div key={code}><dt>{code}</dt><dd>{text}</dd></div>)}</dl>
          </details>
        </div>
        <h3>Handoff history</h3>
        <CustodyChain view={view} />
      </dialog>
    </>
  )
}

function CustodyChain({ view }: { view: Mission }) {
  return (
    <ol className="chain" aria-label="Custody chain">
      {custody.map((stage, index) =>
        <li key={stage.label} aria-current={index === view.current ? 'step' : undefined}>
          <strong>{callsignText(stage.label)}</strong>
          <span className="acceptance">{index <= view.current ? zulu(stage.at) : 'PENDING'}</span>
        </li>)}
    </ol>
  )
}
