const strokes = {
  reset: 'M4 10a8 8 0 1 1 1.5 7M4 4v6h6',
  moon: 'M20.5 14A8.8 8.8 0 0 1 10 3.5 8.8 8.8 0 1 0 20.5 14Z',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  forward: 'M4 12h16m-6-6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  branch: 'M5 20v-3c0-6 14-4 14-10V4M5 4v3c0 2 1 3 3 4M15 7l4-4 4 4M1 7l4-4 4 4',
  pause: 'M8 5v14m8-14v14',
  play: 'M7 4v16l13-8Z',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  stale: 'M4 4l16 16M9 6a12 12 0 0 1 11 3M4 9l1-1M7 13a7 7 0 0 1 2-1m8 1-1-1m-5 5a2 2 0 0 1 2 0',
  check: 'm5 12 5 5 9-10',
  steps: 'M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11',
}

export function Icon({ name }: { name: keyof typeof strokes }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={strokes[name]} />
    </svg>
  )
}

export function Wordmark() {
  return (
    <h1>
      <svg viewBox="0 0 44 36" fill="var(--cp-accent)" aria-hidden="true">
        <path d="M0 12 32 1l-4 7-23 8Zm7 6 19-7-4 7-11 4Zm6 6 7-2-3 6Zm21-22 9 4-16 27-7-3Z" />
      </svg>
      <span>Wheels Up</span><span className="subtitle">MEDEVAC Dispatch</span>
    </h1>
  )
}
