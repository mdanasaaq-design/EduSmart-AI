/* global process */
import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'
import { loadTeacherHistory, queryEnrollmentRecords } from '../src/services/academicRecordService.js'
import { removeTeacherAssignment, saveTeacherAssignment } from '../src/services/teacherAssignmentService.js'
import { updateDemoData } from '../src/services/demoDataService.js'
import { createStudentRecord, importRoster } from '../src/services/rosterImportService.js'
import { loadCoursework, publishCoursework, returnFeedback, submitCoursework } from '../src/services/courseworkService.js'
import { cancelSession, loadDay, loadRoll, publishSession, saveRollEntry } from '../src/services/sessionService.js'
import { availableGrades, releaseResult, resultEnrollments, resultVersions } from '../src/services/publishedResultsService.js'

const projectId = 'demo-edusmart-ai'
let testEnv

before(async () => {
  const rules = readFileSync(resolve(process.cwd(), '../firebase/firestore.rules'), 'utf8')
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: { rules },
  })
})

beforeEach(async () => {
  await testEnv.clearFirestore()
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, 'users', 'admin-1'), { role: 'admin', name: 'Admin' })
    await setDoc(doc(db, 'users', 'student-1'), { role: 'student', name: 'Student' })
    await setDoc(doc(db, 'users', 'student-2'), { role: 'student', name: 'Other student' })
    await setDoc(doc(db, 'users', 'teacher-1'), { role: 'teacher', name: 'Teacher' })
    await setDoc(doc(db, 'teacherAssignments', 'teacher-1__subject-1__class-1'), { teacherUserId: 'teacher-1', subjectId: 'subject-1', classId: 'class-1' })
    await setDoc(doc(db, 'teacherClassAccess', 'teacher-1__class-1'), { teacherUserId: 'teacher-1', teacherId: 'teacher-record-1', classId: 'class-1' })
    await setDoc(doc(db, 'enrollments', 'student-2__class-1__year-1'), { studentId: 'student-2', studentUserId: 'student-2', classId: 'class-1', academicYearId: 'year-1', status: 'Active' })
    await setDoc(doc(db, 'enrollments', 'student-2__class-2__year-1'), { studentId: 'student-2', studentUserId: 'student-2', classId: 'class-2', academicYearId: 'year-1', status: 'Active' })
    await setDoc(doc(db, 'marks', 'mark-student-1'), {
      studentUserId: 'student-1',
      score: 82,
    })
    await setDoc(doc(db, 'marks', 'mark-student-2'), {
      studentUserId: 'student-2',
      score: 91,
    })
    await setDoc(doc(db, 'marks', 'mark-assigned'), { studentId: 'student-2', studentUserId: 'student-2', classId: 'class-1', academicYearId: 'year-1', subjectId: 'subject-1', score: 88 })
    await setDoc(doc(db, 'marks', 'mark-other-class'), { studentId: 'student-2', studentUserId: 'student-2', classId: 'class-2', academicYearId: 'year-1', subjectId: 'subject-1', score: 75 })
  })
})

after(async () => {
  await testEnv?.cleanup()
})

test('a signed-in user cannot self-register a student profile', async () => {
  const db = testEnv.authenticatedContext('new-student', { email: 'student@example.com' }).firestore()
  await assertFails(setDoc(doc(db, 'users', 'new-student'), {
    name: 'New Student',
    email: 'student@example.com',
    role: 'student',
    createdAt: serverTimestamp(),
  }))
})

test('a signed-in user cannot create their own role-bearing profile', async () => {
  const db = testEnv.authenticatedContext('attacker').firestore()
  await assertFails(setDoc(doc(db, 'users', 'attacker'), { role: 'admin' }))
})

test('an administrator can create a user profile', async () => {
  const db = testEnv.authenticatedContext('admin-1').firestore()
  await assertSucceeds(setDoc(doc(db, 'users', 'teacher-2'), {
    role: 'teacher',
    name: 'New Teacher',
  }))
})

