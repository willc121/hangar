import { describe, expect, it } from 'vitest'
import { acceptance, applyReport, arrival, handoff, replayReports } from './briefing'
import { heightNM, project, track, widthNM } from './flight'
import { chart, events, locations, times, transports } from './scenario'
import { initial, mission, reducer, speeds, zulu } from './simulation'
import type { State } from './simulation'

const step = (s: State, delta: -1 | 1 = 1) => reducer(s, { type: 'step', delta })
const confirm = (s: State) => reducer(s, { type: 'confirm', at: s.now })
const play = (s: State) => reducer(s, { type: 'toggle' })
function runToStop(s: State) {
  for (let count = 0; count < 2500 && s.playing; count++) {
    s = reducer(s, { type: 'tick', generation: s.generation })
  }
  return s
}

describe('flight and care records', () => {
  it('a newer aircraft report alone cannot transfer care, even at the handoff time', () => {
    const wheelsUp = applyReport(arrival, acceptance.reports[1])
    expect(wheelsUp.reports[1].status).toBe('WHEELS UP')
    expect(wheelsUp.holder).toBe(arrival.holder)
    const transferred = applyReport(wheelsUp, handoff)
    expect(transferred).toEqual(acceptance)
    expect(applyReport(transferred, handoff)).toBe(transferred)
    expect(applyReport(transferred, { ...handoff, holder: arrival.holder })).toBe(transferred)
  })

  it('a duplicate or delayed flight message cannot undo either record or add another task', () => {
    const { reports, holder, trace } = replayReports(true)
    expect(trace.map(item => item.applied)).toEqual([true, true, true, false])
    expect(reports).toEqual(acceptance.reports)
    expect(holder).toEqual(acceptance.holder)
    expect(applyReport(acceptance, acceptance.reports[1])).toBe(acceptance)
  })
})

