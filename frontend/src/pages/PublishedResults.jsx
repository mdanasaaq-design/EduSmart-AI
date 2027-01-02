import { useEffect, useState } from 'react'
import { db } from '../firebase'
import { availableGrades, releaseResult, resultEnrollments, resultVersions } from '../services/publishedResultsService'

const inputStyle = 'mt-1 block w-full rounded-lg border border-[#9db9af] bg-white px-3 py-2 text-sm'
const action = 'rounded-lg bg-[#1A312C] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50'

export default function PublishedResults({ user, onBack }) {
  const [enrollments, setEnrollments] = useState(null)
  const [selected, setSelected] = useState('')
  const [error, setError] = useState('')
  const admin = user.role === 'admin'
  useEffect(() => {
    let mounted = true
    resultEnrollments(db, user)
      .then(rows => {
        if (!mounted) return
        setEnrollments(rows)
        if (!admin && rows.length === 1) setSelected(rows[0].id)
      })
      .catch(failure => { if (mounted) setError(failure.message) })
    return () => { mounted = false }
  }, [user, admin])

  const enrollment = enrollments?.find(item => item.id === selected)
  return <main className="min-h-screen bg-[#f4f7f2] px-5 py-6 text-[#1A312C] print:bg-white">
    <div className="mx-auto max-w-4xl space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h1 className="text-xl font-semibold">{admin ? 'Grade approval' : 'Published results'}</h1>
        <button className={action} onClick={onBack}>Dashboard</button>
      </header>
      {error && <p role="alert" className="text-red-800 print:hidden">{error}</p>}
      {!error && !enrollments && <p role="status">Loading enrollments…</p>}
      {enrollments?.length === 0 && <p>No linked enrollments are available.</p>}
      {enrollments?.length > 0 && <label className="block max-w-md text-sm font-medium print:hidden">Result enrollment
        <select className={inputStyle} value={selected} onChange={event => setSelected(event.target.value)}>
          <option value="">Select an enrollment</option>
          {enrollments.map(item => (
            <option key={item.id} value={item.id}>{item.studentName} · {item.className} · {item.academicYearName}</option>
          ))}
        </select>
      </label>}
      {enrollment && <ResultRecord key={enrollment.id} enrollment={enrollment} admin={admin} user={user} />}
    </div>
  </main>
}

function ResultRecord({ enrollment, admin, user }) {
  const [attempt, setAttempt] = useState(0)
  const [data, setData] = useState(null)
  const current = data?.attempt === attempt ? data : null
  useEffect(() => {
    let mounted = true
    Promise.all([resultVersions(db, enrollment.id), admin ? availableGrades(db, enrollment) : []])
      .then(([versions, marks]) => { if (mounted) setData({ attempt, versions, marks }) })
      .catch(error => { if (mounted) setData({ attempt, error: error.message }) })
    return () => { mounted = false }
  }, [attempt, admin, enrollment])
  const reload = () => setAttempt(value => value + 1)
  if (!current) return <p role="status">Loading grades…</p>
  if (current.error) return <div role="alert"><p>{current.error}</p><button className={action} onClick={reload}>Retry</button></div>
  return <>
    {admin && ['Active', 'Completed'].includes(enrollment.status) && (
      <GradeApproval enrollment={enrollment} marks={current.marks} latest={current.versions[0]} reload={reload} user={user} />
    )}
    <ResultHistory versions={current.versions} />
  </>
}

function GradeApproval({ enrollment, marks, latest, reload, user }) {
  const [selected, setSelected] = useState({})
  const [reason, setReason] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const groups = new Map()
  for (const mark of marks) {
    const options = groups.get(mark.subjectId) ?? []
    options.push(mark)
    groups.set(mark.subjectId, options)
  }
  const chosen = marks.filter(mark => selected[mark.subjectId] === mark.id)
  async function publish(event) {
    event.preventDefault()
    if (!window.confirm('Approve these selected marks and release the result to this learner?')) return
    setBusy(true)
    setNotice('')
    try {
      await releaseResult(db, enrollment.id, chosen, latest?.revision ?? 0, user.uid, reason)
      reload()
    } catch (error) {
      setNotice(error.message)
    } finally {
      setBusy(false)
    }
  }

  return <section className="rounded-xl border border-[#c8d9d0] bg-white p-5 print:hidden">
    <h2 className="font-semibold">Select the final mark for each subject</h2>
    <p className="mt-1 text-sm">Saved marks appear here for review. Issued versions keep a permanent copy of the approved scores.</p>
    {!marks.length && <p className="mt-2 text-sm">No matching marks have been saved.</p>}
    {marks.length > 0 && <form className="mt-3 space-y-3" onSubmit={publish}>
      {[...groups].map(([id, options]) => <label key={id} className="block text-sm">
        {options[0].subjectName || id}
        <select aria-label={options[0].subjectName || id} className={inputStyle} value={selected[id] ?? ''} onChange={event => setSelected({ ...selected, [id]: event.target.value })}>
          <option value="">Leave this subject out</option>
          {options.map(mark => <option key={mark.id} value={mark.id}>
            {mark.value}% · {mark.createdAt?.toDate().toLocaleString() ?? 'Time unavailable'}
          </option>)}
        </select>
      </label>)}
      {latest && <label className="block text-sm">Correction reason
        <input className={inputStyle} value={reason} maxLength={500} required onChange={event => setReason(event.target.value)} />
      </label>}
      <button className={action} disabled={busy || !chosen.length}>{busy ? 'Publishing…' : 'Approve and publish'}</button>
      {notice && <p role="alert" className="text-sm text-red-800">{notice}</p>}
    </form>}
  </section>
}

function ResultHistory({ versions }) {
  const [selection, setSelection] = useState(null)
  const served = versions.find(item => item.revision === selection) ?? versions[0]
  if (!served) return <p>No approved result has been released for this enrollment.</p>
  return <section className="rounded-xl border border-[#c8d9d0] bg-white p-5">
    <header className="mb-4 flex flex-wrap justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold">Academic result</h2>
        <p>{served.studentName} · {served.admissionNumber}</p>
        <p className="text-sm">{served.className} · {served.academicYearName} · Version {served.revision}</p>
        <p className="text-sm">{served.publishedAt?.toDate().toLocaleDateString()}</p>
      </div>
      <button className={action + ' self-start print:hidden'} onClick={() => window.print()}>Print or save PDF</button>
    </header>
    <label className="block max-w-xs text-sm print:hidden">Release version
      <select className={inputStyle} value={served.revision} onChange={event => setSelection(Number(event.target.value))}>
        {versions.map(item => <option key={item.revision} value={item.revision}>Version {item.revision}</option>)}
      </select>
    </label>
    <table className="mt-4 w-full text-left text-sm">
      <thead><tr><th className="border-b p-2" scope="col">Subject</th><th className="border-b p-2" scope="col">Approved mark</th></tr></thead>
      <tbody>{served.marks.map(mark => <tr key={mark.subjectId}><td className="border-b p-2">{mark.subject}</td><td className="border-b p-2">{mark.grade}%</td></tr>)}</tbody>
    </table>
    {served.reason && <p className="mt-4 break-words text-sm">Correction · {served.reason}</p>}
  </section>
}