test('a user cannot promote their own account to another role', async () => {
  const db = testEnv.authenticatedContext('student-1').firestore()
  await assertFails(updateDoc(doc(db, 'users', 'student-1'), { role: 'admin' }))
})

test('a student can read their own academic record', async () => {
  const db = testEnv.authenticatedContext('student-1').firestore()
  await assertSucceeds(getDoc(doc(db, 'marks', 'mark-student-1')))
})

test('a student cannot read another student academic record', async () => {
  const db = testEnv.authenticatedContext('student-1').firestore()
  await assertFails(getDoc(doc(db, 'marks', 'mark-student-2')))
})

test('a student cannot create or modify academic marks', async () => {
  const db = testEnv.authenticatedContext('student-1').firestore()
  await assertFails(setDoc(doc(db, 'marks', 'new-mark'), {
    studentUserId: 'student-1',
    score: 100,
  }))
  await assertFails(updateDoc(doc(db, 'marks', 'mark-student-1'), { score: 100 }))
})

test('a user cannot create a profile for another account', async () => {
  const db = testEnv.authenticatedContext('attacker').firestore()
  await assertFails(setDoc(doc(db, 'users', 'victim'), {
    role: 'admin',
    name: 'Injected administrator',
  }))
})

test('a student cannot write attendance, predictions, or recommendations', async () => {
  const db = testEnv.authenticatedContext('student-1').firestore()
  const ownedRecord = { studentUserId: 'student-1', value: 100 }

  await assertFails(setDoc(doc(db, 'attendance', 'student-created-attendance'), ownedRecord))
  await assertFails(setDoc(doc(db, 'predictions', 'student-created-prediction'), ownedRecord))
  await assertFails(setDoc(doc(db, 'recommendations', 'student-created-recommendation'), ownedRecord))
})

test('a non-admin cannot create or modify academic structure', async () => {
  const db = testEnv.authenticatedContext('student-1').firestore()

  await assertFails(setDoc(doc(db, 'classes', 'unauthorized-class'), { name: 'Injected class' }))
  await assertFails(setDoc(doc(db, 'teacherAssignments', 'unauthorized-assignment'), {
    teacherId: 'attacker',
    subjectId: 'subject-1',
    classId: 'class-1',
  }))
  await assertFails(updateDoc(doc(db, 'teacherAssignments', 'teacher-1__subject-1__class-1'), {
    classId: 'class-2',
  }))
})

test('unauthenticated users cannot read academic records', async () => {
  const db = testEnv.unauthenticatedContext().firestore()
  await assertFails(getDoc(doc(db, 'marks', 'mark-student-1')))
})


test('teachers cannot read records outside their assigned class and subject', async () => {
  const db = testEnv.authenticatedContext('teacher-1').firestore()
  await assertFails(getDoc(doc(db, 'marks', 'mark-student-2')))
})


test('assignment-scoped academic record access works', async () => {
  const db = testEnv.authenticatedContext('teacher-1').firestore()
  await assertSucceeds(getDoc(doc(db, 'marks', 'mark-assigned')))
})


test('teachers cannot read records for a student outside the assigned class', async () => {
  const db = testEnv.authenticatedContext('teacher-1').firestore()
  await assertFails(getDoc(doc(db, 'marks', 'mark-other-class')))
})

test('teachers cannot create academic records without a matching enrollment', async () => {
  const db = testEnv.authenticatedContext('teacher-1').firestore()
  await assertFails(setDoc(doc(db, 'marks', 'mark-unenrolled-student'), {
    studentId: 'student-1',
    studentUserId: 'student-1',
    classId: 'class-1',
    academicYearId: 'year-1',
    subjectId: 'subject-1',
    score: 99,
  }))
})

test('teachers cannot create academic records for withdrawn enrollment', async () => {
  const db = testEnv.authenticatedContext('admin-1').firestore()
  await setDoc(doc(db, 'enrollments', 'student-1__class-1__year-1'), {
    studentId: 'student-1', studentUserId: 'student-1', classId: 'class-1',
    academicYearId: 'year-1', status: 'Withdrawn',
  })
  const teacherDb = testEnv.authenticatedContext('teacher-1').firestore()
  await assertFails(setDoc(doc(teacherDb, 'marks', 'mark-withdrawn'), {
    studentId: 'student-1', studentUserId: 'student-1', classId: 'class-1',
    academicYearId: 'year-1', subjectId: 'subject-1', score: 90,
  }))
})


