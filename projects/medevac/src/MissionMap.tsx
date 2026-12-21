import { heightNM, locate, project, widthNM } from './flight'
import { chart, itinerary, locations } from './scenario'
import type { Mission } from './simulation'
import './map.css'

function degrees(min: number, max: number) {
  return Array.from({ length: Math.floor(max) - Math.ceil(min) + 1 }, (_, i) => Math.ceil(min) + i)
}

const parallels = degrees(chart.south, chart.north).map(lat => ({
  label: `${lat}°N`, point: project({ lat, lon: chart.west }),
}))
const meridians = degrees(chart.west, chart.east).map(lon => ({
  label: `${lon}°E`, point: project({ lat: chart.north, lon }),
}))

function Graticule({ view }: { view: Mission }) {
  return <>
    <svg className="graticule" viewBox={`0 0 ${widthNM} ${heightNM}`} aria-hidden="true">
      {parallels.map(({ label, point }) =>
        <line key={label} x1="0" x2={widthNM} y1={point.y} y2={point.y} />)}
      {meridians.map(({ label, point }) =>
        <line key={label} x1={point.x} x2={point.x} y1="0" y2={heightNM} />)}
      {view.routes.map(({ id, route }) =>
        <g className="route" key={id}>
          <line x1={route.start.x} y1={route.start.y} x2={route.end.x} y2={route.end.y}
            className={route.planned ? 'planned' : 'flown'} />
          {route.active && <line className="active" x1={route.position.x} y1={route.position.y}
            x2={route.end.x} y2={route.end.y} />}
        </g>)}
    </svg>
    {parallels.map(({ label, point }, index) =>
      <span key={label} className={`degree latitude ${index === parallels.length - 1 ? 'top' : ''}`} style={locate(point)}>{label}</span>)}
    {meridians.map(({ label, point }) =>
      <span key={label} className={`degree longitude ${point.x === widthNM ? 'edge' : ''}`} style={locate(point)}>{label}</span>)}
    {chart.references.map(ref =>
      <span className={`reference ${ref.terrain ? 'terrain' : ''}`} key={ref.name} style={locate(project(ref))}>{ref.name}</span>)}
    <div className="north">N
      <svg viewBox="0 0 20 36" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <path d="M10 34V3M2 16 10 3l8 13" />
      </svg>
    </div>
    <div className="scale" style={{ width: `${chart.scaleNM / widthNM * 100}%` }}>
      <span>0</span><span>{chart.scaleNM / 2}</span><span>{chart.scaleNM} NM</span>
    </div>
  </>
}

function Sites({ view }: { view: Mission }) {
  return <>
    {itinerary.map((id, index) => {
      const site = locations[id]
      const holding = view.site === id && !view.airborne
      const done = index < itinerary.indexOf(view.site) || (view.airborne && id === view.site)
      return (
        <div key={id} className={`map-site site-${index}`} style={locate(project(site))} aria-label={site.name}>
          <span className={`node ${holding ? 'holding' : done ? 'visited' : ''}`} />
          <div className="site-name">
            <strong>{'caption' in site ? site.caption : site.name}</strong>
            <span>{site.subhead}</span>
            <b>{site.short}</b>
          </div>
        </div>
      )
    })}
    {view.airborne && <span className="node holding moving" style={locate(view.patientPosition)} />}
  </>
}

function Markers({ view }: { view: Mission }) {
  return view.fleet.map((a, index) => {
    // Leaders share the exact anchor when several aircraft are at the same airfield.
    const x = a.position.x * 100 / widthNM
    const y = a.position.y * 100 / widthNM
    const anchor = { ...locate(a.position), '--pin-x': `${x}cqw`, '--pin-y': `${y}cqw` }
    return (
      <div key={a.callsign} className={`map-asset rack-${index} ${view.playing ? 'moving' : ''}`}
        style={anchor}
        aria-label={`${a.callsign}: ${a.state}`}>
        <div className="designator"><b>{a.frame}</b>{a.callsign}</div>
      </div>
    )
  })
}

export function MissionMap({ view }: { view: Mission }) {
  return (
    <section className="chart" aria-label="Mission map">
      <div className="map-frame" style={{ maxWidth: `calc(var(--map-height) * ${widthNM / heightNM})` }}>
        <div className="projection" style={{ aspectRatio: `${widthNM} / ${heightNM}` }}>
          <Graticule view={view} />
          <Sites view={view} />
          <Markers view={view} />
          {view.routes.map(({ id, label, route, aircraft }) => {
            const { start, end } = route
            const midpoint = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }
            return <span className="leg-label" key={id} style={locate(midpoint)}>
              <b>{aircraft.callsign}</b>{label}
            </span>
          })}
        </div>
      </div>
    </section>
  )
}
