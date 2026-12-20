export function Helicopter({ hoist }: { hoist: boolean }) {
  return (
    <svg className="helicopter" viewBox="0 0 264 90" fill="currentColor" aria-hidden="true">
      <g className="main-rotor">
        <path d="M33 8 133 5h27l100 3-2 3-99-1h-25L35 11Z" />
      </g>
      <path d="M138 7l5-5h9l6 5-5 5h-2v12h-8V12Z" />
      <path d="M14 12h10l20 21 65 4 16-9 40-2 24 4 19 17 13 5q9 3 7 10l-7 5-22 3h-81L94 56 33 44l-8-6Z" />
      <path d="M5 38l14-5 40 1 5 4-29 3Z" />
      <path d="m37 36 64 4-7 7-55-7Z" className="panel" />
      <path d="m95 36 10-11 29-4 6-6h21l12 5 4 10-14 5h-51Z" />
      <path d="m105 26 28-3 11-5h15l-7 9-30 4-11-1Zm54-6h8l6 8h-18Z" className="panel" />
      <path d="m99 28 11-2 6 5-5 4-13-1Z" className="glass" />
      <path d="M131 34h30v32h-30z" className="panel" />
      <path d="M193 48h11l-17-15h-5l-1 14Zm-16-14h-11v14h10Zm-52 2h-13v12h13Z" className="glass" />
      <path d="m189 56 16-5 8 2-6 4h-18Zm-3 6h22l-4 4h-17ZM81 46l16 3 22 13h51l-2 4h-49l-24-13Z" className="panel" />
      <path d="M58 45 52 70h5l9-22Zm106 15 10 20h6l-5-21Zm13 3 15 15h4l-9-16Z" />
      <circle cx="54" cy="73" r="6" />
      <circle cx="194" cy="78" r="7" />
      <circle cx="177" cy="79" r="9" />
      <circle cx="177" cy="79" r="3.5" className="panel" />
      {hoist && <path d="M155 28h20v7h-17v8h-4V32h-4v-4Z" className="winch" />}
      <g transform="translate(19 19)">
        <g className="tail-rotor">
          <path d="M-5-17h5L3-2l14-4v5L2 3l4 14H1L-3 2l-14 4V1l15-4Z" />
        </g>
        <circle r="4" className="glass" />
      </g>
      <circle cx="146" cy="50" r="15" className="medical-badge" />
      <path d="M142 39h8v7h7v8h-7v7h-8v-7h-7v-8h7Z" className="glass" />
    </svg>
  )
}
