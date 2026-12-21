import { useRef } from 'react'
import { Icon } from './Icon'
import { aircraft, custody, leadTime, patient, precedence, targets, times } from './scenario'
import { zulu } from './simulation'
import type { Mission } from './simulation'

function callsignText(text: string) {
  const asset = aircraft.find(a => text.includes(a.callsign))
  if (!asset) return text
  const [before, after] = text.split(asset.callsign)
  return <>{before}<span className="callsign">{asset.callsign}</span>{after}</>
}

function CaseClock({ view }: { view: Mission }) {
  const { event, eta, landingMargin, pending } = view
  const atHandoff = event.at === times.role2
  const accepted = (atHandoff && !pending) || view.closed
  return (
    <div className="case-clock">
      <dl>
        <div><dt>{view.closed ? 'Total time' : 'Since injury'}</dt><dd>{view.elapsed}</dd></div>
        {view.now < times.launch && <div><dt>Launch by</dt><dd>{zulu(targets.launch)}</dd></div>}
        {atHandoff && pending && <div><dt>Role 2 target</dt><dd>{zulu(targets.surgicalCare)}</dd></div>}
        {eta && view.now >= times.launch &&
          <div className="eta"><dt>{eta.location} ETA</dt><dd>{zulu(eta.at)}</dd></div>}
        {accepted && <div><dt>Injury to care</dt><dd>{view.injuryToCare}</dd></div>}
      </dl>
      {landingMargin !== null && <p>Golden hour margin at ETA: {landingMargin} min</p>}
      {accepted && <p>{times.role2 <= targets.surgicalCare ? 'Golden hour met' : 'Golden hour missed'}</p>}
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
  function inspect() {
    if (view.playing) onPause()
    dialog.current?.showModal()
  }
  return (
    <>
      <button className="record-link" aria-haspopup="dialog" onClick={inspect}>
        Case record <span>9-line, MIST &amp; history</span><Icon name="arrow" />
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
        <div className="reports">
          <details className="report request" open>
            <summary>9-line MEDEVAC request<Icon name="chevron" /></summary>
            <dl>{patient.nineLine.map((line, i) =>
              <div key={line}><dt>L{i + 1}</dt><dd>{line}</dd></div>)}</dl>
          </details>
          <details className="report mist" open>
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
