import { clinic, pickup } from './scenario'
import type { Aircraft, Point } from './scenario'
import { phases } from './simulation'
import type { DispatchView } from './simulation'

function interpolate(from: Point, to: Point, t: number): Point {
  return { x: (1 - t) * from.x + t * to.x, y: (1 - t) * from.y + t * to.y }
}

export function leg(from: Point, to: Point, t = 1) {
  const bend = {
    x: (from.x + to.x) / 2 + (to.y - from.y) * 0.22,
    y: (from.y + to.y) / 2 - (to.x - from.x) * 0.22,
  }
  // Split the curve at the aircraft so the trail ends there at any map aspect ratio.
  const control = interpolate(from, bend, t)
  const end = interpolate(control, interpolate(bend, to, t), t)
  return {
    path: `M${from.x},${from.y} Q${control.x},${control.y} ${end.x},${end.y}`,
    end,
  }
}

export function legProgress({ latest, now }: DispatchView, reducedMotion: boolean) {
  if (reducedMotion || !latest || (latest.key !== 'departure' && latest.key !== 'transit')) return 0
  const arrival = phases.find(p => p.key === (latest.key === 'departure' ? 'pickup' : 'handoff'))!
  return (now - latest.at) / (arrival.after - latest.after)
}

export function position(view: DispatchView, aircraft: Aircraft, reducedMotion = false): Point {
  const { latest, intent } = view
  if (!latest || intent?.aircraft !== aircraft.id) return aircraft.base
  switch (latest.key) {
    case 'departure':
    case 'transit': {
      const outbound = latest.key === 'departure'
      const from = outbound ? aircraft.base : pickup.point
      const to = outbound ? pickup.point : clinic.point
      return leg(from, to, legProgress(view, reducedMotion)).end
    }
    case 'pickup':
    case 'aboard':
      return pickup.point
    case 'handoff':
      return clinic.point
    default:
      return aircraft.base
  }
}
