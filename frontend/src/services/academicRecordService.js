import { collection, getDocs, query, where } from 'firebase/firestore'

export function queryEnrollmentRecords(db, collectionName, enrollment, subjectId) {
  return query(
    collection(db, collectionName),
    where('classId', '==', enrollment.classId),
    where('subjectId', '==', subjectId),
    where('studentId', '==', enrollment.studentId),
    where('academicYearId', '==', enrollment.academicYearId),
    where('studentUserId', '==', enrollment.studentUserId),
  )
}

export async function loadTeacherHistory(db, studentId, enrollments, assignments) {
  const eligibleEnrollments = enrollments.filter(enrollment =>
    enrollment.studentId === studentId &&
    typeof enrollment.classId === 'string' &&
    typeof enrollment.academicYearId === 'string' &&
    enrollment.id === [studentId, enrollment.classId, enrollment.academicYearId].join('__') &&
    typeof enrollment.studentUserId === 'string' &&
    enrollment.status !== 'Withdrawn',
  )
  const scopes = eligibleEnrollments.flatMap(enrollment => {
    const subjects = new Set(assignments
      .filter(assignment => assignment.classId === enrollment.classId && assignment.subjectId)
      .map(assignment => assignment.subjectId))
    return [...subjects].map(subjectId => ({ enrollment, subjectId }))
  })
  const results = await Promise.all(scopes.map(async ({ enrollment, subjectId }) => {
    const [marks, attendance] = await Promise.all([
      getDocs(queryEnrollmentRecords(db, 'marks', enrollment, subjectId)),
      getDocs(queryEnrollmentRecords(db, 'attendance', enrollment, subjectId)),
    ])
    return { marks: marks.docs, attendance: attendance.docs }
  }))
  return {
    marks: results.flatMap(result => result.marks.map(item => ({ id: item.id, ...item.data() }))),
    attendance: results.flatMap(result => result.attendance.map(item => ({ id: item.id, ...item.data() }))),
  }
}