test('teachers can create academic records for enrolled students in assigned classes', async () => {
  const db = testEnv.authenticatedContext('teacher-1').firestore()
  await assertSucceeds(setDoc(doc(db, 'marks', 'mark-new-assigned'), {
    studentId: 'student-2',
    studentUserId: 'student-2',
    classId: 'class-1',
    academicYearId: 'year-1',
    subjectId: 'subject-1',
    score: 93,
  }))
})

test('teacher record student identity must match the enrollment', async () => {
  const db = testEnv.authenticatedContext('teacher-1').firestore()
  await assertFails(setDoc(doc(db, 'marks', 'mark-wrong-student-uid'), {
    studentId: 'student-2',
    studentUserId: 'student-1',
    classId: 'class-1',
    academicYearId: 'year-1',
    subjectId: 'subject-1',
    score: 93,
  }))
})

test('teachers can update record values but cannot change the academic record scope', async () => {
  const db = testEnv.authenticatedContext('teacher-1').firestore()
  const recordRef = doc(db, 'marks', 'mark-assigned')

  await assertSucceeds(updateDoc(recordRef, { score: 89 }))
  await assertFails(updateDoc(recordRef, { classId: 'class-2' }))
  await assertFails(updateDoc(recordRef, { subjectId: 'subject-2' }))
  await assertFails(updateDoc(recordRef, { studentId: 'student-1' }))
  await assertFails(updateDoc(recordRef, { academicYearId: 'year-2' }))
  await assertFails(updateDoc(recordRef, { studentUserId: 'student-1' }))
})

test('teachers cannot create or modify teacher class-access records', async () => {
  const db = testEnv.authenticatedContext('teacher-1').firestore()

  await assertFails(setDoc(doc(db, 'teacherClassAccess', 'teacher-1__class-2'), {
    teacherUserId: 'teacher-1',
    classId: 'class-2',
  }))
  await assertFails(updateDoc(doc(db, 'teacherClassAccess', 'teacher-1__class-1'), {
    classId: 'class-2',
  }))
})

test('an administrator cannot demote their own administrator profile', async () => {
  const db = testEnv.authenticatedContext('admin-1').firestore()
  await assertFails(updateDoc(doc(db, 'users', 'admin-1'), { role: 'student' }))
})

const assignedEnrollment = {
  id: 'student-2__class-1__year-1',
  studentId: 'student-2',
  studentUserId: 'student-2',
  classId: 'class-1',
  academicYearId: 'year-1',
  status: 'Active',
}

test('teacher screen loads marks and attendance using the assigned enrollment scope', async () => {
  const teacher = testEnv.authenticatedContext('teacher-1').firestore()
  const admin = testEnv.authenticatedContext('admin-1').firestore()
  const attendance = doc(teacher, 'attendance', 'attendance-assigned')
  const recordScope = {
    classId: assignedEnrollment.classId, studentId: assignedEnrollment.studentId,
    studentUserId: assignedEnrollment.studentUserId, academicYearId: assignedEnrollment.academicYearId,
  }
  await assertSucceeds(setDoc(attendance, { ...recordScope, subjectId: 'subject-1', value: 95 }))
  await assertSucceeds(setDoc(doc(admin, 'marks', 'unassigned-subject'), {
    ...recordScope, subjectId: 'subject-2', value: 12,
  }))
  const enrollments = [assignedEnrollment, {
    ...assignedEnrollment,
    id: 'student-2__class-1__year-old',
    academicYearId: 'year-old',
    status: 'Withdrawn',
  }]
  const assignments = [{ classId: 'class-1', subjectId: 'subject-1' }]
  const history = await loadTeacherHistory(teacher, 'student-2', enrollments, assignments)
  assert.deepEqual(history.marks.map(record => record.id), ['mark-assigned'])
  assert.deepEqual(history.attendance.map(record => record.id), ['attendance-assigned'])

  const student = testEnv.authenticatedContext('student-2').firestore()
  const otherStudent = testEnv.authenticatedContext('student-1').firestore()
  await assertSucceeds(getDoc(doc(student, 'attendance', attendance.id)))
  await assertFails(getDoc(doc(otherStudent, 'attendance', attendance.id)))

  await assertFails(getDocs(queryEnrollmentRecords(teacher, 'marks', assignedEnrollment, 'subject-2')))
  await assertFails(getDocs(query(collection(teacher, 'marks'), where('classId', '==', 'class-1'), where('subjectId', '==', 'subject-1'))))
})

