import { useEffect, useState } from 'react'
import { collection, getDocs } from 'firebase/firestore'
import { ArrowLeft, BarChart3, Brain, Users, Sparkles, GraduationCap } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db } from '../firebase'

export default function Analytics({ onBack }) {
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.all(['students', 'teachers', 'predictions'].map(name => getDocs(collection(db, name))))
      .then(([students, teachers, predictions]) => {
        if (cancelled) return
        const rows = predictions.docs.map(item => item.data())
        const data = ['Low', 'Medium', 'High'].map(risk => ({
          risk, count: rows.filter(item => item.riskLevel === risk).length,
        }))
        const unclassified = predictions.size - data.reduce((sum, item) => sum + item.count, 0)
        setResult({ counts: { students: students.size, teachers: teachers.size, predictions: predictions.size }, data, unclassified })
      })
      .catch(err => { if (!cancelled) setError(err.message || 'Unable to load institute analytics.') })
    return () => { cancelled = true }
  }, [retry])

  return (
    <main className="analytics-shell min-h-screen bg-slate-950 text-white">
      <nav className="analytics-nav">
        <div className="analytics-brand"><span><BarChart3 size={20} /></span><div><strong>Institute analytics</strong><small>INSIGHTS & PERFORMANCE</small></div></div>
        <button onClick={onBack} className="analytics-back"><ArrowLeft size={16} /> Dashboard home</button>
      </nav>
      <section className="analytics-content">
        <div className="analytics-welcome"><div><span className="analytics-eyebrow"><Sparkles size={13} /> DATA-LED OVERVIEW</span><h1>See the bigger picture.</h1><p>A high-level view of your institute records and the academic risk signals saved so far.</p></div><div className="analytics-mark"><GraduationCap size={26} /><span>EDUSMART / INSIGHTS</span></div></div>
        {error && <div className="analytics-error"><p role="alert">{error}</p><button type="button" className="mt-2 underline" onClick={() => { setError(''); setRetry(count => count + 1) }}>Retry analytics</button></div>}
        {!error && !result && <p role="status" className="analytics-chart-loading">Loading institute analytics…</p>}
        {result && <>
        <div className="analytics-stats">
          <Card icon={<Users size={19} />} label="Students" value={result.counts.students} detail="Student profiles" />
          <Card icon={<GraduationCap size={19} />} label="Teachers" value={result.counts.teachers} detail="Teaching team" />
          <Card icon={<Brain size={19} />} label="AI predictions" value={result.counts.predictions} detail="Saved risk insights" />
        </div>
        <article className="analytics-chart-card">
          <div className="analytics-chart-heading"><div className="analytics-chart-icon"><BarChart3 size={19} /></div><div><h2>Risk distribution</h2><p>Count of saved predictions by risk level</p></div><span className="analytics-chart-badge">MODEL OUTPUT</span></div>
          {result.counts.predictions === 0
            ? <p className="mt-4 text-sm text-slate-400">Save a risk insight to see it in this report.</p>
            : <div className="analytics-chart" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={result.data} accessibilityLayer={false} margin={{ top: 12, right: 10, left: -16, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="risk" tick={{ fill: '#52665D', fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#52665D', fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Saved predictions" fill="#428475" radius={[7, 7, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>}
          <dl aria-label="Saved prediction counts by risk level" className="mt-4 grid grid-cols-3 gap-2 text-sm">
            {result.data.map(item => <div key={item.risk} className="rounded-lg border border-slate-700 p-3">
              <dt>{item.risk}</dt><dd className="font-semibold">{item.count}</dd>
            </div>)}
          </dl>
          {result.unclassified > 0 && <p className="mt-3 text-sm">{result.unclassified} saved predictions have no supported risk label.</p>}
          <div className="analytics-chart-note"><ShieldNote /> <span>Counts represent saved predictions. A student can have more than one. The model uses synthetic training data.</span></div>
        </article>
        </>}
        <footer className="analytics-footer"><span>EduSmart AI</span><span>Clearer data. More thoughtful support.</span></footer>
      </section>
    </main>
  )
}
function Card({ icon, label, value, detail }) {
  return <article className="analytics-stat-card"><div className="analytics-stat-top"><span className="analytics-stat-icon">{icon}</span><span>{label}</span></div><strong>{value}</strong><p>{detail}</p></article>
}
function ShieldNote() { return <span className="analytics-note-icon"><Brain size={16} /></span> }
