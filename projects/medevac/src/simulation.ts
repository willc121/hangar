import { dispatcher, exclusion, fleet, nearest } from './scenario'
import type { Aircraft, AircraftId, Equipment } from './scenario'

export const phases = [
  { key: 'created', after: 0, label: 'Task created', code: null },
  { key: 'receipt', after: 10, label: 'Task received', code: 'ACK' },
  { key: 'accepted', after: 20, label: 'Assignment accepted', code: 'WILCO' },
  { key: 'departure', after: 40, label: 'Wheels up', code: 'EXECUTING' },
  { key: 'pickup', after: 100, label: 'At pickup site', code: 'EXECUTING' },
  { key: 'aboard', after: 130, label: 'Patients aboard', code: 'EXECUTING' },
  { key: 'transit', after: 150, label: 'In transit to clinic', code: 'EXECUTING' },
  { key: 'handoff', after: 220, label: 'Handoff complete', code: 'DONE_OK' },
] as const

type Phase = (typeof phases)[number]
export type Assignment = { run: number; revision: number; aircraft: AircraftId }
export type Approval = Assignment & {
  actor: string
  at: number
  superseded?: { at: number; reason: string }
}
type Intent = Assignment & { id: string; sentAt: number }
type Update = { taskId: string; phase: Phase['key']; at: number }
type Observation = Update & { learnedAt: number }
type Note = { at: number; label: string; afterTask: boolean }

export type State = {
  run: number
  generation: number
  now: number
  playing: boolean
  replaying: boolean
  receivedAt: number | null
  revision: number
  equipment: Equipment
  fleet: readonly Aircraft[]
  selected: AircraftId | null
  approvals: Approval[]
  loseReply: boolean
  intent: Intent | null
  tasks: Intent[]
  observations: Observation[]
  notes: Note[]
  recoveredAt: number | null
  lookupFailed: boolean
}

export type Action =
  | { type: 'equipment'; value: Equipment }
  | { type: 'select'; id: AircraftId }
  | { type: 'unavailable' | 'submit' | 'approve' | 'send'; assignment: Assignment }
  | { type: 'loseReply'; value: boolean }
  | { type: 'observe'; event: Update }
  | { type: 'reconnect'; id: string }
  | { type: 'tick'; generation: number }
  | { type: 'step'; seconds: 10 | 60 }
  | { type: 'togglePlayback' | 'reset' | 'replay' }

export function initialState(): State {
  return {
    run: 1, generation: 0, now: 0, playing: false, replaying: false, receivedAt: null,
    revision: 1, equipment: 'Hoist', fleet, selected: nearest(fleet, 'Hoist'), approvals: [],
    loseReply: false, intent: null, tasks: [], observations: [], notes: [],
    recoveredAt: null, lookupFailed: false,
  }
}

type Selection = Pick<State, 'run' | 'revision' | 'selected' | 'fleet' | 'equipment'>

export function assignmentFor(s: Selection): Assignment | null {
  const aircraft = s.fleet.find(a => a.id === s.selected)
  if (!aircraft || exclusion(aircraft, s.equipment)) return null
  return { run: s.run, revision: s.revision, aircraft: aircraft.id }
}

function matches(s: Selection, target: Assignment) {
  const current = assignmentFor(s)
  return current && target.run === current.run && target.revision === current.revision &&
    target.aircraft === current.aircraft
}

export function currentApproval(s: Selection & Pick<State, 'approvals'>) {
  return s.approvals.findLast(a => !a.superseded && a.actor === dispatcher && matches(s, a))
}

function note(s: State, label: string, afterTask = false): State {
  return { ...s, notes: [...s.notes, { at: s.now, label, afterTask }] }
}

function revise(s: State, reason: string, changes: Partial<Selection>): State {
  const next: State = {
    ...s, ...changes, revision: s.revision + 1,
    approvals: s.approvals.map(a => a.superseded ? a : { ...a, superseded: { at: s.now, reason } }),
  }
  return s.receivedAt === null ? next : note(next, `${reason} · Rev ${next.revision}`)
}

// The local task's schedule is authoritative. Dispatch only sees delivered observations.
export function eventsAt(task: Intent, now: number): Update[] {
  return phases.filter(p => task.sentAt + p.after <= now).map(p => ({
    taskId: task.id, phase: p.key, at: task.sentAt + p.after,
  }))
}

function originalTask(s: State) {
  return s.tasks.find(t => t.id === s.intent?.id)
}

function record(s: State, event: Update, learnedAt: number): State {
  const task = originalTask(s)
  const expected = phases[s.observations.length]
  if (!task || task.id !== event.taskId || !expected || expected.key !== event.phase ||
      event.at !== task.sentAt + expected.after || event.at > learnedAt || learnedAt > s.now) return s
  return {
    ...s, playing: s.playing && event.phase !== 'handoff',
    observations: [...s.observations, { ...event, learnedAt }],
  }
}

function readTask(s: State, recovering = false): State {
  const task = originalTask(s)
  if (!task) return { ...s, lookupFailed: true }
  const pending = eventsAt(task, s.now).slice(s.observations.length)
  const lastSeen = s.observations.at(-1)?.learnedAt ?? 0
  return pending.reduce((state, event) => record(state, event, recovering ? s.now : Math.max(lastSeen, event.at)), s)
}

