import { useEffect, useReducer, useRef, useState } from 'react'
import { Decision } from './Decision'
import { Icon, Wordmark } from './Icon'
import { Inspector, RequestSummary, Timeline } from './Record'
import { dispatchView, initialState, reducer } from './simulation'
import type { Action } from './simulation'
import { Valley } from './Valley'

function ThemeSwitch() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  const label = `Use ${dark ? 'light' : 'dark'} theme`
  return (
    <button aria-label={label} title={label} onClick={() => {
      document.documentElement.dataset.theme = dark ? 'light' : 'dark'
      setDark(!dark)
    }}>
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  )
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, initialState)
  const { playing, generation } = state
  const view = dispatchView(state)
  const workspace = useRef<HTMLDivElement>(null)

  function decide(action: Action) {
    if (action.type === 'send' || action.type === 'reconnect' || action.type === 'replay') {
      const panel = workspace.current
      if (panel && panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: 'start' })
    }
    dispatch(action)
  }

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => dispatch({ type: 'tick', generation }), 100)
    return () => window.clearInterval(timer)
  }, [playing, generation])

  return (
    <>
      <header>
        <Wordmark />
        <div className="tools">
          <span className="simulation">Simulation only</span>
          <button aria-label="Reset" title="Reset" onClick={() => dispatch({ type: 'reset' })}>
            <Icon name="reset" /><span>Reset</span>
          </button>
          <ThemeSwitch />
        </div>
      </header>
      <main key={view.run}>
        <div className="sheet">
          <div className="workspace" ref={workspace}>
            <section className="overview" aria-label="Map and pickup request">
              <Valley view={view} onSelect={id => dispatch({ type: 'select', id })} />
              <RequestSummary view={view} />
            </section>
            <Decision view={view} dispatch={decide} />
          </div>
          <Timeline view={view} dispatch={dispatch} />
        </div>
        <Inspector view={view} />
      </main>
    </>
  )
}
