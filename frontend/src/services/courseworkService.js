import { addDoc, collection, doc, getDocFromServer, getDocsFromServer, runTransaction, serverTimestamp } from 'firebase/firestore'

function materialize(snapshot) {
  return { ...snapshot.data(), id: snapshot.id }
}

function taskRef(db, session, taskId) {
  return doc(db, 'classSessions', session.id, 'coursework', taskId)
}

export async function loadCoursework(db, session, staff) {
  const tasks = await getDocsFromServer(collection(db, 'classSessions', session.id, 'coursework'))
  return Promise.all(tasks.docs.map(async task => {
    const submissions = collection(task.ref, 'submissions')
    if (staff) {
      const snapshot = await getDocsFromServer(submissions)
      return { ...materialize(task), submissions: snapshot.docs.map(materialize) }
    }
    const snapshot = await getDocFromServer(doc(submissions, session.enrollmentId))
    return { ...materialize(task), submission: snapshot.data() ?? null }
  }))
}

function validated(value, limit, field) {
  const text = value.trim()
  if (!text || text.length > limit) throw new Error(`${field} must contain between 1 and ${limit} characters.`)
  return text
}

export function publishCoursework(db, session, title, instructions) {
  return addDoc(collection(db, 'classSessions', session.id, 'coursework'), {
    title: validated(title, 100, 'Title'),
    instructions: validated(instructions, 4000, 'Instructions'),
    createdAt: serverTimestamp(),
  })
}

export function submitCoursework(db, session, taskId, answer, expectedAnswer) {
  const text = validated(answer, 8000, 'Response')
  const reference = doc(taskRef(db, session, taskId), 'submissions', session.enrollmentId)
  return runTransaction(db, async tx => {
    const current = (await tx.get(reference)).data()
    if (current?.answer === text) return
    if (current?.feedback) throw new Error('Your teacher already reviewed this response.')
    if ((current?.answer ?? '') !== expectedAnswer) throw new Error('Your response has changed. Reload the assignment before resubmitting.')
    tx.set(reference, { answer: text, submittedAt: serverTimestamp() })
  })
}

export function returnFeedback(db, session, taskId, enrollmentId, feedback, expectedAnswer) {
  const text = validated(feedback, 4000, 'Feedback')
  const reference = doc(taskRef(db, session, taskId), 'submissions', enrollmentId)
  return runTransaction(db, async tx => {
    const current = (await tx.get(reference)).data()
    if (!current || current.answer !== expectedAnswer) throw new Error('The response has changed. Reload it before returning feedback.')
    if (current.feedback === text) return
    tx.update(reference, { feedback: text, reviewedAt: serverTimestamp() })
  })
}