describe('exercise record', () => {
  it('separates the estimated landing from confirmed surgical care and the onward flight', () => {
    const at = (now: number) => mission({ ...initial, now })
    expect(at(times.launch).injuryToLandingMinutes).toBeNull()
    expect(at(times.onScene).injuryToLandingMinutes).toBe(58)
    expect(at(times.departScene + 120)).toMatchObject({ injuryToLandingMinutes: 58, injuryToCareMinutes: null })
    expect(at(times.role2)).toMatchObject({ current: 1, eta: null, injuryToLandingMinutes: null, injuryToCareMinutes: null })
    expect(at(times.aeLaunch)).toMatchObject({ injuryToLandingMinutes: null, injuryToCareMinutes: 58 })
    expect(at(times.aeReturn - 1)).toMatchObject({ current: 2, eta: null })
    expect(at(times.aeReturn).eta?.at).toBe(times.role3)
  })

  it('keeps coverage, custody and transport status synchronized at all twelve stops', () => {
    let s = initial
    const snapshots = events.map(() => {
      const v = mission(s)
      s = step(s)
      return [zulu(v.now), v.elapsed, v.coverage, v.current, v.tasks.map(t => t.status).join('/')]
    })
    expect(snapshots).toEqual([
      ['0912Z', 'T+0:07', '2/2', 0, ''],
      ['0918Z', 'T+0:13', '1/2', 0, 'WHEELS UP'],
      ['0938Z', 'T+0:33', '1/2', 1, 'ON SCENE'],
      ['0943Z', 'T+0:38', '1/2', 1, 'WHEELS UP'],
      ['1003Z', 'T+0:58', '1/2', 1, 'ON DECK'],
      ['1010Z', 'T+1:05', '1/2', 2, 'COMPLETE'],
      ['1023Z', 'T+1:18', '2/2', 2, 'COMPLETE/TASKED'],
      ['1040Z', 'T+1:35', '2/2', 2, 'COMPLETE/WHEELS UP'],
      ['1125Z', 'T+2:20', '2/2', 2, 'COMPLETE/EN ROUTE'],
      ['1130Z', 'T+2:25', '2/2', 2, 'COMPLETE/ON DECK'],
      ['1150Z', 'T+2:45', '2/2', 3, 'COMPLETE/WHEELS UP'],
      ['1240Z', 'T+3:35', '2/2', 4, 'COMPLETE/COMPLETE'],
    ])
    expect(mission(s).closed).toBe(true)
    expect(step(s)).toBe(s)
    expect(mission(step(s, -1))).toMatchObject({ closed: false, current: 3 })
  })

  it.each(speeds)('stops exactly for both operator actions at %i× and cannot bypass them on Play', speed => {
    const tasked = confirm({ ...initial, speed })
    expect(mission(tasked).tasks).toMatchObject([{ id: 'T1.1', status: 'TASKED' }])
    const onDeck = runToStop(play(tasked))
    expect(mission(onDeck)).toMatchObject({ now: times.role2, hold: true, injuryToCareMinutes: null })
    expect(play(onDeck)).toBe(onDeck)
    const accepted = confirm(onDeck)
    expect(mission(accepted)).toMatchObject({ current: 2, injuryToCareMinutes: 58, tasks: [{ status: 'COMPLETE' }] })
    const alert = runToStop(play(accepted))
    expect(alert.now).toBe(times.alert)
    expect(play(alert)).toBe(alert)
    expect(mission(alert).tasks).toHaveLength(1)
    const sent = confirm(alert)
    expect(confirm(sent)).toBe(sent)
    expect(mission(sent).tasks[1]).toMatchObject({ id: 'T1.2', status: 'TASKED', time: times.aeArrival })
    const closed = runToStop(play(sent))
    const record = mission(closed)
    expect(record).toMatchObject({ closed: true, saved: '1:15', elapsed: 'T+3:35' })
    expect(zulu(record.arrivalWithoutAlert)).toBe('1245Z')
    expect(record.tasks.map(task => zulu(task.time))).toEqual(['1003Z', '1240Z'])
    expect(mission(play(closed))).toMatchObject({ now: times.request, playing: true, closed: false })
  })

  it('seeks, pauses and resets without accepting old ticks, duplicate PMRs or another event’s confirmation', () => {
    const start = play(initial)
    const tick = { type: 'tick', generation: start.generation } as const
    const moving = reducer(start, tick)
    expect(step(moving, -1).now).toBe(times.request)
    const paused = play(moving)
    expect(reducer(paused, tick)).toBe(paused)
    const reset = reducer(moving, { type: 'reset' })
    expect(reducer(play(reset), tick).now).toBe(times.request)
    expect(mission(reset)).toMatchObject({ coverage: '2/2', tasks: [], current: 0 })
    const alert = { ...initial, now: times.alert }
    expect(reducer(alert, { type: 'confirm', at: times.role2 })).toBe(alert)
    const rewound = step(step(confirm(alert)), -1)
    expect(mission(rewound).tasks).toHaveLength(1)
    expect(mission(confirm(rewound)).tasks.map(task => task.id)).toEqual(['T1.1', 'T1.2'])
  })

  it('moves the patient only on the return legs and restores coverage on refuel, not landing', () => {
    for (const task of transports) {
      const midway = (task.depart + task.arrive) / 2
      const outbound = mission({ ...initial, now: midway })
      expect(outbound.airborne).toBe(false)
      expect(outbound.patientPosition).toEqual(project(locations[task.via]))
      const now = (task.return + task.end) / 2
      const inbound = mission({ ...initial, now })
      expect(inbound.patientPosition).toEqual(track(task, now).position)
      expect(inbound.airborne).toBe(true)
      expect(inbound.tasks.at(-1)?.status).toBe('EN ROUTE')
      expect(inbound.tasks.at(-1)?.time).toBe(task.end)
    }
    expect(mission({ ...initial, now: times.refueled - 1 }).coverage).toBe('1/2')
    expect(mission({ ...initial, now: times.movementReady }).eta?.remaining).toBe('0:05')
  })
})

it('uses one north-up chart scale for the two aircraft legs and the NM bar', () => {
  expect(project({ lon: chart.west, lat: chart.north })).toEqual({ x: 0, y: 0 })
  expect(project({ lon: chart.east, lat: chart.south })).toEqual({ x: widthNM, y: heightNM })
  expect(widthNM).toBeCloseTo(317.505, 2)
  expect(heightNM).toBeCloseTo(180, 5)
  const legs = transports.map(t => track(t, t.depart))
  for (const { start, end } of legs) expect(end.x).toBeLessThan(start.x)
  expect(legs[1].end.y).toBeLessThan(legs[1].start.y)
  const distances = legs.map(({ start, end }) => Math.hypot(end.x - start.x, end.y - start.y))
  expect(distances[0]).toBeCloseTo(39.57, 2)
  expect(distances[1]).toBeCloseTo(228.01, 2)
})
