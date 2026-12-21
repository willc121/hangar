const icons = {
  arrow: 'M3 12h18m-7-7 7 7-7 7',
  checkBack: 'M20 11a8 8 0 1 1-3-5M20 3v6h-6',
  next: 'M5 5l10 7-10 7ZM19 5v14',
  previous: 'M19 5 9 12l10 7ZM5 5v14',
  play: 'M6 4l13 8-13 8Z',
  pause: 'M8 5v14m8-14v14',
  reset: 'M4 4v6h6M4 10a8 8 0 1 1 2 8',
  chevron: 'M6 9l6 6 6-6',
  check: 'm4 12 5 5L20 6',
}

export function Icon({ name }: { name: keyof typeof icons }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor">
    <path d={icons[name]} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
  </svg>
}
