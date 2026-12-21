import { useEffect, useReducer, useSyncExternalStore } from 'react'
import type { Dispatch } from 'react'
import { CaseBrief } from './CaseBrief'
import { chapterTime } from './briefing'
import { AssetBoard, Tasks } from './Dispatch'
import { CasePanel } from './Handoffs'
import { Icon } from './Icon'
import { MissionMap } from './MissionMap'
import { brief, custody, events, itinerary, leadTime, locations, precedence, times, transports } from './scenario'
import { initial, mission, reducer, speeds, tickMs, zulu } from './simulation'
import type { Action, Mission } from './simulation'

function onTabChange(notify: () => void) {
  window.addEventListener('hashchange', notify)
  return () => window.removeEventListener('hashchange', notify)
}

function currentScreen() {
  switch (window.location.hash) {
    case '#brief': return 'timing'
    case '#dispatch': return 'dispatch'
    case '#arrival': return 'arrival'
    case '#acceptance': return 'acceptance'
    case '#platform': return 'platform'
    default: return 'handoffs'
  }
}

function startExercise(search: string) {
  const time = new URLSearchParams(search).get('at')
  if (time === null) return initial
  const step = events.find(event => zulu(event.at) === time)
  if (!step) {
    console.warn('No exercise step at the requested time. Starting at the 9-line.')
    return initial
  }
  return { ...initial, now: step.at }
}

function Header({ now, tab }: { now: number; tab: 'brief' | 'dispatch' | 'handoffs' }) {
  return (
    <header>
      <div className="exercise-banner">EXERCISE // SIMULATED DATA</div>
      <div className="header-body wrap">
        <h1>MEDEVAC C2</h1>
        <nav aria-label="Mission">
          <a href="#handoffs" aria-current={tab === 'handoffs' ? 'page' : undefined}>Care handoffs</a>
          <a href="#dispatch" aria-current={tab === 'dispatch' ? 'page' : undefined}>Dispatch</a>
          <a href="#brief" aria-current={tab === 'brief' ? 'page' : undefined}>Case brief</a>
        </nav>
        <div className="zulu"><span className="label">Zulu time</span><time>{zulu(now)}</time></div>
      </div>
    </header>
  )
}

function Summary({ view }: { view: Mission }) {
  const next = custody[view.current + 1]
  return (
    <section className="summary" aria-label="Patient and flight readiness">
      <div className="custody-strip">
        <div><span className="label">Patient with</span><strong>{custody[view.current].with}</strong></div>
        {next && <>
          <Icon name="arrow" />
          <div><span className="label">Next</span><strong>{next.with}</strong></div>
        </>}
      </div>
      <div className={`coverage status ${view.pairReadiness === 'READY' ? 'green' : 'amber'}`}>
        <span>{transports[0].name}</span> <strong>{view.pairReadiness}</strong>
      </div>
    </section>
  )
}

function ExerciseBar({ view, dispatch }: { view: Mission; dispatch: Dispatch<Action> }) {
  const label = view.playing ? 'Pause' : view.closed ? 'Replay' : 'Play'
  return (
    <footer>
      <div className="sim-bar wrap" role="group" aria-label="Exercise controls">
        <span className="counter"><span>Step </span>{view.index + 1}/{events.length}</span>
        <div className="controls">
          <button disabled={view.now === times.request} onClick={() => dispatch({ type: 'step', delta: -1 })}
            title="Step back" aria-label="Step back"><Icon name="previous" /><span>Step back</span></button>
          <button onClick={() => dispatch({ type: 'toggle' })} className="play" disabled={view.hold}
            title={view.hold ? view.event.action : label}>
            <Icon name={view.playing ? 'pause' : 'play'} />{label}
          </button>
          <button disabled={view.closed} onClick={() => dispatch({ type: 'step', delta: 1 })}
            title="Step forward" aria-label="Step forward"><span>Step forward</span><Icon name="next" /></button>
          <button title="Reset" aria-label="Reset" onClick={() => dispatch({ type: 'reset' })}>
            <Icon name="reset" /><span>Reset</span>
          </button>
        </div>
        <label><span>Speed</span>
          <select aria-label="Speed" value={view.speed} onChange={event => {
            const speed = speeds.find(value => value === Number(event.target.value))
            if (speed) dispatch({ type: 'speed', speed })
          }}>
            {speeds.map(speed => <option key={speed} value={speed}>{speed}×</option>)}
          </select>
          <Icon name="chevron" />
        </label>
      </div>
    </footer>
  )
}

function Details({ view }: { view: Mission }) {
  return (
    <details className="details">
      <summary>What this scenario models<Icon name="chevron" /></summary>
      <div className="brief">
        <section>
          <h2>Exercise</h2>
          <p>{brief.scope}</p>
          <p>{brief.playback}</p>
          <p>Injury {zulu(times.injury)} · {leadTime}</p>
          <p>{brief.timing}</p>
          {view.now >= times.aeArrival &&
            <p>Arrival with pre-alert: {zulu(times.aeArrival)}. If requested at {zulu(times.movementReady)} with the same lead time: {zulu(view.arrivalWithoutAlert)}, {view.saved} later.</p>}
        </section>
        <section>
          <h2>Locations</h2>
          {itinerary.map(id => {
            const site = locations[id]
            return <p key={id}><strong>{site.name}</strong><br />{site.use} · {site.role}</p>
          })}
        </section>
        <section>
          <h2>Precedence</h2>
          <p>{Object.entries(precedence).map(([code, value]) => `${code} ${value}`).join(' · ')}</p>
          {brief.terms.map(text => <p key={text}>{text}</p>)}
        </section>
      </div>
    </details>
  )
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, window.location.search, startExercise)
  const screen = useSyncExternalStore(onTabChange, currentScreen)
  const exercise = screen === 'dispatch' || screen === 'handoffs'
  const { playing, generation } = state

  useEffect(() => {
    if (!playing || !exercise) return
    const timer = window.setInterval(() => dispatch({ type: 'tick', generation }), tickMs)
    return () => window.clearInterval(timer)
  }, [exercise, playing, generation])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [screen])

  if (!exercise) return <>
    <Header now={chapterTime[screen]} tab="brief" />
    <CaseBrief chapter={screen} />
  </>

  const board = screen === 'dispatch'
  const view = mission(state)
  return (
    <>
      <Header now={view.now} tab={screen} />
      <main className="wrap" key={state.run}>
        <div className={`console ${board ? 'dispatch' : 'care'}`}>
          <Summary view={view} />
          <div className="workspace">
            <MissionMap view={view} detailed={board} />
            {board ? <AssetBoard view={view} /> :
              <CasePanel view={view} onConfirm={() => dispatch({ type: 'confirm', at: view.event.at })}
                onPause={() => dispatch({ type: 'toggle' })} />}
          </div>
          {board && <Tasks view={view} />}
        </div>
        <Details view={view} />
      </main>
      <ExerciseBar view={view} dispatch={dispatch} />
    </>
  )
}
