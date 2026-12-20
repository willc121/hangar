import type { Dispatch } from 'react'
import { Icon } from './Icon'
import { Playback } from './Record'
import { clinic, dispatcher, exclusion, nearest, pickup, request } from './scenario'
import { assignmentFor, currentApproval, time } from './simulation'
import type { Action, DispatchView } from './simulation'

type Props = { view: DispatchView; dispatch: Dispatch<Action> }

function recommendation(view: DispatchView) {
  const { selected, receivedAt, approvals, equipment, revision } = view
  const nearestId = nearest(view.fleet, equipment)
  const previous = approvals.at(-1)
  const approved = currentApproval(view)
  if (!selected) return {
    stage: 'Dispatch blocked', title: 'No eligible aircraft',
    reason: 'No available aircraft meets this request. Reset the simulation to restore the fleet.',
  }
  if (approved) return {
    stage: 'Assignment approved', title: `Rescue ${selected}`,
    reason: `${approved.actor} approved Rescue ${selected} for revision ${revision}. No task has been sent yet.`,
  }
  if (previous?.superseded) {
    const unavailable = !view.fleet.find(a => a.id === previous.aircraft)?.available
    return {
      stage: 'Fresh approval required', title: `Rescue ${selected}`,
      reason: unavailable
        ? `Approval was for Rescue ${previous.aircraft}, now unavailable. Rescue ${selected} needs approval.`
        : `The change superseded approval for Rescue ${previous.aircraft}, revision ${previous.revision}. Approve the new assignment separately.`,
    }
  }
  const alternative = selected !== nearestId
  return {
    stage: receivedAt !== null ? 'Your approval needed' : alternative ? 'Selected alternate' : 'Recommended aircraft',
    title: `Rescue ${selected}`,
    reason: alternative ? `Rescue ${selected} meets the request. Rescue ${nearestId} is the closer eligible aircraft.`
      : equipment === 'Hoist'
        ? 'Rescue 12 is closer, but has no hoist. Rescue 24 is the nearest equipped aircraft.'
        : 'No special equipment is needed. Rescue 12 is the nearest available aircraft.',
  }
}

function progress(view: DispatchView) {
  const aircraft = `Rescue ${view.selected}`
  if (view.stale) return {
    stage: `${aircraft} · ${view.replaying ? 'Replay' : 'On hold'}`, title: 'Submission unconfirmed',
    reason: view.replaying ? 'Replaying the original interruption. There are no confirmed updates at this point in the recording.'
      : view.lookupFailed ? 'No status came back for this ID. Keep the assignment on hold and check again.'
      : 'The reply was lost. The task may already exist. Check the original ID instead of sending another task.',
  }
  const event = view.latest!
  const messages = {
    created: 'The assignment is reserved. Waiting for the crew to confirm receipt.',
    receipt: 'The crew received the task but has not accepted it yet.',
    accepted: 'The crew accepted the assignment. The aircraft is still on the ground.',
    departure: `${aircraft} left for ${pickup.name} at ${time(event.at)}.`,
    pickup: `The aircraft has reached ${pickup.name}. Both patients are still at the site.`,
    aboard: `Both patients are aboard ${aircraft}. The aircraft is still at the pickup site.`,
    transit: `${aircraft} is carrying both patients to ${clinic.name}.`,
    handoff: `The team at ${clinic.name} received both patients at ${time(event.at)}.`,
  }
  return {
    stage: `${aircraft} · ${view.complete ? 'Decision record' : view.replaying ? 'Replay' : 'Assigned'}`,
    title: event.label, reason: messages[event.key],
  }
}

function Choices({ view, dispatch }: Props) {
  const best = nearest(view.fleet, view.equipment)
  return (
    <div className="choices">
      <fieldset className="equipment">
        <legend className="sr-only">Line 4: Special equipment</legend>
        <span aria-hidden="true">Line 4 <b>Equipment</b></span>
        <div className="switch">
          {(['Hoist', 'None'] as const).map(value =>
            <label key={value}>
              <input type="radio" name="equipment" value={value} checked={view.equipment === value}
                onChange={() => dispatch({ type: 'equipment', value })} />
              {value}
            </label>)}
        </div>
      </fieldset>
      <fieldset className="fleet">
        <legend className="sr-only">Select an aircraft. Distances from pickup are fictional.</legend>
        {view.fleet.map(a => {
          const excluded = exclusion(a, view.equipment)
          return (
            <label key={a.id} className="candidate">
              <input type="radio" name="aircraft" checked={view.selected === a.id} disabled={!!excluded}
                onChange={() => dispatch({ type: 'select', id: a.id })} />
              <strong>Rescue {a.id}</strong>
              <span>{a.distance} km</span>
              <span>{excluded || (a.id === best ? 'Nearest fit' : 'Alternate')}</span>
            </label>
          )
        })}
      </fieldset>
    </div>
  )
}