test('teacher records remain readable after completion, with edits and retries requiring an active enrollment', async () => {
  const admin = testEnv.authenticatedContext('admin-1').firestore()
  const teacher = testEnv.authenticatedContext('teacher-1').firestore()
  const enrollment = doc(admin, 'enrollments', assignedEnrollment.id)
  const mark = doc(teacher, 'marks', 'mark-assigned')
  await updateDoc(enrollment, { status: 'Completed' })
  await assertSucceeds(getDocs(queryEnrollmentRecords(teacher, 'marks', assignedEnrollment, 'subject-1')))
  await assertFails(updateDoc(mark, { value: 80 }))
  await updateDoc(enrollment, { status: 'Withdrawn' })
  await assertFails(getDocs(queryEnrollmentRecords(teacher, 'marks', assignedEnrollment, 'subject-1')))
  const retryMark = doc(teacher, 'marks', 'retried-mark')
  await assertFails(setDoc(retryMark, {
    studentId: 'student-2', studentUserId: 'student-2',
    classId: 'class-1', academicYearId: 'year-1', subjectId: 'subject-1', value: 80,
  }))
  await updateDoc(enrollment, { status: 'Active' })
  await assertSucceeds(setDoc(retryMark, {
    studentId: 'student-2', studentUserId: 'student-2',
    classId: 'class-1', academicYearId: 'year-1', subjectId: 'subject-1', value: 80,
  }))
  const result = await getDocs(queryEnrollmentRecords(teacher, 'marks', assignedEnrollment, 'subject-1'))
  assert.equal(result.docs.filter(item => item.id === retryMark.id).length, 1)
})

test('removing one subject preserves class access and concurrent removals revoke the last access', async () => {
  const admin = testEnv.authenticatedContext('admin-1').firestore()
  const teacher = { userId: 'teacher-1', id: 'teacher-record-1', name: 'Teacher' }
  const academicClass = { id: 'class-1', name: 'Class 1' }
  const accessRef = doc(admin, 'teacherClassAccess', 'teacher-1__class-1')
  const assignment = subjectId => ({
    teacherUserId: teacher.userId, classId: academicClass.id, id: 'teacher-1__' + subjectId + '__class-1',
  })
  await saveTeacherAssignment(admin, teacher, { id: 'subject-2', name: 'Subject 2' }, academicClass)
  await removeTeacherAssignment(admin, assignment('subject-1'))
  assert.ok((await getDoc(accessRef)).exists())
  await saveTeacherAssignment(admin, teacher, { id: 'subject-3', name: 'Subject 3' }, academicClass)
  await Promise.all([
    removeTeacherAssignment(admin, assignment('subject-2')),
    removeTeacherAssignment(admin, assignment('subject-3')),
  ])
  assert.equal((await getDoc(accessRef)).exists(), false)
})

