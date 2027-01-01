import {
  collection, deleteDoc, doc, getDocsFromServer, query, runTransaction,
  serverTimestamp, where, writeBatch,
} from 'firebase/firestore'

export async function saveTeacherAssignment(db, teacher, subject, academicClass) {
  const teacherUserId = teacher.userId.trim()
  const assignmentId = [teacherUserId, subject.id, academicClass.id].join('__')
  const assignmentRef = doc(db, 'teacherAssignments', assignmentId)
  const accessRef = doc(db, 'teacherClassAccess', [teacherUserId, academicClass.id].join('__'))
  const classAccess = {
    teacherUserId,
    teacherId: teacher.id,
    teacherName: teacher.name,
    classId: academicClass.id,
    className: academicClass.name,
  }
  const batch = writeBatch(db)
  batch.set(assignmentRef, {
    ...classAccess,
    subjectId: subject.id,
    subjectName: subject.name,
    createdAt: serverTimestamp(),
  })
  batch.set(accessRef, { ...classAccess, updatedAt: serverTimestamp() })
  await batch.commit()
}

export async function removeTeacherAssignment(db, assignment) {
  const assignmentRef = doc(db, 'teacherAssignments', assignment.id)
  const { teacherUserId, classId } = assignment
  if (!teacherUserId || !classId) {
    await deleteDoc(assignmentRef)
    return
  }
  const accessRef = doc(db, 'teacherClassAccess', [teacherUserId, classId].join('__'))
  const classAssignments = query(
    collection(db, 'teacherAssignments'),
    where('teacherUserId', '==', teacherUserId),
    where('classId', '==', classId),
  )

  await runTransaction(db, async transaction => {
    // Every assignment change writes this document, so a concurrent change
    // invalidates this read and the transaction retries with a fresh query.
    await transaction.get(accessRef)
    const assignments = await getDocsFromServer(classAssignments)
    const remaining = assignments.docs.find(item =>
      item.id !== assignment.id &&
      item.id === [teacherUserId, item.get('subjectId'), classId].join('__'),
    )
    transaction.delete(assignmentRef)
    if (remaining) {
      transaction.set(accessRef, {
        teacherUserId,
        classId,
        teacherId: remaining.get('teacherId') ?? '',
        teacherName: remaining.get('teacherName') ?? '',
        className: remaining.get('className') ?? '',
        updatedAt: serverTimestamp(),
      })
    } else {
      transaction.delete(accessRef)
    }
  })
}
