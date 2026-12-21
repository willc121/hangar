import { chart, locations } from './scenario.ts'
import type { Transport } from './scenario.ts'

export type Point = { x: number; y: number }

const nmPerDegree = 60
const longitudeScale = Math.cos(chart.standardParallel * Math.PI / 180)
export const widthNM = (chart.east - chart.west) * nmPerDegree * longitudeScale
export const heightNM = (chart.north - chart.south) * nmPerDegree

// Coordinates are nautical miles in the chart plane. SVG and HTML use this same projection.
export function project({ lat, lon }: { lat: number; lon: number }): Point {
  return {
    x: (lon - chart.west) * longitudeScale * nmPerDegree,
    y: (chart.north - lat) * nmPerDegree,
  }
}

export function locate({ x, y }: Point) {
  return { left: `${100 * x / widthNM}%`, top: `${100 * y / heightNM}%` }
}

export function track(task: Transport, now: number) {
  const home = project(locations[task.aircraft.base])
  const stop = project(locations[task.via])
  const returning = now >= task.return
  const start = returning ? stop : home
  const end = returning ? home : stop
  const departure = returning ? task.return : task.depart
  const arrival = returning ? task.end : task.arrive
  const fraction = Math.max(0, Math.min(1, (now - departure) / (arrival - departure)))
  const position = {
    x: start.x + (end.x - start.x) * fraction,
    y: start.y + (end.y - start.y) * fraction,
  }
  return {
    start, end, position, departure,
    active: now >= departure && now < arrival,
    planned: now < departure,
  }
}