test('demo seed and cleanup are repeatable, preserve edits, and leave untagged documents alone', async () => {
  const admin = testEnv.authenticatedContext('admin-1').firestore()
  const documents = [
    { collection: 'branches', id: 'demo-one', data: { name: 'Synthetic one', demoData: true } },
    { collection: 'branches', id: 'demo-two', data: { name: 'Synthetic two', demoData: true } },
  ]
  const first = doc(admin, 'branches', 'demo-one')
  const second = doc(admin, 'branches', 'demo-two')
  await setDoc(second, { name: 'Existing record' })
  await assert.rejects(updateDemoData(admin, documents, 'seed'), /Safety stop/)
  assert.equal((await getDoc(first)).exists(), false)
  assert.equal(await updateDemoData(admin, documents, 'remove'), 0)
  const seedCounts = await Promise.all([
    updateDemoData(admin, documents.slice(0, 1), 'seed'),
    updateDemoData(admin, documents.slice(0, 1), 'seed'),
  ])
  assert.equal(seedCounts[0] + seedCounts[1], 1)
  await updateDoc(first, { name: 'Edited demo record' })
  assert.equal(await updateDemoData(admin, documents.slice(0, 1), 'seed'), 0)
  assert.equal((await getDoc(first)).get('name'), 'Edited demo record')
  assert.equal(await updateDemoData(admin, documents, 'remove'), 1)
  assert.equal(await updateDemoData(admin, documents, 'remove'), 0)
  assert.equal((await getDoc(second)).get('name'), 'Existing record')
})

const rosterPlacement = { yearId: 'year-1', classId: 'class-1', sectionId: 'section-1' }

async function seedRosterPlacement(db) {
  await Promise.all([
    setDoc(doc(db, 'academicYears', 'year-1'), { name: '2026–2027', status: 'Active' }),
    setDoc(doc(db, 'classes', 'class-1'), { name: 'Engineering', academicYearId: 'year-1' }),
    setDoc(doc(db, 'sections', 'section-1'), { name: 'A', classId: 'class-1' }),
    setDoc(doc(db, 'sections', 'section-2'), { name: 'B', classId: 'class-1' }),
  ])
}

test('roster import links an existing UID, persists both records and does not repeat them on retry', async () => {
  const db = testEnv.authenticatedContext('admin-1').firestore()
  await seedRosterPlacement(db)
  await setDoc(doc(db, 'students', 'legacy-person'), {
    name: 'Linked Student', admissionNumber: 'EX-2', userId: 'student-1', status: 'Active',
  })
  const rows = [
    { line: 2, admissionNumber: 'EX-1', name: 'New Student', email: '' },
    { line: 3, admissionNumber: 'EX-2', name: 'Linked Student', email: '' },
  ]
  assert.deepEqual(await importRoster(db, rows, rosterPlacement), { added: 2, alreadyEnrolled: 0 })
  assert.deepEqual(await importRoster(db, rows, rosterPlacement), { added: 0, alreadyEnrolled: 2 })
  const student = await getDoc(doc(db, 'students', 'intake-EX-1'))
  assert.equal(student.data().currentSectionId, 'section-1')
  const enrollment = doc(db, 'enrollments', 'legacy-person__class-1__year-1')
  assert.equal((await getDoc(enrollment)).data().studentUserId, 'student-1')
  const linkedDb = testEnv.authenticatedContext('student-1').firestore()
  const unrelatedDb = testEnv.authenticatedContext('student-2').firestore()
  await assertSucceeds(getDoc(doc(linkedDb, enrollment.path)))
  await assertFails(getDoc(doc(unrelatedDb, enrollment.path)))
})

test('a conflicting row leaves all rows unapplied and a teacher cannot import', async () => {
  const db = testEnv.authenticatedContext('admin-1').firestore()
  await seedRosterPlacement(db)
  const existing = [{ line: 2, admissionNumber: 'EX-2', name: 'Existing', email: '' }]
  await importRoster(db, existing, { ...rosterPlacement, sectionId: 'section-2' })
  const newRow = { line: 2, admissionNumber: 'EX-1', name: 'New', email: '' }
  await assert.rejects(importRoster(db, [newRow, ...existing], rosterPlacement), /different placement/)
  assert.equal((await getDoc(doc(db, 'students', 'intake-EX-1'))).exists(), false)
  const teacher = testEnv.authenticatedContext('teacher-1').firestore()
  await assertFails(importRoster(teacher, [newRow], rosterPlacement))
})

