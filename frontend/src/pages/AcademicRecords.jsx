import { useEffect, useRef, useState } from 'react'
import { collection, doc, getDocs, query, serverTimestamp, setDoc, Timestamp, where, writeBatch } from 'firebase/firestore'
import { ArrowLeft, Brain, Save, TrendingDown, TrendingUp } from 'lucide-react'
import { db } from '../firebase'
import { chunkArray } from '../utils/chunkArray'
import { predict, validateModel } from '../ml/modelInference'
import { parseMissedAssessments, summarizeSavedPerformance } from '../ml/predictionFeatures'
import { loadTeacherHistory } from '../services/academicRecordService'

function rows(snapshot) {
  return snapshot.docs.map(item => ({ id: item.id, ...item.data() }))
}
function uniqueRows(items) {
  return [...new Map(items.map(item => [item.id, item])).values()]
}
async function loadModel() {
  const response = await fetch('/model.json')
  if (!response.ok) throw new Error('Unable to load the Random Forest model.')
  const model = await response.json()
  if (!validateModel(model)) {
    throw new Error('The Random Forest model file is invalid or uses an unsupported class order.')
  }
  return model
}

export default function AcademicRecords({ user, onBack }) {
  const [students, setStudents] = useState([])
  const [subjects, setSubjects] = useState([])
  const [enrollments, setEnrollments] = useState([])
  const [marks, setMarks] = useState([])
  const [attendance, setAttendance] = useState([])
  const [assignments, setAssignments] = useState([])
  const [teacherHistory, setTeacherHistory] = useState(null)
  const [historyRetry, setHistoryRetry] = useState(0)
  const [studentId, setStudentId] = useState('')
  const [enrollmentId, setEnrollmentId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [att, setAtt] = useState('')
  const [mark, setMark] = useState('')
  const [missedAssessmentsInput, setMissedAssessmentsInput] = useState('')
  const [modelState, setModelState] = useState(null)
  const [modelRetry, setModelRetry] = useState(0)
  const [loadRetry, setLoadRetry] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [msg, setMsg] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const pendingWrites = useRef(new Map())

  useEffect(() => {
    let cancelled = false
    loadModel()
      .then(model => { if (!cancelled) setModelState({ model }) })
      .catch(error => { if (!cancelled) setModelState({ error: error.message || 'Unable to load the model.' }) })
    return () => { cancelled = true }
  }, [modelRetry])

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setMsg('')
      setLoadError('')
      try {
        if (user?.role === 'admin') {
          const [studentSnap, subjectSnap, enrollmentSnap, markSnap, attendanceSnap] = await Promise.all([
            getDocs(collection(db, 'students')),
            getDocs(collection(db, 'subjects')),
            getDocs(collection(db, 'enrollments')),
            getDocs(collection(db, 'marks')),
            getDocs(collection(db, 'attendance')),
          ])
          if (cancelled) return
          setStudents(rows(studentSnap))
          setSubjects(rows(subjectSnap))
          setEnrollments(rows(enrollmentSnap))
          setMarks(rows(markSnap))
          setAttendance(rows(attendanceSnap))
          setAssignments([])
          return
        }

        if (user?.role !== 'teacher') throw new Error('Only administrators and teachers can record academic performance.')
        const assignmentSnap = await getDocs(query(collection(db, 'teacherAssignments'), where('teacherUserId', '==', user.uid)))
        const teacherAssignments = rows(assignmentSnap)
        const classIds = [...new Set(teacherAssignments.map(item => item.classId).filter(Boolean))]
        if (!classIds.length) {
          if (cancelled) return
          setAssignments([])
          setStudents([])
          setSubjects([])
          setEnrollments([])
          setMarks([])
          setAttendance([])
          setMsg('No classes are assigned to your teacher account yet. Ask the administrator to assign a class and subject.')
          return
        }
        // Rules check one class-access document per class plus the caller's profile.
        const classIdBatches = chunkArray(classIds, 9)
        const [studentSnaps, enrollmentSnaps, subjectSnap] = await Promise.all([
          Promise.all(classIdBatches.map(batch => getDocs(query(
            collection(db, 'students'), where('currentClassId', 'in', batch),
          )))),
          Promise.all(classIdBatches.map(batch => getDocs(query(
            collection(db, 'enrollments'), where('classId', 'in', batch),
          )))),
          getDocs(collection(db, 'subjects')),
        ])
        if (cancelled) return
        setAssignments(teacherAssignments)
        setStudents(uniqueRows(studentSnaps.flatMap(snapshot => rows(snapshot))))
        setEnrollments(uniqueRows(enrollmentSnaps.flatMap(snapshot => rows(snapshot))))
        setSubjects(rows(subjectSnap))
      } catch (error) {
        if (!cancelled) setLoadError(error.message || 'Unable to load academic records. Check role access and Firebase deployment.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [user?.uid, user?.role, loadRetry])

  useEffect(() => {
    if (loading || user?.role !== 'teacher' || !studentId) return
    let cancelled = false
    loadTeacherHistory(db, studentId, enrollments, assignments)
      .then(history => {
        if (!cancelled) setTeacherHistory({ studentId, ...history })
      })
      .catch(error => {
        if (!cancelled) setTeacherHistory({
          studentId,
          marks: [],
          attendance: [],
          error: error.message || 'Unable to load academic history.',
        })
      })
    return () => { cancelled = true }
  }, [user?.uid, user?.role, loading, studentId, enrollments, assignments, historyRetry])

  const student = students.find(item => item.id === studentId)
  const enrollment = enrollments.find(item => item.id === enrollmentId && item.studentId === studentId && item.status === 'Active')
  const isTeacher = user?.role === 'teacher'
  const visibleSubjects = isTeacher
    ? subjects.filter(subject => assignments.some(item => item.classId === enrollment?.classId && item.subjectId === subject.id))
    : subjects
  const subject = visibleSubjects.find(item => item.id === subjectId)
  const scope = student && enrollment && subject ? {
    studentId,
    studentUserId: student.userId || '',
    classId: enrollment.classId,
    academicYearId: enrollment.academicYearId,
    subjectId,
  } : null
  const selectedHistory = teacherHistory?.studentId === studentId ? teacherHistory : null
  const historyLoading = isTeacher && Boolean(studentId) && !selectedHistory
  const historyError = isTeacher ? selectedHistory?.error : ''
  const performance = scope ? summarizeSavedPerformance(
    isTeacher ? selectedHistory?.marks ?? [] : marks,
    isTeacher ? selectedHistory?.attendance ?? [] : attendance,
    scope,
  ) : null
  const missed = parseMissedAssessments(missedAssessmentsInput)
  const model = modelState?.model
  const features = performance && performance.attendance !== null && performance.averageMarks !== null && missed !== null
    ? { ...performance, missedAssessments: missed }
    : null
  const prediction = model && features && !historyLoading && !historyError && !loadError
    ? predict(model, [features.attendance, features.averageMarks, features.recentTrend, features.missedAssessments])
    : null
  const formDisabled = saving || loading || Boolean(loadError)
  const recordDisabled = formDisabled || !scope || historyLoading || Boolean(historyError)

  function pendingWriteRef(type, key) {
    const pending = pendingWrites.current.get(type)
    if (pending?.key === key) return pending.ref
    const ref = doc(collection(db, type))
    pendingWrites.current.set(type, { key, ref })
    return ref
  }

  const save = async (type, value) => {
    if (!scope) return setMsg('Select an enrolled student, choose a subject, and select an active enrollment.')
    if (user?.role === 'teacher' && !assignments.some(item => item.classId === enrollment.classId && item.subjectId === subjectId)) {
      return setMsg('Your teacher account is not assigned to this class and subject.')
    }
    if (value === '') return setMsg('Enter a value before saving.')
    const numericValue = Number(value)
    if (!Number.isFinite(numericValue) || numericValue < 0 || numericValue > 100) return setMsg('Enter a value between 0 and 100.')
    setSaving(true)
    setMsg('')
    try {
      const record = {
        studentId,
        studentUserId: student.userId || '',
        studentName: student.name || '',
        classId: enrollment.classId || '',
        sectionId: enrollment.sectionId || '',
        academicYearId: enrollment.academicYearId || '',
        subjectId,
        subjectName: subject?.name || '',
        value: numericValue,
        type,
        recordedBy: user?.uid || '',
        createdAt: serverTimestamp(),
      }
      const key = JSON.stringify([user.uid, studentId, record.studentUserId, enrollment.id, subjectId, numericValue])
      const ref = pendingWriteRef(type, key)
      await setDoc(ref, record)
      pendingWrites.current.delete(type)
      const saved = { ...record, id: ref.id, createdAt: Timestamp.now() }
      if (isTeacher) {
        setTeacherHistory(current => current?.studentId === studentId
          ? { ...current, [type]: uniqueRows([...current[type], saved]) }
          : current)
      }
      if (type === 'marks') {
        if (!isTeacher) setMarks(current => uniqueRows([...current, saved]))
        setMark('')
      } else {
        if (!isTeacher) setAttendance(current => uniqueRows([...current, saved]))
        setAtt('')
      }
      setMsg(type === 'marks' ? 'Marks saved.' : 'Attendance saved.')
    } catch (error) {
      setMsg(error.message || 'Unable to save the academic record.')
    } finally {
      setSaving(false)
    }
  }

  const savePrediction = async () => {
    if (!prediction) return setMsg('Enter attendance, marks, and a whole-number missed-assessment count from 0 to 7 before generating a prediction.')
    if (!enrollment || !subjectId) return setMsg('Select an active enrollment and an assigned subject before saving the prediction.')
    if (user?.role === 'teacher' && !assignments.some(item => item.classId === enrollment.classId && item.subjectId === subjectId)) {
      return setMsg('Your teacher account is not assigned to this class and subject.')
    }
    setSaving(true)
    setMsg('')
    try {
      const recommendation = prediction.label === 'High'
        ? 'Improve attendance, review weak subjects and seek academic support.'
        : prediction.label === 'Medium'
          ? 'Monitor attendance and upcoming assessments closely.'
          : 'Current academic indicators are comparatively stable.'
      const common = {
        studentId,
        studentUserId: student?.userId || '',
        studentName: student?.name || '',
        classId: enrollment.classId || '',
        sectionId: enrollment.sectionId || '',
        academicYearId: enrollment.academicYearId || '',
        subjectId,
        createdAt: serverTimestamp(),
        generatedBy: user?.uid || '',
      }
      const key = JSON.stringify([user.uid, studentId, common.studentUserId, enrollment.id, subjectId, features,
        prediction.label, prediction.confidence])
      const predictionRef = pendingWriteRef('predictions', key)
      const batch = writeBatch(db)
      batch.set(predictionRef, {
        ...common,
        riskLevel: prediction.label,
        confidence: prediction.confidence,
        features,
        model: 'Random Forest',
        modelVersion: model.version ?? null,
        className: enrollment.className || '',
        academicYearName: enrollment.academicYearName || '',
        subjectName: subject.name || '',
      })
      batch.set(doc(db, 'recommendations', predictionRef.id), {
        ...common,
        predictionId: predictionRef.id,
        riskLevel: prediction.label,
        text: recommendation,
      })
      await batch.commit()
      pendingWrites.current.delete('predictions')
      setMsg('AI prediction and recommendation saved.')
    } catch (error) {
      setMsg(error.message || 'Unable to save the prediction.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <nav className="border-b border-slate-800 bg-slate-900 p-5">
        <div className="mx-auto flex max-w-7xl justify-between">
          <div><h1 className="font-bold">Attendance & Marks</h1><p className="text-xs text-slate-500">Academic records and trained Random Forest risk prediction</p></div>
          <button onClick={onBack} className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2"><ArrowLeft size={16}/>Dashboard</button>
        </div>
      </nav>
      <section className="mx-auto max-w-7xl p-6">
        {loading && <p role="status" className="mb-5 rounded-lg border border-slate-700 bg-slate-900 p-3 text-sm text-slate-300">Loading students and enrollments…</p>}
        {loadError && <div className="mb-5 rounded-lg border border-slate-700 p-3">
          <p role="alert">{loadError}</p>
          <button type="button" className="mt-2 underline" onClick={() => { setTeacherHistory(null); setLoadRetry(count => count + 1) }}>Retry academic records</button>
        </div>}
        {!loading && !loadError && !students.length && !msg && <p role="status" className="mb-5">No student is available in this workspace.</p>}
        {msg && <p role={loading ? 'status' : 'alert'} className="mb-5 rounded-lg bg-slate-900 p-3 text-sm text-slate-300">{msg}</p>}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 lg:col-span-2">
            <h2 className="mb-5 font-semibold">Record student performance</h2>
            <select value={studentId} aria-label="Student" disabled={formDisabled} onChange={event => { setStudentId(event.target.value); setTeacherHistory(null); setEnrollmentId(''); setSubjectId(''); setAtt(''); setMark(''); setMissedAssessmentsInput(''); setMsg('') }} className="mb-3 w-full rounded-lg bg-slate-950 p-3">
              <option value="">Select student</option>
              {students.map(item => <option key={item.id} value={item.id}>{item.name} · {item.admissionNumber || item.rollNo || ''}</option>)}
            </select>
            <select value={enrollmentId} onChange={event => { setEnrollmentId(event.target.value); setSubjectId(''); setAtt(''); setMark(''); setMissedAssessmentsInput(''); setMsg('') }} aria-label="Active enrollment" disabled={!studentId || formDisabled} className="mb-3 w-full rounded-lg bg-slate-950 p-3">
              <option value="">Select active enrollment</option>
              {enrollments.filter(item => item.studentId === studentId && item.status === 'Active').map(item => <option key={item.id} value={item.id}>{item.className || 'Class'} · {item.sectionName || 'Section'} · {item.academicYearName || 'Academic year'}</option>)}
            </select>
            <select value={subjectId} aria-label="Subject" disabled={!enrollment || formDisabled} onChange={event => { setSubjectId(event.target.value); setAtt(''); setMark(''); setMissedAssessmentsInput(''); setMsg('') }} className="mb-5 w-full rounded-lg bg-slate-950 p-3">
              <option value="">Select subject</option>
              {visibleSubjects.map(item => <option key={item.id} value={item.id}>{item.name} · {item.code || ''}</option>)}
            </select>
            <div className="grid gap-4 sm:grid-cols-2">
              <ValueCard title="Attendance %" value={att} setValue={setAtt} onSave={() => void save('attendance', att)} saving={saving} disabled={recordDisabled} />
              <ValueCard title="Marks %" value={mark} setValue={setMark} onSave={() => void save('marks', mark)} saving={saving} disabled={recordDisabled} />
            </div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <div className="flex items-center gap-2 text-emerald-400"><Brain/><h2 className="font-semibold">AI Risk Prediction</h2></div>
            {historyLoading && <p role="status" className="mt-4 text-sm text-slate-300">Loading this student's academic history…</p>}
            {historyError && <div className="mt-4 text-sm text-slate-300">
              <p role="alert">Academic history could not be loaded. {historyError}</p>
              <button type="button" className="mt-2 underline" onClick={() => { setTeacherHistory(null); setHistoryRetry(count => count + 1) }}>Retry history</button>
            </div>}
            {!modelState && <p role="status" className="mt-4 text-sm">Loading the demo model…</p>}
            {modelState?.error && <div className="mt-4 text-sm">
              <p role="alert">{modelState.error}</p>
              <button type="button" className="mt-2 underline" onClick={() => { setModelState(null); setModelRetry(count => count + 1) }}>Retry model</button>
            </div>}
            {scope ? <>
              <p className="mt-4 text-sm font-medium">{student.name} · {subject.name}</p>
              <p className="mt-1 text-sm text-slate-400">{enrollment.className || enrollment.classId} · {enrollment.academicYearName || enrollment.academicYearId}</p>
              <label className="mt-4 block text-sm text-slate-400">Missed assessments (0–7)
                <input aria-label="Missed assessments" type="number" min="0" max="7" step="1" inputMode="numeric" disabled={saving} value={missedAssessmentsInput} onChange={event => setMissedAssessmentsInput(event.target.value)} className="mt-2 w-full rounded-lg bg-slate-950 p-3 text-white" />
              </label>
              <p className="mt-2 text-sm text-slate-400">The model uses saved marks and attendance for this subject and enrollment.</p>
              {!prediction && !historyLoading && !historyError && <p className="mt-3 text-sm">Save at least one mark and attendance record, then enter the missed-assessment count for this academic period.</p>}
              {prediction && <>
                <p className="mt-4 text-center text-4xl font-bold">{prediction.label}</p>
                <p className="mt-2 text-center text-sm text-slate-400">Model vote share: {prediction.confidence}%. Advisory demo result.</p>
                <div className="mt-6 space-y-3 text-sm"><p>Attendance <b>{features.attendance.toFixed(1)}%</b></p><p>Average marks <b>{features.averageMarks.toFixed(1)}%</b></p><p className="flex items-center gap-2">Mark change <b>{features.recentTrend > 0 ? '+' : ''}{features.recentTrend.toFixed(1)} pts</b>{features.recentTrend > 0 ? <TrendingUp size={16}/> : features.recentTrend < 0 ? <TrendingDown size={16}/> : null}</p><p>Missed assessments <b>{missed}</b></p></div>
                <p className="mt-5 text-sm text-slate-400">{prediction.label === 'High' ? 'Improve attendance, review weak subjects and seek academic support.' : prediction.label === 'Medium' ? 'Monitor attendance and upcoming assessments closely.' : 'Current academic indicators are comparatively stable.'}</p>
                <button onClick={() => void savePrediction()} disabled={recordDisabled} className="mt-5 w-full rounded-lg bg-emerald-500 py-2.5 font-semibold text-slate-950 disabled:opacity-50">{saving ? 'Saving…' : 'Save AI Prediction'}</button>
              </>}
            </> : <p className="mt-5 text-sm text-slate-400">Choose a student, active enrollment, and subject.</p>}
          </div>
        </div>
        <p className="mt-5 text-xs text-slate-500">Predictions use a synthetic-data demo model and are advisory only. Records can be entered only for the role's permitted class/subject scope.</p>
      </section>
    </main>
  )
}

function ValueCard({ title, value, setValue, onSave, saving, disabled }) {
  return <div className="rounded-xl border border-slate-800 p-4"><p className="mb-2 text-sm text-slate-400">{title}</p><input aria-label={title} type="number" min="0" max="100" step="0.1" value={value} onChange={event => setValue(event.target.value)} disabled={saving || disabled} className="mb-3 w-full rounded-lg bg-slate-950 p-3"/><button onClick={onSave} disabled={saving || disabled} className="inline-flex w-full justify-center gap-2 rounded-lg bg-emerald-500 p-2.5 font-semibold text-slate-950 disabled:opacity-50"><Save size={16}/>Save</button></div>
}
