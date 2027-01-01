import { doc, runTransaction } from 'firebase/firestore'

export async function updateDemoData(db, documents, action) {
  if (db.app.options.projectId !== 'demo-edusmart-ai') {
    throw new Error('Synthetic data tools require the local demo emulator project.')
  }
  if (action !== 'seed' && action !== 'remove') throw new Error('Unknown demo data action.')

  return runTransaction(db, async transaction => {
    const refs = documents.map(item => doc(db, item.collection, item.id))
    const snapshots = await Promise.all(refs.map(ref => transaction.get(ref)))
    let changed = 0
    if (action === 'seed') {
      const conflict = snapshots.find(snapshot => snapshot.exists() && snapshot.get('demoData') !== true)
      if (conflict) throw new Error('Safety stop: ' + conflict.ref.path + ' is not tagged as demo data.')
      snapshots.forEach((snapshot, index) => {
        if (snapshot.exists()) return
        transaction.set(refs[index], documents[index].data)
        changed += 1
      })
    } else {
      snapshots.forEach((snapshot, index) => {
        if (!snapshot.exists() || snapshot.get('demoData') !== true) return
        transaction.delete(refs[index])
        changed += 1
      })
    }
    return changed
  })
}