test('an import and simultaneous manual creation cannot create duplicate student IDs', async () => {
  const db = testEnv.authenticatedContext('admin-1').firestore()
  await seedRosterPlacement(db)
  const profile = { admissionNumber: 'EX-1', name: 'New Student', email: '', status: 'Active', userId: '' }
  const row = { line: 2, ...profile }
  const [intake] = await Promise.allSettled([
    importRoster(db, [row], rosterPlacement),
    createStudentRecord(db, profile),
  ])
  assert.equal(intake.status, 'fulfilled')
  const matching = await getDocs(query(collection(db, 'students'), where('admissionNumber', '==', 'EX-1')))
  assert.equal(matching.size, 1)
})

test('sessions preserve schedule conflicts, linked visibility and attendance corrections', async () => {
  const admin = testEnv.authenticatedContext('admin-1').firestore()
  const teacher = testEnv.authenticatedContext('teacher-1').firestore()
  const student = testEnv.authenticatedContext('student-2').firestore()
  const unrelated = testEnv.authenticatedContext('student-1').firestore()
  await seedRosterPlacement(admin)
  await updateDoc(doc(admin, 'teacherAssignments', 'teacher-1__subject-1__class-1'), {
    teacherName: 'Teacher', subjectName: 'Mathematics',
  })
  await setDoc(doc(admin, 'students', 'student-2'), { userId: 'student-2', name: 'Linked Learner' })
  await updateDoc(doc(admin, 'enrollments', 'student-2__class-1__year-1'), {
    sectionId: 'section-1', studentName: 'Linked Learner',
  })
  const input = {
    date: '2027-01-07', assignmentId: 'teacher-1__subject-1__class-1', sectionId: 'section-1',
    start: '09:00', end: '10:00', room: 'Lab 1',
  }
  const [first, second] = await Promise.allSettled([publishSession(admin, input), publishSession(admin, input)])
  const winning = [first, second].find(item => item.status === 'fulfilled')
  const losing = [first, second].find(item => item.status === 'rejected')
  assert.ok(winning)
  assert.match(losing.reason.message, /overlaps/)
  const sessionId = winning.value
  await assertFails(publishSession(teacher, { ...input, start: '10:00', end: '11:00' }))
  await assertFails(setDoc(doc(unrelated, 'studentTimetableLinks', 'student-1'), { studentId: 'student-2' }))
  await assertFails(getDoc(doc(unrelated, 'classSessions', sessionId)))
  assert.equal((await loadDay(teacher, { role: 'teacher', uid: 'teacher-1' }, input.date)).length, 1)
  assert.equal((await loadDay(student, { role: 'student', uid: 'student-2' }, input.date)).length, 1)
  assert.equal((await loadDay(unrelated, { role: 'student', uid: 'student-1' }, input.date)).length, 0)
  const enrollmentId = 'student-2__class-1__year-1'
  const register = await loadRoll(teacher, { id: sessionId, classId: 'class-1', academicYearId: 'year-1', sectionId: 'section-1' })
  assert.deepEqual(register.map(row => row.id), [enrollmentId])
  const firstEntry = await saveRollEntry(teacher, sessionId, enrollmentId, 'Present', 0, 'teacher-1')
  assert.equal(firstEntry.revision, 1)
  await assert.rejects(saveRollEntry(teacher, sessionId, enrollmentId, 'Absent', 0, 'teacher-1'), /changed since/)
  await saveRollEntry(teacher, sessionId, enrollmentId, 'Late', 1, 'teacher-1')
  const audit = await getDoc(doc(admin, 'sessionAttendance', sessionId, 'entries', enrollmentId, 'changes', '2'))
  assert.equal(audit.data().previousStatus, 'Present')
  const sessions = await loadDay(student, { role: 'student', uid: 'student-2' }, input.date)
  assert.equal(sessions[0].attendance, 'Late')
  await assertFails(saveRollEntry(student, sessionId, enrollmentId, 'Absent', 2, 'student-2'))
  const assignment = await publishCoursework(teacher, { id: sessionId }, 'Practice', 'Explain the method.')
  await assertFails(publishCoursework(student, { id: sessionId }, 'Invalid', 'Invalid'))
  const [studentView] = await loadCoursework(student, sessions[0], false)
  assert.equal(studentView.submission, null)
  await submitCoursework(student, sessions[0], assignment.id, 'My first answer', '')
  await assert.rejects(returnFeedback(teacher, { id: sessionId }, assignment.id, enrollmentId,
    'Wrong revision', 'Earlier answer'), /response has changed/)
  await submitCoursework(student, sessions[0], assignment.id, 'My updated answer', 'My first answer')
  await returnFeedback(teacher, { id: sessionId }, assignment.id, enrollmentId, 'Clear explanation.', 'My updated answer')
  const [reviewed] = await loadCoursework(student, sessions[0], false)
  assert.equal(reviewed.submission.feedback, 'Clear explanation.')
  await assertFails(getDoc(doc(unrelated, 'classSessions', sessionId, 'coursework', assignment.id, 'submissions', enrollmentId)))
  await assert.rejects(submitCoursework(student, sessions[0], assignment.id, 'Changed after feedback', 'My updated answer'), /already reviewed/)
  await cancelSession(admin, { id: sessionId })
  await assertFails(saveRollEntry(teacher, sessionId, enrollmentId, 'Absent', 2, 'teacher-1'))
  await publishSession(admin, input)
  const revised = await loadDay(admin, { role: 'admin', uid: 'admin-1' }, input.date)
  assert.deepEqual(revised.map(item => item.status).sort(), ['Cancelled', 'Published'])
})