function Interruptions({ view, dispatch }: Props) {
  const approval = currentApproval(view)
  const assignment = assignmentFor(view)
  return (
    <details className="interruptions">
      <summary><Icon name="branch" />Try an interruption
        {view.loseReply && <span>Reply off</span>}<Icon name="down" />
      </summary>
      <div className="interrupt-options">
        <button disabled={!approval} onClick={() => assignment && dispatch({ type: 'unavailable', assignment })}>
          {view.selected ? `Make Rescue ${view.selected} unavailable` : 'No eligible aircraft'}
        </button>
        <p>After approval, before send. A replacement needs its own approval.</p>
        <label>
          <input type="checkbox" checked={view.loseReply}
            onChange={e => dispatch({ type: 'loseReply', value: e.target.checked })} />
          Lose the reply and interrupt updates
        </label>
        <p>Switch this on before sending. You decide when to reconnect.</p>
      </div>
    </details>
  )
}

function FlightRecord({ view }: { view: DispatchView }) {
  const intent = view.intent!
  const approval = currentApproval(view)!
  if (view.stale) return (
    <dl className="facts pending">
      <div><dt>Original ID</dt><dd>{intent.id}</dd></div>
      <div><dt>Last position</dt><dd>Stale · {time(intent.sentAt)}</dd></div>
      <div><dt>Task status</dt><dd>Unknown</dd></div>
    </dl>
  )
  return (
    <div className="flight-record">
      <div className="metric">
        <span>Request receipt to wheels up</span>
        {view.duration === null ? <strong>Awaiting departure</strong> :
          <><strong>{time(view.duration)}</strong> <span>simulated</span>
            <p>Received {time(view.receivedAt!)} · Departed {time(view.departure!.at)}</p></>}
      </div>
      <dl className="facts">
        <div><dt>Approved by</dt><dd>{approval.actor} · Rev {approval.revision}</dd></div>
        <div><dt>Task ID</dt><dd>{intent.id}</dd></div>
        <div><dt>Tasks created</dt><dd>{view.taskCount}</dd></div>
      </dl>
      {view.approvals.filter(a => a.superseded).map(a =>
        <p key={a.revision} className="superseded">Superseded: Rescue {a.aircraft} · Rev {a.revision}</p>)}
      {view.recoveredAt !== null &&
        <p className="recovery">Recovered by original ID at {time(view.recoveredAt)}. No second task sent.</p>}
    </div>
  )
}

function primary(view: DispatchView): { label: string; action?: Action; help?: string } | null {
  if (view.stale && !view.replaying) return {
    label: 'Reconnect by ID', action: { type: 'reconnect', id: view.intent!.id },
    help: 'Reconnect now or advance the clock first. The last confirmed position stays on the map.',
  }
  if (view.complete) return { label: 'Replay flight', action: { type: 'replay' }, help: 'Replay the same task from send. Reset to start a new request.' }
  if (view.intent) return null
  const assignment = assignmentFor(view)
  if (!assignment) return { label: 'Dispatch blocked' }
  if (view.receivedAt === null) return {
    label: 'Submit request', action: { type: 'submit', assignment },
    help: 'Medical authorization is assumed. You approve the aircraft next.',
  }
  if (!currentApproval(view)) return {
    label: `Approve Rescue ${view.selected}`, action: { type: 'approve', assignment },
    help: `You’re approving as ${dispatcher}, a simulated dispatcher. This does not send a task.`,
  }
  return {
    label: 'Send simulated task', action: { type: 'send', assignment },
    help: view.loseReply ? 'The reply will be lost. Reconnect by ID to find out what happened.'
      : view.playing ? 'The flight plays at 10× speed. Pause or step through it after sending.'
      : 'The clock is paused. Use Play or +10 s after sending.',
  }
}

export function Decision({ view, dispatch }: Props) {
  const copy = view.intent ? progress(view) : recommendation(view)
  const next = primary(view)
  return (
    <section className="decision" aria-label="Dispatch decision">
      <div role="status" aria-atomic="true">
        <div className="stage">
          <strong>{copy.stage}</strong><span>{request.id} · Rev {view.revision}</span>
        </div>
        <h2>{copy.title}</h2>
        <p className="reason">{copy.reason}</p>
      </div>
      {view.intent && !view.complete && <div className="playback"><Playback view={view} dispatch={dispatch} /></div>}
      {view.intent ? <FlightRecord view={view} /> : <Choices view={view} dispatch={dispatch} />}
      {next && <div className="next-action">
        <button className="primary" disabled={!next.action}
          onKeyDown={e => { if (e.repeat) e.preventDefault() }}
          onClick={e => {
            // A second click from the same gesture must not approve or send the next step.
            if (e.detail <= 1 && next.action) dispatch(next.action)
          }}>
          {next.label}<Icon name={view.complete || view.stale ? 'reset' : next.action?.type === 'send' ? 'play' : 'forward'} />
        </button>
        {next.help && <p>{next.help}</p>}
      </div>}
      {!view.intent && <Interruptions view={view} dispatch={dispatch} />}
    </section>
  )
}
