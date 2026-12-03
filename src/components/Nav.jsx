import { fmtDate, dayDate, quarterPhase, todayDayN, totalDays } from '../lib/constants.js'
import s from './Nav.module.css'

export default function Nav({
  view,
  setView,
  role,
  setRole,
  stats,
  quarter,
  quarters = [],
  onSelectQuarter,
}) {
  const tn = todayDayN(quarter)
  const days = totalDays(quarter)
  const inQuarter = tn >= 1 && tn <= days
  const ph = inQuarter ? quarterPhase(quarter, tn) : null
  const pct = inQuarter ? Math.round((tn / days) * 100) : (tn > days ? 100 : 0)
  const done = stats?.completed ?? 0
  const elapsed = Math.max(1, Math.min(tn || 1, days))
  const isArchived = quarter.status === 'archived'

  return (
    <header className={s.header}>
      <div className={s.top}>
        <div>
          <div className={s.title}>
            Quarterly Restoration
            {isArchived && <span className={s.archivedBadge}>Archived</span>}
          </div>
          <div className={s.sub}>
            {quarter.label} - {quarter.theme || 'Build the operator, then build the outcomes.'}
          </div>
          <div className={s.sub2}>
            {tn < 1
              ? `Starts ${fmtDate(quarter.start_date)}`
              : tn > days
              ? `Quarter complete - ended ${fmtDate(quarter.end_date)}`
              : `Day ${tn} of ${days} - ${ph?.name} - ${fmtDate(dayDate(quarter, tn))}`}
          </div>
          {quarters.length > 1 && onSelectQuarter && (
            <div>
              <select
                className={s.quarterSelect}
                value={quarter.id}
                onChange={e => onSelectQuarter(Number(e.target.value))}
              >
                {quarters.map(q => (
                  <option key={q.id} value={q.id}>
                    {q.label} {q.status === 'active' ? '(Active)' : '(Archived)'}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <div className={s.roleWrap}>
          <div className={s.roleLabel}>View</div>
          <div className={s.roleBtns}>
            <button
              className={view !== 'tasks' && role === 'owner' ? 'inv sm' : 'sm'}
              onClick={() => {
                setRole('owner')
                if (view === 'tasks') setView('today')
              }}
            >Owner</button>
            <button
              className={view !== 'tasks' && role === 'partner' ? 'inv sm' : 'sm'}
              onClick={() => {
                setRole('partner')
                if (view === 'tasks') setView('today')
              }}
            >Partner</button>
            <button
              className={view === 'tasks' ? 'inv sm' : 'sm'}
              onClick={() => setView('tasks')}
            >To-Do</button>
          </div>
        </div>
      </div>

      {(inQuarter || tn > days) && (
        <div className={s.progress}>
          <div className={s.bar}>
            <div className={s.fill} style={{ width: `${pct}%` }} />
          </div>
          <div className={s.barMeta}>
            <span>{done} days completed ({Math.round((done / elapsed) * 100)}%)</span>
            <span>avg score {stats?.avgScore ?? '-'}/25</span>
            <span>{Math.max(0, days - Math.max(0, tn))} days remaining</span>
          </div>
        </div>
      )}

      <nav className={s.nav}>
        {[
          ['today', 'Today'],
          ['tasks', 'Tasks'],
          ['calendar', 'Quarter'],
          ['weekly', 'Weekly'],
          ['targets', 'Goals'],
        ].map(([v, l]) => (
          <button
            key={v}
            className={`sm ${view === v ? 'inv' : ''}`}
            onClick={() => setView(v)}
          >{l}</button>
        ))}
      </nav>
    </header>
  )
}
