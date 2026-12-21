import { Icon } from './Icon'
import { aircraft, custody, events, leadTime, patient, precedence, times } from './scenario'
import { zulu } from './simulation'
import type { Mission } from './simulation'

function callsignText(text: string) {
  const asset = aircraft.find(a => text.includes(a.callsign))
  if (!asset) return text
  const [before, after] = text.split(asset.callsign)
  return <>{before}<span className="callsign">{asset.callsign}</span>{after}</>
}

function CaseAction({ view, onConfirm }: { view: Mission; onConfirm: () => void }) {
  const { event, pending, tasks } = view
  const current = tasks.at(-1)
  if (pending && event.action) return (
    <button className="primary" onClick={onConfirm}>
      <span>{callsignText(event.action)}{event.at === times.alert && <small>{leadTime}</small>}</span>
      <Icon name="arrow" />
    </button>
  )
  if (event.recorded) return (
    <div className="recorded"><Icon name="check" />{event.recorded} · {zulu(event.at)}</div>
  )
  if (current && !view.closed) return (
    <a className="task-link" href="#dispatch">View {current.id} · {current.aircraft.callsign}<Icon name="arrow" /></a>
  )
  return null
}

export function CasePanel({ view, onConfirm }: { view: Mission; onConfirm: () => void }) {
  const { event, eta } = view
  const intake = event.at === times.request && view.pending
  return (
    <section className={`case-panel ${intake ? 'intake' : ''}`} aria-label={patient.id}>
      <div className="case-line">
        <span>{patient.id} · </span><span className="status red">{patient.precedence} · {precedence[patient.precedence]}</span>
        <span> · {view.closed ? 'CLOSED' : 'OPEN'}</span>
      </div>
      <div className="event" role="status" aria-atomic="true">
        <div className="event-stamp">
          <span className="label">Step {String(view.index + 1).padStart(2, '0')} / {events.length}</span>
          <time>{zulu(event.at)}</time>
        </div>
        <h2>{callsignText(event.title)}</h2>
        <p className={event.at === times.request ? 'caller' : ''}>
          {event.handoff ? <>Custody: {callsignText(event.handoff)}</> : event.note && callsignText(event.note)}
        </p>
      </div>
      <div className="case-data">
        <div className="case-clock">
          <div><span className="label">{view.closed ? 'Total' : 'Injury clock'}</span><strong>{view.elapsed}</strong></div>
          {event.at === times.role2 && view.pending && <p>ON DECK · HANDOFF PENDING</p>}
          {((event.at === times.role2 && !view.pending) || view.closed) &&
            <p>INJURY TO SURGICAL CARE {view.injuryToCare} · GOLDEN HOUR MET</p>}
          {(event.at === times.aeArrival || view.closed) &&
            <p>PRE-ALERT SAVED ~{view.saved} VS REQUEST AFTER SURGERY</p>}
          {eta && <div className="eta">
            <span>{eta.aircraft} → {eta.location}</span>
            <span>ETA {zulu(eta.at)} · {eta.remaining}</span>
          </div>}
        </div>
        <details className="report request" open={intake}>
          <summary>9-line MEDEVAC request<Icon name="chevron" /></summary>
          <dl>{patient.nineLine.map((line, i) =>
            <div key={line}><dt>L{i + 1}</dt><dd>{line}</dd></div>)}</dl>
        </details>
        <details className="report mist" open={intake}>
          <summary>MIST report<Icon name="chevron" /></summary>
          <dl>{patient.mist.map(([code, text]) =>
            <div key={code}><dt>{code}</dt><dd>{text}</dd></div>)}</dl>
        </details>
      </div>
      <CaseAction view={view} onConfirm={onConfirm} />
    </section>
  )
}

export function CustodyChain({ view }: { view: Mission }) {
  return (
    <ol className="chain" aria-label="Custody chain">
      {custody.map((stage, index) =>
        <li key={stage.label} aria-current={index === view.current ? 'step' : undefined}>
          <div>
            <strong>{callsignText(stage.label)}</strong>
            <span className="acceptance">{index <= view.current ? zulu(stage.at) : 'PENDING'}</span>
          </div>
          {index < custody.length - 1 && <Icon name="arrow" />}
        </li>)}
    </ol>
  )
}
