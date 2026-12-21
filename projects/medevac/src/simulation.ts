import { project, track } from './flight.ts'
import { aircraft, arrivalWithoutAlert, custody, events, itinerary, locations, times, transports } from './scenario.ts'
import type { Transport } from './scenario.ts'

const pad = (value: number) => String(value).padStart(2, '0')
export const zulu = (s: number) => `${pad(Math.floor(s / 3600))}${pad(Math.floor(s / 60) % 60)}Z`
export const duration = (s: number) => `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}`
export const speeds = [60, 120, 240, 480] as const
export const tickMs = 100
export type Speed = (typeof speeds)[number]

export type State = {
  run: number
  now: number
  playing: boolean
  speed: Speed
  confirmed: boolean
  generation: number
}
export type Action =
  | { type: 'step'; delta: -1 | 1 }
  | { type: 'confirm'; at: number }
  | { type: 'speed'; speed: Speed }
  | { type: 'tick'; generation: number }
  | { type: 'toggle' | 'reset' }

export const initial: State = {
  run: 0, now: times.request, playing: false, speed: 240, confirmed: false, generation: 0,
}

const indexAt = (now: number) => events.findLastIndex(event => event.at <= now)

function awaitingAction(s: State) {
  return !s.confirmed && events.some(event => event.at === s.now && event.hold)
}

export function reducer(s: State, action: Action): State {
  const generation = s.generation + 1
  switch (action.type) {
    case 'reset': return { ...initial, run: s.run + 1, generation }
    case 'step': {
      const index = indexAt(s.now)
      const step = events[action.delta === -1 && s.now > events[index].at ? index : index + action.delta]
      if (!step) return s
      return { ...s, now: step.at, playing: false, confirmed: false, generation }
    }
    case 'confirm':
      if (s.playing || s.confirmed || s.now !== action.at || !events[indexAt(s.now)].action) return s
      return { ...s, confirmed: true }
    case 'speed': return { ...s, speed: action.speed, generation }
    case 'toggle':
      if (awaitingAction(s)) return s
      if (s.now === times.role3) return { ...initial, run: s.run + 1, speed: s.speed, playing: true, generation }
      return { ...s, playing: !s.playing, confirmed: true, generation }
    case 'tick': {
      if (!s.playing || action.generation !== s.generation) return s
      const stop = events.find(e => e.at > s.now && e.hold)?.at ?? times.role3
      const now = Math.min(s.now + s.speed * tickMs / 1000, stop)
      return { ...s, now, confirmed: false, playing: now < stop }
    }
  }
}

function taskView(task: Transport, now: number, pending: boolean) {
  const route = track(task, now)
  const issued = now > task.tasked || (now === task.tasked && !pending)
  const complete = now >= task.end && !(now === task.end && pending)
  const status = complete ? 'COMPLETE'
    : now < task.depart ? 'TASKED'
    : route.active && now - route.departure < 60 ? 'WHEELS UP'
    : route.active ? 'EN ROUTE'
    : now >= task.end ? 'ON DECK' : task.stop
  const time = complete ? task.end : now < task.arrive ? task.arrive : task.end
  return { ...task, route, issued, complete, status, time }
}

export function mission(s: State) {
  const index = indexAt(s.now)
  const event = events[index]
  const pending = !!event.action && event.at === s.now && !s.confirmed && !s.playing
  const routes = transports.map(task => taskView(task, s.now, pending))
  const tasks = routes.filter(task => task.issued)
  const fleet = aircraft.map(asset => {
    const task = tasks.find(t => t.aircraft === asset)
    const ready = !task || (task.ready !== null && s.now >= task.ready)
    const state = ready || (asset.medevac && s.now < task.depart) ? asset.state
      : task.complete ? 'ON DECK' : task.status
    return {
      ...asset, state, available: state === asset.state, task: task && !task.complete ? task.id : null,
      position: task?.route.position ?? project(locations[asset.base]),
    }
  })
  const current = custody.findLastIndex(c => c.at < s.now || (c.at === s.now && !pending))
  const transport = routes.find(task => task.route.active && s.now >= task.return)
  const site = itinerary[routes.filter(task => s.now >= task.end).length]
  const coverage = fleet.filter(a => a.medevac)
  const available = coverage.filter(a => a.available)
  const activeTask = tasks.find(task => !task.complete)
  const eta = activeTask && activeTask.status !== 'ON DECK' && activeTask.time > s.now ? {
    aircraft: activeTask.aircraft.callsign,
    at: activeTask.time,
    location: locations[s.now < activeTask.arrive ? activeTask.via : activeTask.aircraft.base].short,
    remaining: duration(activeTask.time - Math.floor(s.now / 60) * 60),
  } : null
  const injuryToLandingMinutes = eta && activeTask?.aircraft.medevac && s.now >= activeTask.arrive
    ? (eta.at - times.injury) / 60 : null
  const injuryToCareMinutes = custody[current].at >= times.role2
    ? (times.role2 - times.injury) / 60 : null
  return {
    ...s, index, event, pending, hold: awaitingAction(s), fleet, tasks, routes, current, site,
    patientPosition: transport?.route.position ?? project(locations[site]),
    airborne: !!transport && s.now !== transport.return,
    coverage: `${available.length}/${coverage.length}`, fullCoverage: available.length === coverage.length,
    eta, injuryToLandingMinutes, injuryToCareMinutes,
    closed: s.now === times.role3,
    elapsed: `T+${duration(s.now - times.injury)}`,
    arrivalWithoutAlert, saved: duration(arrivalWithoutAlert - times.aeArrival),
  }
}

export type Mission = ReturnType<typeof mission>
