import { useEffect,useState } from 'react'
import { collection, getDocs } from 'firebase/firestore'
import { ArrowLeft,Link2,Trash2 } from 'lucide-react'
import { db } from '../../firebase'
import { removeTeacherAssignment, saveTeacherAssignment } from '../../services/teacherAssignmentService'

const emptyAssignment = { teacherId: '', subjectId: '', classId: '' }

export default function Assignments({ onBack }) {
  const [teachers, setTeachers] = useState([])
  const [subjects, setSubjects] = useState([])
  const [classes, setClasses] = useState([])
  const [items, setItems] = useState([])
  const [f, setF] = useState(emptyAssignment)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    try {
      const snapshots = await Promise.all(
        ['teachers', 'subjects', 'classes', 'teacherAssignments'].map(name => getDocs(collection(db, name))),
      )
      const [teachers, subjects, classes, assignments] = snapshots.map(snapshot =>
        snapshot.docs.map(item => ({ id: item.id, ...item.data() })),
      )
      setTeachers(teachers)
      setSubjects(subjects)
      setClasses(classes)
      setItems(assignments)
    } catch (error) {
      setError(error.message)
    }
  }

  useEffect(() => { void Promise.resolve().then(load) }, [])

  const save = async event => {
    event.preventDefault()
    const teacher = teachers.find(item => item.id === f.teacherId)
    const subject = subjects.find(item => item.id === f.subjectId)
    const academicClass = classes.find(item => item.id === f.classId)
    if (!teacher || !subject || !academicClass) return setError('Select teacher, subject and class.')
    if (!teacher.userId?.trim()) return setError('Add the teacher’s Firebase Auth UID in Teachers before assigning classes.')
    setBusy(true)
    setError('')
    try {
      await saveTeacherAssignment(db, teacher, subject, academicClass)
      setF(emptyAssignment)
      await load()
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async assignment => {
    if (!confirm('Delete this assignment?')) return
    setBusy(true)
    setError('')
    try {
      await removeTeacherAssignment(db, assignment)
      await load()
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <nav className="border-b border-slate-800 bg-slate-900 p-5">
        <div className="mx-auto flex max-w-7xl justify-between">
          <div>
            <h1 className="font-bold">Teacher Assignments</h1>
            <p className="text-xs text-slate-500">Connect teachers, subjects and classes</p>
          </div>
          <button onClick={onBack} className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2"><ArrowLeft size={16} />Dashboard</button>
        </div>
      </nav>
      <section className="mx-auto max-w-6xl p-6">
        {error && <p role="alert" className="mb-5 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
          <form onSubmit={save} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex items-center gap-2 text-emerald-400">
              <Link2 size={18} /><h2 className="font-semibold text-white">New Assignment</h2>
            </div>
            <Select label="Teacher" value={f.teacherId} set={teacherId => setF({ ...f, teacherId })} options={teachers} />
            <Select label="Subject" value={f.subjectId} set={subjectId => setF({ ...f, subjectId })} options={subjects} />
            <Select label="Class" value={f.classId} set={classId => setF({ ...f, classId })} options={classes} />
            <button disabled={busy} className="w-full rounded-lg bg-emerald-500 py-2.5 font-semibold text-slate-950">Assign</button>
          </form>
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            {items.length ? items.map(item => (
              <div key={item.id} className="mb-3 flex items-center justify-between rounded-xl border border-slate-800 p-4">
                <div>
                  <p className="font-semibold">{item.teacherName}</p>
                  <p className="mt-1 text-xs text-slate-500">{item.subjectName} · {item.className}</p>
                </div>
                <button aria-label={'Delete assignment for ' + item.subjectName} disabled={busy} onClick={() => remove(item)} className="p-2 text-slate-400 hover:text-red-400"><Trash2 size={16} /></button>
              </div>
            )) : <p className="py-10 text-center text-slate-500">No assignments yet.</p>}
          </div>
        </div>
      </section>
    </main>
  )
}

function Select({ label, value, set, options }) {
  return <label className="block">
    <span className="mb-1 block text-xs text-slate-400">{label}</span>
    <select required aria-label={label} value={value} onChange={event => set(event.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm">
      <option value="">Select...</option>
      {options.map(item => <option key={item.id} value={item.id}>{item.name}{item.code ? ' · ' + item.code : ''}</option>)}
    </select>
  </label>
}
