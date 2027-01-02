import { collection, doc, getDocFromServer, getDocsFromServer, query, runTransaction, serverTimestamp, setDoc, where } from 'firebase/firestore'

export const attendanceOptions = ['Present', 'Late', 'Absent', 'Excused']

function rows(snapshot) {
  return snapshot.docs.map(item => ({ ...item.data(), id: item.id }))
}

function atDate(db, date, ...filters) {
  return getDocsFromServer(query(collection(db, 'classSessions'), where('date', '==', date), ...filters)).then(rows)
}

export function localScheduleDate(now = new Date()) {
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
}

export async function loadDay(db, user, date) {
  if (user.role === 'admin') return atDate(db, date)
  if (user.role === 'teacher') return atDate(db, date, where('teacherUserId', '==', user.uid))

  const linked = rows(await getDocsFromServer(query(collection(db, 'students'), where('userId', '==', user.uid))))
  if (!linked.length) return []
  if (linked.length !== 1) throw new Error('Ask the administrator to resolve the student profiles linked to this account.')
  const student = linked[0]
  const enrollmentRows = rows(await getDocsFromServer(query(collection(db, 'enrollments'), where('studentUserId', '==', user.uid))))
  const enrollments = enrollmentRows.filter(item => item.studentId === student.id && item.status === 'Active' &&
    item.sectionId && item.id === [item.studentId, item.classId, item.academicYearId].join('__'))
  if (!enrollments.length) return []

  const link = doc(db, 'studentTimetableLinks', user.uid)
  if ((await getDocFromServer(link)).data()?.studentId !== student.id) await setDoc(link, { studentId: student.id })
  const schedules = await Promise.all(enrollments.map(async enrollment => {
    const sessions = await atDate(db, date, where('classId', '==', enrollment.classId),
      where('academicYearId', '==', enrollment.academicYearId), where('sectionId', '==', enrollment.sectionId))
    return Promise.all(sessions.map(async session => {
      const attendance = await getDocFromServer(doc(db, 'sessionAttendance', session.id, 'entries', enrollment.id))
      return { ...session, enrollmentId: enrollment.id, attendance: attendance.data()?.status ?? '' }
    }))
  }))
  return schedules.flat()
}

export async function loadSchedulingOptions(db) {
  const [assignments, classes, sections] = await Promise.all(
    ['teacherAssignments', 'classes', 'sections'].map(name => getDocsFromServer(collection(db, name)).then(rows)),
  )
  return {
    assignments: assignments.filter(item => item.teacherUserId && item.id === [item.teacherUserId, item.subjectId, item.classId].join('__') &&
      classes.some(course => course.id === item.classId && course.academicYearId)),
    sections,
  }
}

function calendarDay(date) {
  const parsed = new Date(date + 'T12:00:00Z')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error('Choose a valid session date.')
  }
  return date
}

