import { collection, doc, getDocsFromServer, query, runTransaction, serverTimestamp, where } from 'firebase/firestore'

function records(snapshot) {
  return snapshot.docs.map(item => ({ ...item.data(), id: item.id }))
}

function gradeScope(mark, enrollment) {
  return mark.studentId === enrollment.studentId && mark.studentUserId === enrollment.studentUserId &&
    mark.classId === enrollment.classId && mark.academicYearId === enrollment.academicYearId &&
    (mark.sectionId ?? '') === (enrollment.sectionId ?? '') && Boolean(mark.subjectId) &&
    typeof mark.value === 'number' && Number.isFinite(mark.value) && mark.value >= 0 && mark.value <= 100
}

export async function resultEnrollments(db, user) {
  const enrollments = collection(db, 'enrollments')
  const reference = user.role === 'admin' ? enrollments : query(enrollments, where('studentUserId', '==', user.uid))
  return records(await getDocsFromServer(reference))
    .filter(item => item.studentUserId && item.id === [item.studentId, item.classId, item.academicYearId].join('__'))
    .sort((a, b) => (a.studentName ?? a.id).localeCompare(b.studentName ?? b.id))
}

export function resultVersions(db, enrollmentId) {
  return getDocsFromServer(collection(db, 'publishedResults', enrollmentId, 'versions'))
    .then(snapshot => records(snapshot).sort((a, b) => b.revision - a.revision))
}

export async function availableGrades(db, enrollment) {
  const reference = query(collection(db, 'marks'), where('studentId', '==', enrollment.studentId),
    where('classId', '==', enrollment.classId), where('academicYearId', '==', enrollment.academicYearId))
  return records(await getDocsFromServer(reference)).filter(mark => gradeScope(mark, enrollment))
    .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0) || a.id.localeCompare(b.id))
}

export function releaseResult(db, enrollmentId, selected, expectedRevision, publisher, reason) {
  if (!selected.length || selected.length > 40) throw new Error('Choose between 1 and 40 subject results.')
  const note = reason.trim()
  if (note.length > 500 || (expectedRevision > 0 && !note)) throw new Error('Enter a correction reason of up to 500 characters.')
  const root = doc(db, 'publishedResults', enrollmentId)
  return runTransaction(db, async tx => {
    const [head, enrollmentSnapshot, ...gradeSnapshots] = await Promise.all([
      tx.get(root), tx.get(doc(db, 'enrollments', enrollmentId)), ...selected.map(mark => tx.get(doc(db, 'marks', mark.id))),
    ])
    const enrollment = enrollmentSnapshot.data()
    if (!enrollment?.studentUserId || !['Active', 'Completed'].includes(enrollment.status)) {
      throw new Error('Select a linked enrollment that is active or completed.')
    }
    if (![enrollment.studentName, enrollment.admissionNumber, enrollment.className, enrollment.academicYearName]
      .every(value => typeof value === 'string' && value.trim())) {
      throw new Error('This enrollment is missing learner or cohort details. Review it in Students & Enrollments before releasing results.')
    }
    const subjects = new Set()
    const marks = gradeSnapshots.map((snapshot, index) => {
      const mark = snapshot.data()
      if (!mark || !gradeScope(mark, enrollment) || mark.value !== selected[index].value ||
          mark.subjectName !== selected[index].subjectName || mark.subjectId !== selected[index].subjectId ||
          subjects.has(mark.subjectId)) {
        throw new Error('The selected marks changed or include duplicate subjects. Reload and review the results.')
      }
      subjects.add(mark.subjectId)
      return { sourceId: snapshot.id, subjectId: mark.subjectId, subject: mark.subjectName || mark.subjectId, grade: mark.value }
    }).sort((a, b) => a.subjectId.localeCompare(b.subjectId))
    const revision = head.data()?.revision ?? 0
    if (revision !== expectedRevision) throw new Error('A newer result was released. Reload the learner before publishing.')
    if (JSON.stringify(head.data()?.marks?.map(item => [item.sourceId, item.subjectId, item.subject, item.grade])) ===
        JSON.stringify(marks.map(item => [item.sourceId, item.subjectId, item.subject, item.grade]))) {
      throw new Error('These marks already match the latest released result.')
    }
    const release = {
      revision: revision + 1, marks, publishedBy: publisher, publishedAt: serverTimestamp(),
      studentName: enrollment.studentName, admissionNumber: enrollment.admissionNumber,
      className: enrollment.className, academicYearName: enrollment.academicYearName,
      reason: note,
    }
    tx.set(root, { revision: release.revision, marks })
    tx.set(doc(root, 'versions', String(release.revision)), release)
  })
}
