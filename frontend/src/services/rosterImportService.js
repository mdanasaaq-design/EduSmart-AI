import { collection, doc, getDocsFromServer, query, runTransaction, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { currentEnrollmentFields, enrollmentDocumentId, enrollmentFields } from './enrollmentFields.js'
import { isRosterAdmissionNumber } from '../utils/rosterCsv.js'

function normalizeNumber(value) {
  return typeof value === 'string' ? value.trim().toUpperCase() : ''
}

function rosterStudentId(number) {
  return `intake-${number}`
}

export async function createStudentRecord(db, profile) {
  const students = collection(db, 'students')
  const snapshot = await getDocsFromServer(students)
  if (snapshot.docs.some(item => normalizeNumber(item.data().admissionNumber) === profile.admissionNumber)) {
    throw new Error('A student already has this admission number.')
  }
  const data = { ...profile, createdAt: serverTimestamp() }
  if (!isRosterAdmissionNumber(profile.admissionNumber)) {
    await setDoc(doc(students), data)
    return
  }
  const reference = doc(students, rosterStudentId(profile.admissionNumber))
  await runTransaction(db, async transaction => {
    if ((await transaction.get(reference)).exists()) throw new Error('A student already has this admission number.')
    transaction.set(reference, data)
  })
}

function matchesProfile(student, row) {
  return normalizeNumber(student.admissionNumber) === row.admissionNumber &&
    typeof student.name === 'string' && student.name.trim() === row.name &&
    (!row.email || (typeof student.email === 'string' && student.email.trim().toLowerCase() === row.email.toLowerCase())) &&
    student.status === 'Active'
}

function requireSnapshot(snapshot, message) {
  if (!snapshot.exists()) throw new Error(message)
  return { ...snapshot.data(), id: snapshot.id }
}

export async function importRoster(db, rows, placement) {
  // Existing manually created profiles may have random document IDs.
  const [existing, existingEnrollments] = await Promise.all([
    getDocsFromServer(collection(db, 'students')),
    getDocsFromServer(query(collection(db, 'enrollments'), where('classId', '==', placement.classId))),
  ])
  const matchingIds = new Map()
  for (const snapshot of existing.docs) {
    const number = normalizeNumber(snapshot.data().admissionNumber)
    const ids = matchingIds.get(number) ?? []
    ids.push(snapshot.id)
    matchingIds.set(number, ids)
  }

  const legacyStudents = new Set(existingEnrollments.docs.filter(snapshot => {
    const data = snapshot.data()
    return data.academicYearId === placement.yearId &&
      snapshot.id !== enrollmentDocumentId(data.studentId, placement.classId, placement.yearId)
  }).map(snapshot => snapshot.data().studentId))

  const entries = rows.map(row => {
    const matches = matchingIds.get(row.admissionNumber) ?? []
    if (matches.length > 1) throw new Error(`Line ${row.line}: Multiple existing profiles use this admission number. Review them before importing.`)
    const studentId = matches[0] ?? rosterStudentId(row.admissionNumber)
    if (legacyStudents.has(studentId)) throw new Error(`Line ${row.line}: A legacy enrollment needs review before importing.`)
    return {
      row,
      matchedExisting: matches.length > 0,
      studentRef: doc(db, 'students', studentId),
      enrollmentRef: doc(db, 'enrollments', enrollmentDocumentId(studentId, placement.classId, placement.yearId)),
    }
  })

  return runTransaction(db, async transaction => {
    const [yearSnapshot, classSnapshot, sectionSnapshot] = await Promise.all([
      transaction.get(doc(db, 'academicYears', placement.yearId)),
      transaction.get(doc(db, 'classes', placement.classId)),
      transaction.get(doc(db, 'sections', placement.sectionId)),
    ])
    const year = requireSnapshot(yearSnapshot, 'The selected academic year is no longer available.')
    const courseClass = requireSnapshot(classSnapshot, 'The selected class is no longer available.')
    const section = requireSnapshot(sectionSnapshot, 'The selected section is no longer available.')
    if (year.status !== 'Active' || courseClass.academicYearId !== year.id || section.classId !== courseClass.id) {
      throw new Error('Select an active academic year and a class and section that belong to it.')
    }

    const snapshots = await Promise.all(entries.map(async entry => ({
      ...entry,
      student: await transaction.get(entry.studentRef),
      enrollment: await transaction.get(entry.enrollmentRef),
    })))

    let added = 0
    let alreadyEnrolled = 0
    for (const { row, studentRef, enrollmentRef, matchedExisting, student, enrollment } of snapshots) {
      if (matchedExisting && !student.exists()) throw new Error(`Line ${row.line}: The student was removed. Refresh before retrying.`)
      const data = student.data()
      if (data && !matchesProfile(data, row)) {
        throw new Error(`Line ${row.line}: This admission number belongs to a different or inactive profile. Review it before importing.`)
      }
      if (enrollment.exists()) {
        const saved = enrollment.data()
        if (data && saved.status === 'Active' && saved.sectionId === section.id &&
            saved.studentId === studentRef.id && saved.classId === courseClass.id &&
            saved.academicYearId === year.id && saved.studentUserId === (data.userId || '')) {
          alreadyEnrolled += 1
          continue
        }
        throw new Error(`Line ${row.line}: An enrollment already exists with a different placement, account or status. Review it before importing.`)
      }
      if (data?.currentClassId) {
        throw new Error(`Line ${row.line}: This student already has a current placement. Review their enrollment before importing.`)
      }
      const profile = data ?? { name: row.name, admissionNumber: row.admissionNumber, email: row.email, status: 'Active', userId: '' }
      const current = currentEnrollmentFields(year, courseClass, section)
      if (data) {
        transaction.update(studentRef, { ...current, updatedAt: serverTimestamp() })
      } else {
        transaction.set(studentRef, { ...profile, ...current, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      }
      transaction.set(enrollmentRef, {
        ...enrollmentFields({ ...profile, id: studentRef.id }, year, courseClass, section),
        status: 'Active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      added += 1
    }
    return { added, alreadyEnrolled }
  })
}
