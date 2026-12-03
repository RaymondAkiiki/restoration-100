import { useState, useEffect } from 'react'
import { fetchTasks, upsertTask, deleteTask } from '../lib/db.js'
import {
  ARENAS,
  TASK_URGENCIES,
  arenaLabel,
  fmtTimestampEAT,
  isoDate,
  matchesTimeframe,
} from '../lib/constants.js'
import s from './TasksPage.module.css'

export default function TasksPage({ quarter, readOnly = false }) {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [bucket, setBucket] = useState('active') // 'active' | 'completed'
  const [timeframe, setTimeframe] = useState('all') // 'day' | 'week' | 'month' | 'all'
  const [focusTag, setFocusTag] = useState('all') // 'all' | 'repeating' | 'delegated'
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')
  const [expandedId, setExpandedId] = useState(null)

  const [draft, setDraft] = useState({
    title: '',
    urgency: 'medium',
    arena: '',
    due_date: isoDate(new Date()),
    delegate_to: '',
    is_repeating: false,
    notes: '',
  })

  useEffect(() => {
    loadTasks()
  }, [quarter.id])

  async function loadTasks() {
    setLoading(true)
    try {
      const data = await fetchTasks(quarter.id)
      setTasks(data)
    } catch (err) {
      setStatus('Error loading tasks: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleAddTask(e) {
    if (e) e.preventDefault()
    if (readOnly || !draft.title.trim()) return

    setSaving(true)
    try {
      const newTask = {
        quarter_id: quarter.id,
        title: draft.title.trim(),
        urgency: draft.urgency,
        arena: draft.arena || null,
        status: 'pending',
        due_date: draft.due_date || null,
        delegate_to: draft.delegate_to.trim(),
        is_repeating: draft.is_repeating,
        notes: draft.notes || '',
      }
      const saved = await upsertTask(newTask)
      setTasks(prev => [saved, ...prev])
      setDraft({
        title: '',
        urgency: 'medium',
        arena: '',
        due_date: isoDate(new Date()),
        delegate_to: '',
        is_repeating: false,
        notes: '',
      })
      setBucket('active')
      setStatus('Task added.')
      setTimeout(() => setStatus(''), 2000)
    } catch (err) {
      setStatus('Error: ' + err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleStatus(task) {
    if (readOnly) return
    const isCompleting = task.status !== 'completed'
    const updated = {
      ...task,
      status: isCompleting ? 'completed' : 'pending',
      completed_at: isCompleting ? new Date().toISOString() : null,
    }
    setTasks(prev => prev.map(t => t.id === task.id ? updated : t))

    try {
      const saved = await upsertTask(updated)
      setTasks(prev => prev.map(t => t.id === task.id ? saved : t))
    } catch (err) {
      setStatus('Error updating task: ' + err.message)
      loadTasks()
    }
  }

  async function handleDeleteTask(taskId) {
    if (readOnly) return
    setTasks(prev => prev.filter(t => t.id !== taskId))
    try {
      await deleteTask(taskId)
      setStatus('Task deleted.')
      setTimeout(() => setStatus(''), 2000)
    } catch (err) {
      setStatus('Error deleting task: ' + err.message)
      loadTasks()
    }
  }

  async function handleUpdateTask(task) {
    if (readOnly) return
    try {
      const saved = await upsertTask(task)
      setTasks(prev => prev.map(t => t.id === task.id ? saved : t))
      setStatus('Saved.')
      setTimeout(() => setStatus(''), 2000)
    } catch (err) {
      setStatus('Error saving task: ' + err.message)
    }
  }

  const todayStr = isoDate(new Date())

  const timeFiltered = tasks.filter(t => matchesTimeframe(t.created_at, timeframe))
  const activeTasks = timeFiltered.filter(t => t.status === 'pending' || t.status === 'in_progress')
  const completedTasks = timeFiltered.filter(t => t.status === 'completed')
  const repeatingActive = activeTasks.filter(t => t.is_repeating)
  const delegatedActive = activeTasks.filter(t => (t.delegate_to || '').trim().length > 0)

  const bucketTasks = bucket === 'active' ? activeTasks : completedTasks
  const filteredTasks = bucketTasks.filter(t => {
    if (focusTag === 'repeating') return Boolean(t.is_repeating)
    if (focusTag === 'delegated') return (t.delegate_to || '').trim().length > 0
    return true
  })

  const sortedTasks = [...filteredTasks].sort((a, b) => {
    if (bucket === 'completed') {
      const ca = a.completed_at || a.updated_at || a.created_at || ''
      const cb = b.completed_at || b.updated_at || b.created_at || ''
      return cb.localeCompare(ca)
    }
    const wA = TASK_URGENCIES.find(u => u.key === a.urgency)?.weight || 0
    const wB = TASK_URGENCIES.find(u => u.key === b.urgency)?.weight || 0
    if (wA !== wB) return wB - wA
    if (a.due_date && b.due_date) return a.due_date.localeCompare(b.due_date)
    if (a.due_date) return -1
    if (b.due_date) return 1
    return (b.created_at || '').localeCompare(a.created_at || '')
  })

  return (
    <div>
      <div className={s.h2}>To-Do List</div>
      <div className={s.intro}>
        Track daily tasks with creation timestamps, spot repeating issues, delegate clearly, and review active vs. archived work.
      </div>

      <div className={s.summaryCards}>
        <div className={s.card}>
          <div className={s.cardLabel}>Active</div>
          <div className={s.cardVal}>{activeTasks.length}</div>
        </div>
        <div className={s.card}>
          <div className={s.cardLabel}>Repeating Issues</div>
          <div className={s.cardVal}>{repeatingActive.length}</div>
        </div>
        <div className={s.card}>
          <div className={s.cardLabel}>Delegated</div>
          <div className={s.cardVal}>{delegatedActive.length}</div>
        </div>
        <div className={s.card}>
          <div className={s.cardLabel}>Archived (Done)</div>
          <div className={s.cardVal}>{completedTasks.length}</div>
        </div>
      </div>

      {!readOnly && (
        <form className={s.quickAdd} onSubmit={handleAddTask}>
          <div className={s.quickAddRow}>
            <input
              type="text"
              className={s.titleInput}
              placeholder="Add a to-do item..."
              value={draft.title}
              onChange={e => setDraft({ ...draft, title: e.target.value })}
            />
            <div className={s.selectWrap}>
              <select
                value={draft.urgency}
                onChange={e => setDraft({ ...draft, urgency: e.target.value })}
              >
                {TASK_URGENCIES.map(u => (
                  <option key={u.key} value={u.key}>{u.icon} {u.label}</option>
                ))}
              </select>
            </div>
            <div className={s.selectWrap}>
              <select
                value={draft.arena}
                onChange={e => setDraft({ ...draft, arena: e.target.value })}
              >
                <option value="">No Arena</option>
                {ARENAS.map(a => (
                  <option key={a.key} value={a.key}>{a.label}</option>
                ))}
              </select>
            </div>
            <input
              type="date"
              className={s.dateInput}
              value={draft.due_date}
              onChange={e => setDraft({ ...draft, due_date: e.target.value })}
            />
            <button type="submit" className="inv" disabled={saving || !draft.title.trim()}>
              {saving ? 'Adding...' : 'Add'}
            </button>
          </div>
          <div className={s.quickAddExtras}>
            <input
              type="text"
              className={s.delegateInput}
              placeholder="Delegate to (optional)..."
              value={draft.delegate_to}
              onChange={e => setDraft({ ...draft, delegate_to: e.target.value })}
            />
            <label className={s.checkInline}>
              <input
                type="checkbox"
                checked={draft.is_repeating}
                onChange={e => setDraft({ ...draft, is_repeating: e.target.checked })}
              />
              <span>Repeating issue</span>
            </label>
          </div>
        </form>
      )}

      <div className={s.filterRow}>
        <div className={s.filterGroup}>
          <button
            className={`sm ${s.filterBtn} ${bucket === 'active' ? 'inv' : ''}`}
            onClick={() => setBucket('active')}
          >
            Active ({activeTasks.length})
          </button>
          <button
            className={`sm ${s.filterBtn} ${bucket === 'completed' ? 'inv' : ''}`}
            onClick={() => setBucket('completed')}
          >
            Completed / Archived ({completedTasks.length})
          </button>
        </div>

        <div className={s.filterGroup}>
          <span className={s.filterLabel}>Created:</span>
          {[
            { id: 'day', label: 'Today' },
            { id: 'week', label: 'This Week' },
            { id: 'month', label: 'This Month' },
            { id: 'all', label: 'All' },
          ].map(tf => (
            <button
              key={tf.id}
              className={`sm ${s.filterBtn} ${timeframe === tf.id ? 'inv' : ''}`}
              onClick={() => setTimeframe(tf.id)}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>

      <div className={s.filterBar}>
        <span className={s.filterLabel}>Focus:</span>
        {[
          { id: 'all', label: 'All Items' },
          { id: 'repeating', label: 'Repeating Issues' },
          { id: 'delegated', label: 'Delegated' },
        ].map(f => (
          <button
            key={f.id}
            className={`sm ${s.filterBtn} ${focusTag === f.id ? 'inv' : ''}`}
            onClick={() => setFocusTag(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading && <div className={s.emptyState}>Loading tasks...</div>}

      {!loading && sortedTasks.length === 0 && (
        <div className={s.emptyState}>
          No {bucket === 'active' ? 'active' : 'archived'} tasks match this timeframe.
        </div>
      )}

      <div className={s.taskList}>
        {sortedTasks.map(task => {
          const isDone = task.status === 'completed'
          const isOverdue = !isDone && task.due_date && task.due_date < todayStr
          const isToday = !isDone && task.due_date === todayStr
          const urgencyObj = TASK_URGENCIES.find(u => u.key === task.urgency) || TASK_URGENCIES[2]
          const isExpanded = expandedId === task.id

          const badgeCls = task.urgency === 'urgent'
            ? s.badgeUrgent
            : task.urgency === 'high'
            ? s.badgeHigh
            : task.urgency === 'medium'
            ? s.badgeMedium
            : s.badgeLow

          return (
            <div key={task.id} className={`${s.taskItem} ${isDone ? s.taskDone : ''}`}>
              <div className={s.taskMain}>
                <input
                  type="checkbox"
                  className={s.taskCheck}
                  checked={isDone}
                  disabled={readOnly}
                  onChange={() => handleToggleStatus(task)}
                />
                <div className={s.taskBody}>
                  <div className={s.taskTitleRow}>
                    <span className={s.taskTitle}>{task.title}</span>
                  </div>
                  <div className={s.taskMeta}>
                    <span className={`${s.badge} ${badgeCls}`}>
                      {urgencyObj.icon} {urgencyObj.label}
                    </span>
                    {task.arena && (
                      <span className={s.arenaTag}>
                        {arenaLabel(task.arena)}
                      </span>
                    )}
                    {task.is_repeating && (
                      <span className={s.repeatTag}>
                        Repeating
                      </span>
                    )}
                    {task.delegate_to && (
                      <span className={s.delegateTag}>
                        Delegate: {task.delegate_to}
                      </span>
                    )}
                    {task.due_date && (
                      <span className={`${s.dateTag} ${isOverdue ? s.overdue : ''} ${isToday ? s.dueToday : ''}`}>
                        {isOverdue ? `Overdue: ${task.due_date}` : isToday ? 'Due Today' : `Due: ${task.due_date}`}
                      </span>
                    )}
                    {task.created_at && (
                      <span className={s.tsTag}>
                        Created: {fmtTimestampEAT(task.created_at)}
                      </span>
                    )}
                    {isDone && task.completed_at && (
                      <span className={s.tsTag}>
                        Archived: {fmtTimestampEAT(task.completed_at)}
                      </span>
                    )}
                    {task.notes && !isExpanded && (
                      <span className={s.dateTag} style={{ fontStyle: 'italic' }}>
                        - {task.notes.slice(0, 40)}{task.notes.length > 40 ? '...' : ''}
                      </span>
                    )}
                  </div>
                </div>
                <div className={s.taskActions}>
                  <button
                    className={s.iconBtn}
                    title="Toggle details"
                    onClick={() => setExpandedId(isExpanded ? null : task.id)}
                  >
                    {isExpanded ? '▲' : '▼'}
                  </button>
                  {!readOnly && (
                    <button
                      className={s.iconBtn}
                      title="Delete task"
                      onClick={() => handleDeleteTask(task.id)}
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>

              {isExpanded && (
                <div className={s.taskNotesRow}>
                  <input
                    type="text"
                    className={s.notesInput}
                    disabled={readOnly}
                    placeholder="Add details, notes, or link..."
                    defaultValue={task.notes || ''}
                    onBlur={e => {
                      if (e.target.value !== (task.notes || '')) {
                        handleUpdateTask({ ...task, notes: e.target.value })
                      }
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.target.blur()
                      }
                    }}
                  />
                  {!readOnly && (
                    <div className={s.taskEditGrid}>
                      <input
                        type="text"
                        className={s.delegateInput}
                        placeholder="Delegate to..."
                        defaultValue={task.delegate_to || ''}
                        onBlur={e => {
                          if (e.target.value !== (task.delegate_to || '')) {
                            handleUpdateTask({ ...task, delegate_to: e.target.value.trim() })
                          }
                        }}
                      />
                      <label className={s.checkInline}>
                        <input
                          type="checkbox"
                          checked={Boolean(task.is_repeating)}
                          onChange={e => handleUpdateTask({ ...task, is_repeating: e.target.checked })}
                        />
                        <span>Repeating issue</span>
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {status && <div className={s.statusLine}>{status}</div>}
    </div>
  )
}