function finished(s: State) {
  const last = s.observations.at(-1)
  return last?.phase === 'handoff' && last.learnedAt <= s.now
}

function advance(s: State, seconds: number): State {
  if (s.receivedAt === null || finished(s)) return s
  let next = { ...s, now: s.now + seconds }
  // During a gap even stopping the clock at handoff would disclose an unseen outcome.
  if (s.observations.length && !s.replaying) next = readTask(next)
  if (!finished(next)) return next
  return { ...next, now: next.observations.at(-1)!.learnedAt, playing: false, replaying: false }
}

export function reducer(s: State, action: Action): State {
  switch (action.type) {
    case 'reset':
      return { ...initialState(), run: s.run + 1, generation: s.generation + 1 }
    case 'equipment':
      if (s.intent || s.equipment === action.value) return s
      return revise(s, `Line 4 changed to ${action.value.toLowerCase()}`, {
        equipment: action.value, selected: nearest(s.fleet, action.value),
      })
    case 'select': {
      if (s.intent || s.selected === action.id || !assignmentFor({ ...s, selected: action.id })) return s
      return revise(s, `Selected Rescue ${action.id}`, { selected: action.id })
    }
    case 'unavailable': {
      if (s.intent || !currentApproval(s) || !matches(s, action.assignment)) return s
      const aircraft = s.fleet.map(a => a.id === s.selected ? { ...a, available: false } : a)
      return revise(s, `Rescue ${s.selected} unavailable`, {
        fleet: aircraft, selected: nearest(aircraft, s.equipment),
      })
    }
    case 'submit':
      if (s.receivedAt !== null || s.intent || !matches(s, action.assignment)) return s
      return note({ ...s, receivedAt: s.now, playing: true }, `Request received · Rev ${s.revision}`)
    case 'approve': {
      if (s.receivedAt === null || s.intent || currentApproval(s) || !matches(s, action.assignment)) return s
      const approval = { ...action.assignment, actor: dispatcher, at: s.now }
      return note({ ...s, approvals: [...s.approvals, approval] }, `Approved Rescue ${s.selected} · Rev ${s.revision}`)
    }
    case 'loseReply':
      return s.intent ? s : { ...s, loseReply: action.value }
    case 'send': {
      if (s.intent || s.receivedAt === null || !matches(s, action.assignment) || !currentApproval(s)) return s
      const intent = { ...action.assignment, id: `SIM-${String(s.run).padStart(3, '0')}`, sentAt: s.now }
      const sent = { ...s, intent, tasks: [...s.tasks, intent] }
      return s.loseReply ? note(sent, 'Submission unconfirmed', true) : readTask(sent)
    }
    case 'observe':
      if (s.replaying || !s.observations.length) return s
      return record(s, action.event, s.now)
    case 'reconnect': {
      if (s.replaying || s.observations.length || s.intent?.id !== action.id) return s
      const found = readTask(s, true)
      if (!found.observations.length) return found
      return note({
        ...found, recoveredAt: s.now, lookupFailed: false, playing: !finished(found) && s.playing,
      }, `Reconnected to ${action.id}`, true)
    }
    case 'tick':
      return s.playing && action.generation === s.generation ? advance(s, 1) : s
    case 'step':
      if (s.receivedAt === null || finished(s)) return s
      return advance({ ...s, playing: false, generation: s.generation + 1 }, action.seconds)
    case 'togglePlayback':
      if (s.receivedAt === null || finished(s)) return s
      return { ...s, playing: !s.playing, generation: s.generation + 1 }
    case 'replay':
      if (!s.intent || !finished(s)) return s
      return { ...s, now: s.intent.sentAt, playing: true, replaying: true, generation: s.generation + 1 }
  }
}

// Render from one time-limited projection. Replay reads the same record, including any gap.
export function dispatchView(state: State) {
  const { tasks, observations, notes, recoveredAt, generation: _generation, ...s } = state
  const events = observations.filter(e => e.learnedAt <= s.now).map(e => ({
    ...e, ...phases.find(p => p.key === e.phase)!,
  }))
  const stale = !!s.intent && !events.length
  const latest = events.at(-1)
  const departure = events.find(e => e.key === 'departure')
  const duration = departure && s.receivedAt !== null ? departure.at - s.receivedAt : null
  const timeline = [
    ...notes.filter(n => n.at <= s.now).map(n => ({
      at: n.at, label: n.label, learnedAt: n.at, owner: 'App', order: n.afterTask ? 2 : 0,
    })),
    ...events.map(e => ({
      at: e.at, label: e.label, learnedAt: e.learnedAt, owner: e.code || 'Task', order: 1,
    })),
  ].sort((a, b) => a.at - b.at || a.order - b.order)
  return {
    ...s, latest, stale, duration, timeline, departure, complete: latest?.key === 'handoff',
    recoveredAt: recoveredAt !== null && recoveredAt <= s.now ? recoveredAt : null,
    taskCount: stale ? null : tasks.length,
  }
}

export type DispatchView = ReturnType<typeof dispatchView>

export function time(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':')
}
