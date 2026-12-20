import { describe, expect, it } from 'vitest'
import { position } from './flight'
import { clinic, exclusion, fleet, nearest, pickup, request } from './scenario'
import {
  assignmentFor, currentApproval, dispatchView, eventsAt, initialState, reducer,
} from './simulation'
import type { Action, State } from './simulation'

const act = (s: State, ...actions: Action[]) => actions.reduce(reducer, s)
const decide = (s: State, type: 'submit' | 'approve' | 'send' | 'unavailable') =>
  reducer(s, { type, assignment: assignmentFor(s)! })
const step = (s: State, seconds: 10 | 60 = 10) => reducer(s, { type: 'step', seconds })
const tick = (s: State, count = 1) => {
  for (let i = 0; i < count; i++) s = reducer(s, { type: 'tick', generation: s.generation })
  return s
}
const approve = () => decide(tick(decide(initialState(), 'submit'), 12), 'approve')
const send = (lose = false) => decide(reducer(approve(), { type: 'loseReply', value: lose }), 'send')
const reconnect = (s: State) => reducer(s, { type: 'reconnect', id: s.intent!.id })

describe('assignment and human approval', () => {
  it('previews the nearest suitable aircraft and keeps patient totals consistent', () => {
    expect(request.litter + request.ambulatory).toBe(request.routine)
    const s = initialState()
    expect(exclusion(fleet[0], 'Hoist')).toBe('No hoist')
    expect(s.selected).toBe('24')
    expect(reducer(s, { type: 'select', id: '12' })).toBe(s)
    const edited = reducer(s, { type: 'equipment', value: 'None' })
    expect(edited.selected).toBe('12')
    expect(edited.tasks).toHaveLength(0)
    expect(nearest(fleet.map(a => ({ ...a, pickup: a.id === '36' })), 'None')).toBe('36')
  })

  it('binds each action to the reviewed revision even when an edit or selection is undone', () => {
    for (const changes of [
      [{ type: 'equipment', value: 'None' }, { type: 'equipment', value: 'Hoist' }],
      [{ type: 'select', id: '36' }, { type: 'select', id: '24' }],
    ] satisfies Action[][]) {
      const original = approve()
      const old = assignmentFor(original)!
      const changed = act(original, ...changes, { type: 'approve', assignment: old })
      expect(currentApproval(changed)).toBeUndefined()
      expect(changed.approvals[0].superseded?.reason).toBeTruthy()
      expect(decide(changed, 'send').tasks).toHaveLength(0)
      const approved = decide(changed, 'approve')
      expect(reducer(approved, { type: 'send', assignment: old }).tasks).toHaveLength(0)
      expect(decide(approved, 'send').tasks[0]).toMatchObject({ aircraft: '24', revision: 3 })
    }
  })

  it('supersedes a lost aircraft, requires fresh approval, and blocks a fully excluded fleet', () => {
    const swapped = decide(approve(), 'unavailable')
    expect(swapped.selected).toBe('36')
    expect(decide(swapped, 'send').tasks).toHaveLength(0)
    const replacement = decide(tick(swapped, 8), 'approve')
    expect(decide(replacement, 'send').tasks[0].aircraft).toBe('36')
    expect(replacement.approvals[0].superseded?.at).toBe(12)
    expect(currentApproval(replacement)?.at).toBe(20)
    const unavailable = decide(replacement, 'unavailable')
    const assignment = assignmentFor(replacement)!
    expect(assignmentFor(unavailable)).toBeNull()
    expect(act(unavailable, { type: 'approve', assignment }, { type: 'send', assignment }).tasks).toEqual([])
    const blocked = { ...initialState(), fleet: unavailable.fleet }
    expect(reducer(blocked, { type: 'submit', assignment: assignmentFor(initialState())! }).receivedAt).toBeNull()
  })

  it('rechecks capability, equipment, availability and actor immediately before send', () => {
    const original = approve()
    const sendOriginal: Action = { type: 'send', assignment: assignmentFor(original)! }
    for (const patch of [{ pickup: false }, { hoist: false }, { available: false }]) {
      const stale = { ...original, fleet: fleet.map(a => a.id === '24' ? { ...a, ...patch } : a) }
      expect(reducer(stale, sendOriginal).tasks).toHaveLength(0)
    }
    const approvals = original.approvals.map(a => ({ ...a, actor: 'Different actor' }))
    expect(reducer({ ...original, approvals }, sendOriginal).tasks).toHaveLength(0)
  })

  it('rejects duplicate decisions and locks both pending and unconfirmed assignments', () => {
    for (const lose of [false, true]) {
      let s = reducer(initialState(), { type: 'loseReply', value: lose })
      expect(decide(s, 'approve').approvals).toHaveLength(0)
      expect(decide(s, 'send').tasks).toHaveLength(0)
      for (const type of ['submit', 'approve', 'send'] as const) s = decide(decide(s, type), type)
      expect(s.tasks).toHaveLength(1)
      expect(s.approvals).toHaveLength(1)
      expect(act(s, { type: 'equipment', value: 'None' }, { type: 'select', id: '36' },
        { type: 'unavailable', assignment: assignmentFor(s)! }, { type: 'loseReply', value: !lose })).toBe(s)
    }
  })
})

