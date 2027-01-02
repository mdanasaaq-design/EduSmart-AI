import { useEffect, useState } from 'react'
import { ArrowLeft, CalendarDays } from 'lucide-react'
import { db } from '../firebase'
import SessionCoursework from '../components/SessionCoursework'
import { attendanceOptions, cancelSession, loadDay, loadRoll, loadSchedulingOptions, localScheduleDate, publishSession, saveRollEntry } from '../services/sessionService'

const control = 'mt-1 block w-full rounded-lg border border-[#9db9af] bg-white px-3 py-2 text-sm text-[#1A312C] focus-visible:outline-2 focus-visible:outline-[#428475]'
const action = 'rounded-lg bg-[#1A312C] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50'
const panel = 'rounded-2xl border border-[#c8d9d0] bg-white p-5'

function Field({ label, children }) {
  return <label className="block text-sm font-medium">{label}{children}</label>
}

export default function SessionWorkspace({ user, onBack }) {
  const [date, setDate] = useState(localScheduleDate)
  const [version, setVersion] = useState(0)
  const [view, setView] = useState(null)
  const [selected, setSelected] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const [pending, setPending] = useState(false)
  const isAdmin = user.role === 'admin'
  const canRecord = isAdmin || user.role === 'teacher'
  const current = view?.date === date && view.version === version ? view : null
  const sessions = current?.sessions ?? []
  const chosen = sessions.find(item => item.id === selected)

  useEffect(() => {
    if (!date) return
    let active = true
    loadDay(db, user, date)
      .then(items => { if (active) setView({ date, version, sessions: items.sort((a, b) => a.start.localeCompare(b.start)) }) })
      .catch(error => { if (active) setView({ date, version, error: error.message }) })
    return () => { active = false }
  }, [date, user, version])

  async function cancel(item) {
    setPending(true)
    setFeedback(null)
    try {
      await cancelSession(db, item)
      setSelected(null)
      setVersion(value => value + 1)
      setFeedback({ text: 'Session cancelled. It remains in the schedule history.' })
    } catch (error) {
      setFeedback({ text: error.message, error: true })
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f7f2] text-[#1A312C]">
      <header className="border-b border-[#c8d9d0] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h1 className="inline-flex items-center gap-2 text-xl font-semibold"><CalendarDays aria-hidden="true" size={22} /> Class timetable</h1>
          <button className="inline-flex items-center gap-2 rounded-lg border border-[#9db9af] px-3 py-2 text-sm" onClick={onBack}>
            <ArrowLeft aria-hidden="true" size={16} /> Dashboard
          </button>
        </div>
      </header>
      <div className="mx-auto max-w-6xl space-y-5 px-5 py-6">
        <div className={panel}>
          <div className="max-w-xs">
            <Field label="Schedule date">
              <input className={control} type="date" value={date} onChange={event => {
                setDate(event.target.value)
                setSelected(null)
                setFeedback(null)
              }} />
            </Field>
          </div>
          {isAdmin && date && <PublishSession key={date} date={date} onPublished={() => setVersion(value => value + 1)} />}
        </div>
        <section aria-labelledby="published-sessions" className={panel} aria-busy={Boolean(date && !current)}>
          <h2 id="published-sessions" className="mb-3 text-lg font-semibold">Scheduled sessions</h2>
          {!date && <p>Select a date to view the timetable.</p>}
          {date && !current && <p role="status">Loading timetable…</p>}
          {current?.error && <div role="alert" className="space-y-2 text-red-800">
            <p>{current.error}</p>
            <button className={action} onClick={() => setVersion(value => value + 1)}>Retry timetable</button>
          </div>}
          {current && !current.error && !sessions.length && <p>No sessions are scheduled for this date.</p>}
          {feedback && <p className={feedback.error ? 'mb-2 text-red-800' : 'mb-2'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
          <ul className="grid gap-3 sm:grid-cols-2">
            {sessions.map(item => (
              <li key={item.id} className="rounded-xl border border-[#c8d9d0] p-4">
                <h3 className="font-semibold">{item.subjectName}</h3>
                <p className="mt-1 text-sm">{item.start}–{item.end} · {item.room}</p>
                <p className="text-sm">{item.className} · Section {item.sectionName} · {item.teacherName}</p>
                {item.status === 'Cancelled' && <p className="mt-1 text-sm font-semibold text-red-800">Cancelled</p>}
                {user.role === 'student' && (
                  <button className={action + ' mt-3'} onClick={() => setSelected(item.id)} aria-pressed={selected === item.id}>
                    Open coursework
                  </button>
                )}
                {user.role === 'student' && item.attendance && <p className="mt-2 text-sm">Attendance · {item.attendance}</p>}
                {canRecord && <div className="mt-3 flex flex-wrap gap-2">
                  <button className={action} onClick={() => setSelected(item.id)} aria-pressed={selected === item.id}>
                    {item.status === 'Cancelled' ? 'View register' : 'Open register'}
                  </button>
                  {isAdmin && item.status === 'Published' && (
                    <button className="rounded-lg border border-[#9db9af] px-3 py-2 text-sm disabled:opacity-50" disabled={pending}
                      onClick={() => { if (window.confirm('Cancel this published session?')) void cancel(item) }}>
                      Cancel session
                    </button>
                  )}
                </div>}
              </li>
            ))}
          </ul>
        </section>
        {canRecord && chosen && <Roll key={chosen.id} session={chosen} actorUid={user.uid} />}
        {chosen && <SessionCoursework key={chosen.id} session={chosen} staff={canRecord} />}
      </div>
    </main>
  )
}

function PublishSession({ date, onPublished }) {
  const [options, setOptions] = useState(null)
  const [assignmentId, setAssignmentId] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [room, setRoom] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const assignment = options?.assignments?.find(item => item.id === assignmentId)
  useEffect(() => {
    let active = true
    loadSchedulingOptions(db)
      .then(value => { if (active) setOptions(value) })
      .catch(error => { if (active) setOptions({ error: error.message }) })
    return () => { active = false }
  }, [])

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      await publishSession(db, { date, assignmentId, sectionId, start, end, room })
      onPublished()
      setMessage({ text: 'Session published.' })
    } catch (error) {
      setMessage({ text: error.message, error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="mt-5 space-y-3 border-t border-[#c8d9d0] pt-4" onSubmit={submit}>
      <h2 className="text-lg font-semibold">Publish a session</h2>
      {!options && <p role="status">Loading teaching assignments…</p>}
      {options?.error && <p role="alert" className="text-red-800">{options.error}</p>}
      {options?.assignments?.length === 0 && <p>Add a teacher assignment for a class with an academic year first.</p>}
      <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" disabled={busy || !options?.assignments?.length}>
        <Field label="Teaching assignment">
          <select className={control} required value={assignmentId} onChange={event => {
            setAssignmentId(event.target.value)
            setSectionId('')
          }}>
            <option value="">Select an assignment</option>
            {options?.assignments?.map(item => <option key={item.id} value={item.id}>{item.className} · {item.subjectName} · {item.teacherName}</option>)}
          </select>
        </Field>
        <Field label="Session section">
          <select className={control} required disabled={!assignment} value={sectionId} onChange={event => setSectionId(event.target.value)}>
            <option value="">Select a section</option>
            {options?.sections?.filter(item => item.classId === assignment?.classId)
              .map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </Field>
        <Field label="Room">
          <input className={control} required maxLength={80} value={room} onChange={event => setRoom(event.target.value)} />
        </Field>
        <Field label="Start time"><input className={control} type="time" required value={start} onChange={event => setStart(event.target.value)} /></Field>
        <Field label="End time"><input className={control} type="time" required value={end} onChange={event => setEnd(event.target.value)} /></Field>
      </fieldset>
      <button className={action} disabled={busy || !options?.assignments?.length}>{busy ? 'Publishing…' : 'Publish session'}</button>
      {message && <p className={message.error ? 'text-red-800' : ''} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    </form>
  )
}

function Roll({ session, actorUid }) {
  const [attempt, setAttempt] = useState(0)
  const [data, setData] = useState(null)
  const current = data?.attempt === attempt ? data : null
  useEffect(() => {
    let active = true
    loadRoll(db, session)
      .then(rows => { if (active) setData({ attempt, rows }) })
      .catch(error => { if (active) setData({ attempt, error: error.message }) })
    return () => { active = false }
  }, [attempt, session])

  return (
    <section className={panel} aria-labelledby="session-roll">
      <h2 id="session-roll" className="text-lg font-semibold">Register · {session.subjectName}</h2>
      <p className="mt-1 text-sm">{session.date} · {session.start}–{session.end}</p>
      <button className="mt-2 text-sm font-semibold underline" onClick={() => setAttempt(value => value + 1)}>Reload register</button>
      {!current && <p role="status" className="mt-3">Loading register…</p>}
      {current?.error && <p role="alert" className="mt-3 text-red-800">{current.error}</p>}
      {current?.rows?.length === 0 && <p className="mt-3">There are no active enrollments in this section.</p>}
      <ul className="mt-3 divide-y divide-[#c8d9d0]">
        {current?.rows?.map(item => <RollRow key={item.id} item={item} session={session} actorUid={actorUid} />)}
      </ul>
    </section>
  )
}

function RollRow({ item, session, actorUid }) {
  const [record, setRecord] = useState(item.record)
  const [status, setStatus] = useState(item.record?.status ?? '')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null)
  const name = item.studentName ?? item.admissionNumber ?? 'Student'
  const disabled = session.status !== 'Published' || item.status !== 'Active'

  async function save(event) {
    event.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      setRecord(await saveRollEntry(db, session.id, item.id, status, record?.revision ?? 0, actorUid))
      setMessage({ text: 'Attendance saved.' })
    } catch (error) {
      setMessage({ text: error.message, error: true })
    } finally {
      setSaving(false)
    }
  }

  return <li className="py-3">
    <form className="flex flex-wrap items-end gap-3" onSubmit={save}>
      <div className="min-w-36">
        <p className="font-medium">{name}</p>
        <p className="text-sm">{record?.status ?? 'Not recorded'}{item.status !== 'Active' ? ' · ' + item.status : ''}</p>
      </div>
      {!disabled && <>
        <label className="min-w-36 text-sm">
          <span className="sr-only">{name} attendance</span>
          <select aria-label={name + ' attendance'} className={control} value={status} onChange={event => setStatus(event.target.value)} disabled={saving}>
            <option value="">Select attendance</option>
            {attendanceOptions.map(option => <option key={option}>{option}</option>)}
          </select>
        </label>
        <button className={action} disabled={saving || !status || record?.status === status}>Save attendance</button>
      </>}
      {message && <p className={message.error ? 'text-sm text-red-800' : 'text-sm'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    </form>
  </li>
}
