import clearing from './assets/pickup-site.svg?inline'

export type Equipment = 'Hoist' | 'None'
export type Point = { x: number; y: number }
export type AircraftId = '12' | '24' | '36'
export type Aircraft = {
  id: AircraftId
  base: Point
  distance: number
  available: boolean
  pickup: boolean
  hoist: boolean
}

// Coordinates are percentages of an illustration, not geographic positions.
export const pickup = {
  name: 'Cedar Clearing',
  point: { x: 56, y: 56 },
  media: { src: clearing, alt: 'Illustration of a clearing between wooded hills' },
}
export const clinic = { name: 'Haven Clinic', point: { x: 84, y: 72 } }
export const dispatcher = 'Alex Morgan'
export const request = {
  id: 'AV-04',
  routine: 2,
  litter: 1,
  ambulatory: 1,
}
export const fleet: readonly Aircraft[] = [
  { id: '12', base: { x: 53, y: 26 }, distance: 4, pickup: true, hoist: false, available: true },
  { id: '24', base: { x: 25, y: 67 }, distance: 7, pickup: true, hoist: true, available: true },
  { id: '36', base: { x: 14, y: 25 }, distance: 10, pickup: true, hoist: true, available: true },
]

export function requestLines(equipment: Equipment) {
  return [
    ['Pickup site', pickup.name],
    ['Contact', 'Valley team, fictional channel'],
    ['Patients by priority', `${request.routine} routine`],
    ['Special equipment', equipment],
    ['Patients by type', `${request.litter} litter, ${request.ambulatory} ambulatory`],
    ['Injuries (peacetime)', 'Two minor injuries, simulated'],
    ['Site marking', 'Training panel'],
    ['Patient status', 'Two fictional civilians'],
    ['Terrain (peacetime)', 'Clearing in a wooded valley'],
  ]
}

export function exclusion(a: Aircraft, equipment: Equipment) {
  if (!a.available) return 'Unavailable'
  if (!a.pickup) return 'No pickup support'
  if (equipment === 'Hoist' && !a.hoist) return 'No hoist'
  return null
}

export function nearest(aircraft: readonly Aircraft[], equipment: Equipment) {
  return aircraft.filter(a => !exclusion(a, equipment)).sort((a, b) => a.distance - b.distance)[0]?.id ?? null
}