describe('one simulation clock', () => {
  it('counts deliberation from receipt, stops while paused, and rejects old callbacks', () => {
    expect(tick(step(initialState()), 5).now).toBe(0)
    const submitted = decide({ ...initialState(), now: 85 }, 'submit')
    const oldTick: Action = { type: 'tick', generation: submitted.generation }
    const paused = reducer(tick(submitted, 6), { type: 'togglePlayback' })
    expect(tick(paused, 10).now).toBe(91)
    const resumed = reducer(step(paused), { type: 'togglePlayback' })
    expect(reducer(resumed, oldTick)).toBe(resumed)
    const sent = decide(tick(decide(resumed, 'approve'), 2), 'send')
    expect(dispatchView(tick(sent, 40)).duration).toBe(58)
    const fresh = decide(reducer(sent, { type: 'reset' }), 'submit')
    expect(reducer(fresh, oldTick)).toBe(fresh)
  })

  it('separates receipt, acceptance and departure, then moves only on the two flight legs', () => {
    const aircraft = fleet[1]
    const sent = send()
    for (const [elapsed, code] of [[10, 'ACK'], [20, 'WILCO']] as const) {
      const view = dispatchView(tick(sent, elapsed))
      expect(view.latest?.code).toBe(code)
      expect(view.duration).toBeNull()
      expect(position(view, aircraft)).toEqual(aircraft.base)
    }
    const at = (seconds: number, reduced = false) => position(dispatchView(tick(sent, seconds)), aircraft, reduced)
    expect(at(40)).toEqual(aircraft.base)
    expect(dispatchView(tick(sent, 40)).duration).toBe(52)
    expect(at(70).x).toBeGreaterThan(aircraft.base.x)
    expect(at(70).x).toBeLessThan(pickup.point.x)
    expect(at(70, true)).toEqual(aircraft.base)
    for (const t of [100, 130, 150]) expect(at(t)).toEqual(pickup.point)
    expect(at(190).x).toBeGreaterThan(pickup.point.x)
    expect(at(190).x).toBeLessThan(clinic.point.x)
    expect(at(190, true)).toEqual(pickup.point)
    expect(at(220)).toEqual(clinic.point)
    const completed = tick(sent, 300)
    expect(completed.playing).toBe(false)
    expect(completed.now).toBe(232)
    expect(dispatchView(completed).latest?.code).toBe('DONE_OK')
    expect(completed.observations.every(e => e.at === e.learnedAt)).toBe(true)
  })
})

describe('observation and reconciliation', () => {
  it.each([70, 260])('looks up the original ID after a %i second gap without revealing hidden state', elapsed => {
    const lost = tick(send(true), elapsed)
    const view = dispatchView(lost)
    expect(view.stale).toBe(true)
    expect(view.playing).toBe(true)
    expect(view.now).toBe(12 + elapsed)
    expect(view.taskCount).toBeNull()
    expect(view.latest).toBeUndefined()
    expect(view.duration).toBeNull()
    expect(position(view, fleet[1])).toEqual(fleet[1].base)
    expect(view.timeline.every(entry => entry.owner === 'App')).toBe(true)
    const recovered = reconnect(lost)
    expect(recovered.observations[0].taskId).toBe(lost.intent!.id)
    const after = dispatchView(recovered)
    expect(after.taskCount).toBe(1)
    expect(after.duration).toBe(52)
    expect(after.latest?.key).toBe(elapsed === 70 ? 'departure' : 'handoff')
    expect(after.departure).toMatchObject({ at: 52, learnedAt: 12 + elapsed })
    expect(position(after, fleet[1])).toEqual(position(dispatchView(tick(send(), elapsed)), fleet[1]))
    expect(after.timeline.at(-1)?.label).toContain('Reconnected')
    expect(reconnect(recovered)).toBe(recovered)
    const finished = dispatchView(tick(recovered, 300))
    expect(finished.timeline.map(n => n.at)).toEqual(finished.timeline.map(n => n.at).sort((a, b) => a - b))
    expect(finished.complete).toBe(true)
  })

  it('does not infer a failure or retry when the original ID cannot be found', () => {
    const lost = send(true)
    expect(reducer(lost, { type: 'reconnect', id: 'other' })).toBe(lost)
    const unknown = reconnect({ ...lost, tasks: [] })
    expect(dispatchView(unknown)).toMatchObject({ stale: true, taskCount: null, lookupFailed: true })
    expect(decide(unknown, 'send')).toBe(unknown)
  })

  it('ignores early, out-of-order, foreign, duplicate, regressive and post-reset updates', () => {
    const s = send()
    const [, receipt, accepted] = eventsAt(s.tasks[0], 300)
    expect(reducer(s, { type: 'observe', event: receipt })).toBe(s)
    const delayed = { ...s, now: 80 }
    for (const event of [accepted, { ...receipt, taskId: 'other' }, { ...receipt, at: 1 }]) {
      expect(reducer(delayed, { type: 'observe', event })).toBe(delayed)
    }
    const received = reducer(delayed, { type: 'observe', event: receipt })
    expect(received.observations.at(-1)?.learnedAt).toBe(80)
    expect(reducer(received, { type: 'observe', event: receipt })).toBe(received)
    expect(tick(received).observations.at(-1)?.learnedAt).toBe(80)
    const complete = tick(s, 300)
    expect(reducer(complete, { type: 'observe', event: receipt })).toBe(complete)
    const reset = reducer(complete, { type: 'reset' })
    expect(reset.tasks).toEqual([])
    const next = decide(decide(decide(reset, 'submit'), 'approve'), 'send')
    expect(next.intent?.id).not.toBe(s.intent?.id)
    expect(reducer(next, { type: 'observe', event: receipt })).toBe(next)
  })

  it('replays the existing observations with their original gap and no new dispatch', () => {
    const complete = reconnect(tick(send(true), 260))
    const replay = reducer(complete, { type: 'replay' })
    expect(replay.now).toBe(12)
    expect(dispatchView(tick(replay, 240))).toMatchObject({ stale: true, taskCount: null, recoveredAt: null })
    const again = tick(replay, 300)
    expect(again.observations).toBe(complete.observations)
    expect(again.tasks).toBe(complete.tasks)
    expect(dispatchView(again)).toEqual(dispatchView(complete))
  })
})
