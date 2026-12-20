import { clinic, pickup } from './scenario'
import type { Aircraft, Point } from './scenario'
import { phases } from './simulation'
import type { DispatchView } from './simulation'

// The drawing and the marker use the same quadratic curve in the map's coordinate space.
export function leg(from: Point, to: Point) {
  const cx = (from.x + to.x) / 2 + (to.y - from.y) * 0.22
  const cy = (from.y + to.y) / 2 - (to.x - from.x) * 0.22
  return {
    path: `M${from.x},${from.y} Q${cx},${cy} ${to.x},${to.y}`,
    at(t: number): Point {
      return {
        x: (1 - t) ** 2 * from.x + 2 * (1 - t) * t * cx + t ** 2 * to.x,
        y: (1 - t) ** 2 * from.y + 2 * (1 - t) * t * cy + t ** 2 * to.y,
      }
    },
  }
}

export function position(view: DispatchView, aircraft: Aircraft, reducedMotion = false): Point {
  const { latest, intent, now } = view
  if (!latest || intent?.aircraft !== aircraft.id) return aircraft.base
  switch (latest.key) {
    case 'departure':
    case 'transit': {
      const outbound = latest.key === 'departure'
      const from = outbound ? aircraft.base : pickup.point
      if (reducedMotion) return from
      const to = outbound ? pickup.point : clinic.point
      const arrival = phases.find(p => p.key === (outbound ? 'pickup' : 'handoff'))!
      return leg(from, to).at((now - latest.at) / (arrival.after - latest.after))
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
