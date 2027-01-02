import { useEffect, useState } from 'react'
import { db } from '../firebase'
import { loadRoll } from '../services/sessionService'
import { loadCoursework, publishCoursework, returnFeedback, submitCoursework } from '../services/courseworkService'

const field = 'mt-1 block w-full rounded-lg border border-[#9db9af] bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[#428475]'
const action = 'rounded-lg bg-[#1A312C] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50'

export default function SessionCoursework({ session, staff }) {
  const [revision, setRevision] = useState(0)
  const [data, setData] = useState(null)
  const [title, setTitle] = useState('')
  const [instructions, setInstructions] = useState('')
  const [creating, setCreating] = useState(false)
  const [notice, setNotice] = useState(null)
  const published = session.status === 'Published'
  const current = data?.revision === revision ? data : null
  const reload = () => setRevision(value => value + 1)

  useEffect(() => {
    let active = true
    Promise.all([loadCoursework(db, session, staff), staff ? loadRoll(db, session) : []])
      .then(([tasks, roster]) => {
        if (active) setData({ revision, tasks, names: new Map(roster.map(row => [row.id, row.studentName ?? row.admissionNumber])) })
      })
      .catch(error => { if (active) setData({ revision, error: error.message }) })
    return () => { active = false }
  }, [session, staff, revision])

  async function create(event) {
    event.preventDefault()
    setCreating(true)
    setNotice(null)
    try {
      await publishCoursework(db, session, title, instructions)
      setTitle('')
      setInstructions('')
      setNotice({ text: 'Assignment published.' })
      reload()
    } catch (error) {
      setNotice({ text: error.message, failed: true })
    } finally {
      setCreating(false)
    }
  }

  return <section className="rounded-2xl border border-[#c8d9d0] bg-white p-5" aria-labelledby="session-coursework">
    <h2 id="session-coursework" className="text-lg font-semibold">Coursework · {session.subjectName}</h2>
    {staff && published && <form className="mt-3 space-y-3" onSubmit={create}>
      <label className="block text-sm font-medium">Assignment title
        <input className={field} required maxLength={100} value={title} onChange={event => setTitle(event.target.value)} />
      </label>
      <label className="block text-sm font-medium">Assignment instructions
        <textarea className={field} required rows={3} maxLength={4000} value={instructions} onChange={event => setInstructions(event.target.value)} />
      </label>
      <button className={action} disabled={creating}>Publish assignment</button>
    </form>}
    <button className="mt-3 text-sm font-semibold underline" onClick={reload}>Reload assignments</button>
    {notice && <p className="mt-2 text-sm" role={notice.failed ? 'alert' : 'status'}>{notice.text}</p>}
    {!current && <p role="status" className="mt-3">Loading coursework…</p>}
    {current?.error && <p role="alert" className="mt-3 text-red-800">{current.error}</p>}
    {current?.tasks?.length === 0 && <p className="mt-3">No assignments have been published for this session.</p>}
    {current?.tasks?.map(task => <article key={task.id} className="mt-4 rounded-xl border border-[#c8d9d0] p-4">
      <h3 className="font-semibold">{task.title}</h3>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm">{task.instructions}</p>
      {staff ?
        (task.submissions.length ? task.submissions.map(submission => (
          <div key={submission.id} className="mt-4 border-t border-[#c8d9d0] pt-3">
            <p className="text-sm font-semibold">{current.names.get(submission.id) ?? 'Former enrollment'}</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm">{submission.answer}</p>
            <CourseworkForm label={`Feedback for ${current.names.get(submission.id) ?? submission.id}`}
              initial={submission.feedback ?? ''} published={published} button="Return feedback" confirmation="Feedback saved."
              limit={4000} save={value => returnFeedback(db, session, task.id, submission.id, value, submission.answer)} />
          </div>
        )) : <p className="mt-3 text-sm">No responses yet.</p>) :
        <>
          <CourseworkForm label="Your response" initial={task.submission?.answer ?? ''}
            published={published && !task.submission?.feedback} button="Submit response" confirmation="Response saved."
            limit={8000} save={(value, expected) => submitCoursework(db, session, task.id, value, expected)} />
          {task.submission?.feedback && <div className="mt-3 border-t border-[#c8d9d0] pt-3">
            <h4 className="text-sm font-semibold">Teacher feedback</h4>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm">{task.submission.feedback}</p>
          </div>}
        </>}
    </article>)}
  </section>
}

function CourseworkForm({ label, initial, published, button, confirmation, limit, save }) {
  const [text, setText] = useState(initial)
  const [saved, setSaved] = useState(initial)
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setNotice(null)
    try {
      await save(text, saved)
      setSaved(text.trim())
      setNotice({ text: confirmation })
    } catch (error) {
      setNotice({ text: error.message, failed: true })
    } finally {
      setBusy(false)
    }
  }

  if (!published) return <p className="mt-2 whitespace-pre-wrap break-words text-sm">{label} · {saved || '—'}</p>
  return <form className="mt-3 space-y-2" onSubmit={submit}>
    <label className="block text-sm font-medium">{label}
      <textarea className={field} rows={3} required maxLength={limit} value={text} onChange={event => setText(event.target.value)} />
    </label>
    <button className={action} disabled={busy || !text.trim() || saved === text.trim()}>{button}</button>
    {notice && <p className="text-sm" role={notice.failed ? 'alert' : 'status'}>{notice.text}</p>}
  </form>
}