export async function publishSession(db, input) {
  const date = calendarDay(input.date)
  const room = input.room.trim().replace(/\s+/g, ' ')
  const validTime = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
  if (!input.assignmentId || !input.sectionId) throw new Error('Choose an assignment and section.')
  if (!room || room.length > 80) throw new Error('Enter a room name of up to 80 characters.')
  if (!validTime(input.start) || !validTime(input.end) || input.start >= input.end) {
    throw new Error('Enter an end time later than the start time on the same date.')
  }

  const day = doc(db, 'scheduleDays', date)
  const session = doc(collection(db, 'classSessions'))
  return runTransaction(db, async tx => {
    const [daySnapshot, assignmentSnapshot, sectionSnapshot] = await Promise.all([
      tx.get(day), tx.get(doc(db, 'teacherAssignments', input.assignmentId)), tx.get(doc(db, 'sections', input.sectionId)),
    ])
    const assignment = assignmentSnapshot.data()
    const section = sectionSnapshot.data()
    if (!assignment || !section || section.classId !== assignment.classId) {
      throw new Error('The selected assignment and section must belong to the same class.')
    }
    const course = (await tx.get(doc(db, 'classes', assignment.classId))).data()
    if (!course?.academicYearId) throw new Error('Set an academic year for this class first.')
    const entries = daySnapshot.data()?.entries ?? []
    const overlap = entries.some(item => input.start < item.end && item.start < input.end &&
      (item.teacherUserId === assignment.teacherUserId || item.roomKey === room.toLowerCase() ||
       item.sectionId === input.sectionId))
    if (overlap) throw new Error('This time overlaps an existing session for the teacher, section or room.')
    if (entries.length >= 200) throw new Error('This date has reached the pilot limit of 200 published sessions.')
    tx.set(day, { entries: [...entries, {
      id: session.id, start: input.start, end: input.end, roomKey: room.toLowerCase(),
      teacherUserId: assignment.teacherUserId, sectionId: input.sectionId,
    }] })
    tx.set(session, {
      date, start: input.start, end: input.end, room, status: 'Published',
      classId: assignment.classId, className: course.name, academicYearId: course.academicYearId,
      sectionId: input.sectionId, sectionName: section.name,
      teacherUserId: assignment.teacherUserId, teacherName: assignment.teacherName,
      subjectId: assignment.subjectId, subjectName: assignment.subjectName,
      createdAt: serverTimestamp(),
    })
    return session.id
  })
}

export function cancelSession(db, session) {
  return runTransaction(db, async tx => {
    const reference = doc(db, 'classSessions', session.id)
    const snapshot = await tx.get(reference)
    if (!snapshot.exists()) throw new Error('This session is no longer available.')
    const existing = snapshot.data()
    if (existing.status === 'Cancelled') return
    const day = doc(db, 'scheduleDays', existing.date)
    const entries = (await tx.get(day)).data()?.entries
    if (!entries) throw new Error('The schedule could not be reconciled.')
    tx.set(day, { entries: entries.filter(item => item.id !== session.id) })
    tx.update(reference, { status: 'Cancelled', cancelledAt: serverTimestamp() })
  })
}

export async function loadRoll(db, session) {
  const [enrollments, attendance] = await Promise.all([
    getDocsFromServer(query(collection(db, 'enrollments'), where('classId', '==', session.classId),
      where('academicYearId', '==', session.academicYearId), where('sectionId', '==', session.sectionId))).then(rows),
    getDocsFromServer(collection(db, 'sessionAttendance', session.id, 'entries')).then(rows),
  ])
  const records = new Map(attendance.map(item => [item.id, item]))
  const roster = enrollments.filter(item => item.id === [item.studentId, item.classId, item.academicYearId].join('__')
    && (item.status === 'Active' || records.has(item.id)))
  const students = roster.some(item => !item.studentName)
    ? rows(await getDocsFromServer(query(collection(db, 'students'), where('currentClassId', '==', session.classId))))
    : []
  const names = new Map(students.map(item => [item.id, item.name]))
  return roster.map(item => ({
    ...item,
    studentName: item.studentName || names.get(item.studentId) || item.admissionNumber || item.id,
    record: records.get(item.id) ?? null,
  })).sort((a, b) => a.studentName.localeCompare(b.studentName))
}

export function saveRollEntry(db, sessionId, enrollmentId, status, expectedRevision, actorUid) {
  if (!attendanceOptions.includes(status)) throw new Error('Select an attendance status.')
  return runTransaction(db, async tx => {
    const reference = doc(db, 'sessionAttendance', sessionId, 'entries', enrollmentId)
    const current = (await tx.get(reference)).data()
    if (current?.status === status) return current
    if ((current?.revision ?? 0) !== expectedRevision) {
      throw new Error('This entry changed since you opened it. Reload the register and try again.')
    }
    const next = { status, revision: expectedRevision + 1 }
    tx.set(reference, { ...next, updatedAt: serverTimestamp() })
    tx.set(doc(reference, 'changes', String(next.revision)), {
      actorUid, status, previousStatus: current?.status ?? '', changedAt: serverTimestamp(),
    })
    return next
  })
}
