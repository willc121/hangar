import { events, locations } from './scenario'
import { zulu } from './simulation'
import type { Mission } from './simulation'

export function AssetBoard({ view }: { view: Mission }) {
  return (
    <section className="asset-board" aria-label="Asset board">
      <div className="panel-heading">
        <h2>Asset board</h2>
        <span className="label">Step {view.index + 1} / {events.length}</span>
        <span className="elapsed">{view.elapsed}</span>
      </div>
      {view.fleet.map(asset =>
        <article key={asset.callsign}>
          <div className="asset-title">
            <h3>{asset.callsign}</h3>
            <span className={`status ${asset.available ? 'green' : 'amber'}`}>{asset.state}</span>
          </div>
          <dl>
            <div><dt>Airframe</dt><dd>{asset.airframe}</dd></div>
            <div><dt>Base</dt><dd>{locations[asset.base].short}</dd></div>
            <div><dt>Task</dt><dd>{asset.task ?? 'None'}</dd></div>
          </dl>
        </article>)}
      {view.pending && <a className="decision-link" href="#handoffs">{view.event.action} →</a>}
    </section>
  )
}

export function Tasks({ view }: { view: Mission }) {
  return (
    <section className="tasks" aria-label="Transport tasks">
      <table aria-label="Tasks">
        <thead><tr>
          <th>Task ID</th><th>Callsign</th><th>Route</th><th>Status</th><th>ETA / Complete</th>
        </tr></thead>
        <tbody>
          {view.tasks.map(task => {
            const base = locations[task.aircraft.base].short
            return <tr key={task.id}>
              <th scope="row">{task.id}</th>
              <td>{task.aircraft.callsign}</td>
              <td>{base} → {locations[task.via].short} → {base}</td>
              <td><span className={`status ${task.complete ? 'green' : 'amber'}`}>{task.status}</span></td>
              <td data-time={task.complete ? 'COMPLETE' : 'ETA'}>{zulu(task.time)}</td>
            </tr>
          })}
          {!view.tasks.length && <tr><td colSpan={5}>No tasks</td></tr>}
        </tbody>
      </table>
    </section>
  )
}
