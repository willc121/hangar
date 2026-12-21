import { custody, events, patient, times, transports } from './scenario.ts'
import { initial, mission } from './simulation.ts'
import type { Mission } from './simulation.ts'

export type Chapter = 'timing' | 'arrival' | 'acceptance' | 'platform'
export const chapterTime: Record<Chapter, number> = {
  timing: times.alert,
  arrival: times.aeArrival,
  acceptance: times.aeReturn,
  platform: times.aeReturn,
}

// This exercise uses the recorded event order, not a Lattice API response.
type Report = {
  kind: 'flight'
  id: Mission['tasks'][number]['id']
  status: Mission['tasks'][number]['status']
  order: number
  at: number
}

type Receipt = {
  kind: 'handoff'
  id: typeof patient.id
  holder: (typeof custody)[number]
}

function snapshot(now: number) {
  const view = mission({ ...initial, now })
  const reports = view.tasks.map<Report>(task => ({
    kind: 'flight',
    id: task.id,
    status: task.status,
    order: task.complete ? events.findIndex(event => event.at === task.end) : view.index,
    at: task.complete ? task.end : view.event.at,
  }))
  return { reports, holder: custody[view.current] }
}

export const arrival = snapshot(times.aeArrival)
export const acceptance = snapshot(times.aeReturn)
export const onward = transports[1]

export const handoff: Receipt = { kind: 'handoff', id: patient.id, holder: acceptance.holder }
type Client = Pick<typeof arrival, 'reports' | 'holder'>

export function applyReport(current: Client, incoming: Report | Receipt): Client {
  if (incoming.kind === 'handoff') {
    if (incoming.holder.at <= current.holder.at) return current
    return { ...current, holder: incoming.holder }
  }
  const previous = current.reports.find(report => report.id === incoming.id)
  if (previous && previous.order >= incoming.order) return current
  const reports = previous
    ? current.reports.map(report => report.id === incoming.id ? incoming : report)
    : [...current.reports, incoming]
  return { ...current, reports }
}

export function replayReports(repeat: boolean) {
  const updates: (Report | Receipt)[] = [arrival.reports[1], handoff, acceptance.reports[1]]
  if (repeat) updates.push(arrival.reports[1])
  let client: Client = { reports: [arrival.reports[0]], holder: arrival.holder }
  const trace = updates.map(update => {
    const next = applyReport(client, update)
    const applied = client !== next
    client = next
    return update.kind === 'handoff'
      ? { id: update.id, at: update.holder.at, status: 'CARE ACCEPTED', applied }
      : { ...update, applied }
  })
  return { ...client, trace }
}
