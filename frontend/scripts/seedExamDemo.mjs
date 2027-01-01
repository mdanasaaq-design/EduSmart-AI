import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, runTransaction } from 'firebase/firestore'

const projectId = 'demo-edusmart-ai'
const password = 'EduSmart-Local-2027!'
const people = [
  { role: 'admin', name: 'Demo Administrator', email: 'admin@edusmart.example' },
  { role: 'teacher', name: 'Demo Teacher', email: 'teacher@edusmart.example' },
  { role: 'student', name: 'Demo Student', email: 'student@edusmart.example' },
  { role: 'student', name: 'Second Demo Student', email: 'student2@edusmart.example' },
]

async function localAuth(method, email) {
  const endpoint = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:' + method + '?key=demo-edusmart-local'
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  })
  const body = await response.json()
  if (response.ok && body.localId) return body.localId
  if (method === 'signUp' && body.error?.message === 'EMAIL_EXISTS') return localAuth('signInWithPassword', email)
  throw new Error('Could not prepare ' + email + ' on the local Auth emulator: ' + (body.error?.message || response.status))
}

const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8787 } })
try {
  for (const person of people) person.uid = await localAuth('signUp', person.email)
  const [, teacher, student, other] = people
  const branchId = 'exam-branch'
  const programId = 'exam-program'
  const classId = 'exam-class'
  const sectionId = 'exam-section'
  const academicYearId = 'exam-year'
  const subjectId = 'exam-math'
  const className = 'CSE Year 2'
  const programName = 'Computer Science and Engineering'
  const academicYearName = '2026–2027'
  const sectionName = 'A'
  const subjectName = 'Engineering Mathematics'
  const teacherId = 'exam-teacher'
  const fixtures = [
    ...people.map(person => ['users', person.uid, { name: person.name, email: person.email, role: person.role, status: 'active' }]),
    ['branches', branchId, { name: 'Demo Campus', code: 'DEMO' }],
    ['programs', programId, { name: programName, code: 'CSE', branchId, branchName: 'Demo Campus' }],
    ['academicYears', academicYearId, { name: academicYearName, startYear: 2026, endYear: 2027, status: 'Active' }],
    ['classes', classId, { name: className, code: 'CSE-2', branchId, programId, programName, academicYearId, academicYearName }],
    ['sections', sectionId, { name: sectionName, classId, className }],
    ['subjects', subjectId, { name: subjectName, code: 'MATH-2' }],
    ['teachers', teacherId, { name: teacher.name, userId: teacher.uid, email: teacher.email, employeeId: 'EXAM-T1' }],
  ]
  for (const [person, number] of [[student, 1], [other, 2]]) {
    const studentId = 'exam-student-' + number
    const admissionNumber = 'EXAM-S' + number
    fixtures.push(
      ['students', studentId, {
        name: person.name, email: person.email, userId: person.uid, admissionNumber, status: 'Active',
        currentClassId: classId, currentSectionId: sectionId, currentAcademicYearId: academicYearId,
        currentClassName: className, currentSectionName: sectionName, currentAcademicYearName: academicYearName,
      }],
      ['enrollments', [studentId, classId, academicYearId].join('__'), {
        studentId, studentUserId: person.uid, studentName: person.name, admissionNumber,
        classId, className, sectionId, sectionName, academicYearId, academicYearName, status: 'Active',
      }],
    )
  }
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore()
    await runTransaction(db, async transaction => {
      const refs = fixtures.map(([name, id]) => doc(db, name, id))
      const snapshots = await Promise.all(refs.map(ref => transaction.get(ref)))
      const conflict = snapshots.find(snapshot => snapshot.exists() && snapshot.get('demoData') !== true)
      if (conflict) throw new Error('A fixture ID is already in use: ' + conflict.ref.path)
      snapshots.forEach((snapshot, index) => {
        if (!snapshot.exists()) transaction.set(refs[index], { ...fixtures[index][2], demoData: true, createdAt: new Date() })
      })
    })
  })
  console.log('Local exam workspace prepared. Sign in with:')
  for (const person of people) console.log('  ' + person.name + ': ' + person.email)
  console.log('Local-only demo password: ' + password)
  console.log('Assign the demo teacher to Engineering Mathematics in CSE Year 2 to begin the rehearsal.')
} finally {
  await env.cleanup()
}