test('grade publication preserves versions and is visible only to the linked learner', async () => {
  const admin = testEnv.authenticatedContext('admin-1').firestore()
  const teacher = testEnv.authenticatedContext('teacher-1').firestore()
  const linked = testEnv.authenticatedContext('student-2').firestore()
  const unrelated = testEnv.authenticatedContext('student-1').firestore()
  const enrollmentId = 'student-2__class-1__year-1'
  await updateDoc(doc(admin, 'enrollments', enrollmentId), {
    studentName: 'Linked Learner', admissionNumber: 'EX-002', className: 'Engineering', academicYearName: '2027', sectionId: 'section-1',
  })
  await setDoc(doc(admin, 'marks', 'result-maths'), {
    studentId: 'student-2', studentUserId: 'student-2', classId: 'class-1', academicYearId: 'year-1', sectionId: 'section-1',
    subjectId: 'math', subjectName: 'Mathematics', value: 82,
  })
  const [enrollment] = (await resultEnrollments(admin, { role: 'admin' })).filter(item => item.id === enrollmentId)
  const grades = await availableGrades(admin, enrollment)
  assert.equal(grades.length, 1)
  await assertFails(releaseResult(teacher, enrollmentId, grades, 0, 'teacher-1', ''))
  assert.deepEqual(await resultVersions(linked, enrollmentId), [])
  await releaseResult(admin, enrollmentId, grades, 0, 'admin-1', '')
  assert.equal((await resultVersions(linked, enrollmentId))[0].marks[0].grade, 82)
  await assertFails(resultVersions(unrelated, enrollmentId))
  await assert.rejects(releaseResult(admin, enrollmentId, grades, 1, 'admin-1', 'Duplicate'), /already match/)
  await updateDoc(doc(admin, 'marks', 'result-maths'), { value: 86 })
  await assert.rejects(releaseResult(admin, enrollmentId, grades, 1, 'admin-1', 'Corrected mark'), /selected marks changed/)
  const corrected = await availableGrades(admin, enrollment)
  await releaseResult(admin, enrollmentId, corrected, 1, 'admin-1', 'Corrected mark')
  assert.deepEqual((await resultVersions(linked, enrollmentId)).map(result => result.marks[0].grade), [86, 82])
  await assertFails(updateDoc(doc(admin, 'publishedResults', enrollmentId, 'versions', '1'), { reason: 'Tampered' }))
})
