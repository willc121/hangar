import { useEffect, useReducer, useSyncExternalStore } from 'react'
import type { Dispatch } from 'react'
import { CaseBrief } from './CaseBrief'
import { chapterTime } from './briefing'
import { AssetBoard, Tasks } from './Dispatch'
import { CasePanel, CustodyChain } from './Handoffs'
import { Icon } from './Icon'
import { MissionMap } from './MissionMap'
import { brief, custody, events, itinerary, leadTime, locations, precedence, stages, times } from './scenario'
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
          <a href="#brief" aria-current={tab === 'brief' ? 'page' : undefined}>Case brief</a>
          <a href="#dispatch" aria-current={tab === 'dispatch' ? 'page' : undefined}>Dispatch</a>
          <a href="#handoffs" aria-current={tab === 'handoffs' ? 'page' : undefined}>Care handoffs</a>
        </nav>
        <div className="zulu"><span className="label">Zulu time</span><time>{zulu(now)}</time></div>
      </div>
    </header>
  )
}

function Summary({ view }: { view: Mission }) {
  return (
    <section className="summary" aria-label="Patient and coverage">
      <div className="custody-strip">
        <div><span className="label">Patient with</span><strong>{custody[view.current].with}</strong></div>
        <Icon name="arrow" />
        <div><span className="label">Next</span><strong>{custody[view.current + 1]?.with ?? 'None'}</strong></div>
      </div>
      <div className={`coverage status ${view.fullCoverage ? 'green' : 'amber'}`}>
        <span>MEDEVAC COVERAGE</span> <strong>{view.coverage}</strong>
        <span className="mobile-clock">{view.elapsed}</span>
      </div>
    </section>
  )
}

function ExerciseBar({ view, dispatch }: { view: Mission; dispatch: Dispatch<Action> }) {
  const label = view.playing ? 'Pause' : view.closed ? 'Replay' : 'Play'
  const stage = stages.findLast(s => s.at <= view.now)
  return (
    <footer>
      <div className="sim-bar wrap" role="group" aria-label="Exercise controls">
        <span className="counter">
          <b>{stage?.label} · </b>Step {String(view.index + 1).padStart(2, '0')} / {events.length}
          <span className="step-track" aria-hidden="true">
            {events.map((event, i) => <i key={event.at} className={i <= view.index ? 'passed' : ''} />)}
          </span>
        </span>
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
        <label>Speed
          <select value={view.speed} onChange={event => {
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
            <p>Arrival with pre-alert: {zulu(times.aeArrival)}. Arrival if requested at {zulu(times.movementReady)}: {zulu(view.arrivalWithoutAlert)}.</p>}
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
            <MissionMap view={view} />
            {board ? <AssetBoard view={view} /> :
              <CasePanel view={view} onConfirm={() => dispatch({ type: 'confirm', at: view.event.at })} />}
          </div>
          {board ? <Tasks view={view} /> : <CustodyChain view={view} />}
        </div>
        <Details view={view} />
      </main>
      <ExerciseBar view={view} dispatch={dispatch} />
    </>
  )
}
