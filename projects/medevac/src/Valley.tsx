import { useSyncExternalStore } from 'react'
import { leg, legProgress, position } from './flight'
import { Helicopter } from './Helicopter'
import { Icon } from './Icon'
import { clinic, exclusion, pickup, request } from './scenario'
import type { AircraftId, Point } from './scenario'
import { time } from './simulation'
import type { DispatchView } from './simulation'
import './valley.css'

const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
function onMotionChange(notify: () => void) {
  motion.addEventListener('change', notify)
  return () => motion.removeEventListener('change', notify)
}

function Terrain() {
  return (
    <svg className="terrain" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <path id="hill" vectorEffect="non-scaling-stroke" d="M-348-51C-314-131-242-128-200-196S-54-238 9-198C82-153 134-203 206-138S273-31 353 28C408 68 347 148 252 148S126 249 35 220C-64 188-62 126-141 131S-316 118-352 55Q-377 15-348-51Z" />
        <g id="ridge">
          {[1.6, 1.46, 1.33, 1.22, 1.13, 1.04, 0.95, 0.86, 0.77, 0.65, 0.54, 0.42, 0.31, 0.2, 0.1].map((n, i) =>
            <use key={n} href="#hill" transform={`translate(${i * -3} ${i * 2}) rotate(${i * 1.1}) scale(${n})`}
              className={i % 5 === 0 ? 'index-contour' : undefined} />)}
        </g>
        <path id="stream" d="M762-32C730 36 625 6 600 74S491 134 496 183C502 237 422 242 454 303S423 386 388 412C343 446 427 477 347 518S240 555 224 649" />
        <pattern id="grove" width="47" height="49" patternUnits="userSpaceOnUse">
          <path d="m4 24 4-8 4 8H4Zm25-11 3-6 3 6h-6Zm-9 28 4-9 4 9h-8Zm18-8 3-6 3 6h-6Z" />
        </pattern>
      </defs>
      <g className="ridges">
        <use href="#ridge" transform="translate(48 38) rotate(-28) scale(.93 1.1)" />
        <use href="#ridge" transform="translate(914 100) rotate(18) scale(.76 .59)" />
        <use href="#ridge" transform="translate(700 688) rotate(-28) scale(.84 1.04)" />
        <use href="#ridge" transform="translate(-64 571) rotate(-40) scale(.56 .54)" />
      </g>
      <g className="woods" fill="url(#grove)">
        <path d="M-20 247C67 229 104 331 167 290S227 246 304 259L246 352C201 339 158 362 125 390S-9 399-20 359Z" />
        <path d="M732 52C677 147 718 183 648 209L575 254Q642 289 716 223C758 193 865 170 864 112L807 139Z" />
        <path d="M490 536Q488 480 556 466T644 421L605 516Q554 502 490 536Z" />
      </g>
      <g className="water">
        <path d="M-20 125C73 105 150 217 225 201S307 232 368 221Q440 207 448 276M1020 257C911 255 894 312 766 264S678 339 617 331Q523 317 456 362" />
        <use href="#stream" strokeWidth="18" />
        <use href="#stream" stroke="var(--cp-surface)" strokeWidth="14" />
        <use href="#stream" strokeWidth="8" />
      </g>
    </svg>
  )
}

function locate(point: Point) {
  return { left: `${point.x}%`, top: `${point.y}%` }
}

function Site({ receiving = false }: { receiving?: boolean }) {
  const site = receiving ? clinic : pickup
  return (
    <div className={`marker site ${receiving ? 'clinic' : 'clearing'}`} style={locate(site.point)}>
      <span className="site-symbol">{receiving ? 'H' : null}</span>
      <span className="map-label">{site.name}<small>{receiving ? 'Receiving' : 'Pickup'}</small></span>
    </div>
  )
}

export function Valley({ view, onSelect }: { view: DispatchView; onSelect: (id: AircraftId) => void }) {
  const reduced = useSyncExternalStore(onMotionChange, () => motion.matches)
  const selected = view.fleet.find(a => a.id === view.selected)
  const phase = view.latest?.key
  const flying = !!view.departure
  const onsite = flying && phase !== 'departure'
  const towardClinic = phase === 'transit' || phase === 'handoff'
  const progress = legProgress(view, reduced)
  const animate = view.playing && progress > 0 && view.recoveredAt !== view.now
  const caption = view.stale ? `Stale position · Last seen ${time(view.intent!.sentAt)}`
    : !selected ? 'No aircraft selected'
    : flying ? `Rescue ${selected.id} · ${view.latest!.label}`
    : view.intent ? `Rescue ${selected.id} · On the ground` : 'Proposed pickup'

  return (
    <div className="map" role={view.intent ? 'img' : 'group'} aria-label={`Fictional map of Alder Valley. Pickup at ${pickup.name}, destination ${clinic.name}. ${selected ? `Rescue ${selected.id} selected.` : ''} ${caption}.`}>
      <Terrain />
      <div className="map-heading">
        Alder Valley <span>Fictional map</span><span className="compact-count">{request.routine} patients</span>
      </div>
      <div className={`plot ${animate ? 'in-flight' : ''}`}>
        {selected && !view.stale &&
          <svg className="routes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path className={`route ${towardClinic ? 'highlight' : ''} ${view.complete ? 'traveled' : ''}`}
              d={leg(pickup.point, clinic.point).path} />
            <path className={`route highlight ${onsite ? 'traveled' : ''}`}
              d={leg(selected.base, pickup.point).path} />
            {progress > 0 && <path className="route highlight traveled trail"
              d={towardClinic ? leg(pickup.point, clinic.point, progress).path : leg(selected.base, pickup.point, progress).path} />}
          </svg>}
        {selected && flying && <span className="marker origin" style={locate(selected.base)} />}
        <Site />
        <Site receiving />
        {view.fleet.map(a => {
          const active = selected?.id === a.id
          const moved = active && flying
          const stale = active && view.stale
          const reason = exclusion(a, view.equipment)
          const marker = <>
            <span className="airframe"><Helicopter hoist={a.hoist} /></span>
            {!moved && <span className="map-label">
              Rescue {a.id}
              {!a.available && <small>Unavailable</small>}
              {stale && <small>Stale</small>}
            </span>}
          </>
          return (
            <div key={a.id} data-aircraft={a.id} style={locate(position(view, a, reduced))}
              className={`marker aircraft ${active ? 'selected' : ''} ${!a.available ? 'unavailable' : ''} ${stale ? 'stale' : ''} ${moved ? 'moving' : ''}`}>
              {view.intent ? marker : <button
                aria-label={`Select Rescue ${a.id} on map${reason ? `: ${reason}` : ''}`}
                aria-pressed={active} disabled={!!reason} title={reason ?? `Select Rescue ${a.id}`}
                onClick={() => onSelect(a.id)}>
                {marker}
              </button>}
            </div>
          )
        })}
      </div>
      <div className={`map-caption ${view.stale ? 'stale' : ''}`}>
        {view.stale ? <Icon name="stale" /> : selected && <span className={flying ? 'solid' : ''} />}
        {caption}
      </div>
    </div>
  )
}
