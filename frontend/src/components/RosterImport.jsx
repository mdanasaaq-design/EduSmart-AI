import { useRef, useState } from 'react'
import { db } from '../firebase'
import { importRoster } from '../services/rosterImportService'
import { maxRosterBytes, parseRosterCsv, rosterTemplate } from '../utils/rosterCsv'

const selectClass = 'block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-emerald-400'
const templateUrl = 'data:text/csv;charset=utf-8,' + encodeURIComponent(rosterTemplate)
const initialPlacement = { yearId: '', classId: '', sectionId: '' }

export default function RosterImport({ years, classes, sections, onImported }) {
  const [placement, setPlacement] = useState(initialPlacement)
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState(null)
  const running = useRef(false)

  async function loadFile(event) {
    const [file] = event.target.files
    setError('')
    setReceipt(null)
    setPreview(null)
    if (!file) return
    setBusy(true)
    try {
      if (file.size > maxRosterBytes) throw new Error('Choose a CSV under 128 KB.')
      setPreview(parseRosterCsv(await file.text()))
    } catch (failure) {
      setError(failure.message || 'Unable to read this CSV.')
    } finally {
      setBusy(false)
    }
  }

  async function submit(event) {
    event.preventDefault()
    if (running.current || busy || !preview?.rows.length || preview.problems.length ||
        !placement.yearId || !placement.classId || !placement.sectionId) return
    running.current = true
    setBusy(true)
    setError('')
    setReceipt(null)
    try {
      const result = await importRoster(db, preview.rows, placement)
      setReceipt(result)
      onImported()
    } catch (failure) {
      setError(failure.message || 'Unable to import the roster. Check the records before retrying.')
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  function changePlacement(value) {
    setReceipt(null)
    setError('')
    setPlacement(value)
  }

  return (
    <section aria-labelledby="roster-import-heading" className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="roster-import-heading" className="font-semibold text-white">Import a roster</h2>
        <a href={templateUrl} download="edusmart-roster.csv" className="text-sm font-medium text-emerald-300 underline underline-offset-4">
          Download CSV template
        </a>
      </div>
      <p id="roster-import-help" className="mt-2 text-sm text-slate-300">
        Preview up to 100 students for one class section. The import creates academic records. Use User Access separately to provision sign-in.
      </p>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-sm text-slate-300">
            <span>Import academic year</span>
            <select required className={selectClass} value={placement.yearId}
              onChange={event => changePlacement({ ...initialPlacement, yearId: event.target.value })}>
              <option value="">Select an active year</option>
              {years.filter(year => year.status === 'Active').map(year => <option key={year.id} value={year.id}>{year.name}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm text-slate-300">
            <span>Import class</span>
            <select required disabled={!placement.yearId} className={selectClass} value={placement.classId}
              onChange={event => changePlacement({ ...placement, classId: event.target.value, sectionId: '' })}>
              <option value="">Select a class</option>
              {classes.filter(item => item.academicYearId === placement.yearId)
                .map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm text-slate-300">
            <span>Import section</span>
            <select required disabled={!placement.classId} className={selectClass} value={placement.sectionId}
              onChange={event => changePlacement({ ...placement, sectionId: event.target.value })}>
              <option value="">Select a section</option>
              {sections.filter(item => item.classId === placement.classId)
                .map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm text-slate-300">
            <span>Roster CSV</span>
            <input type="file" accept=".csv,text/csv" onChange={loadFile}
              aria-describedby="roster-import-help" className={selectClass + ' file:mr-2 file:text-slate-950'} />
          </label>
        </fieldset>
        {preview?.problems.length > 0 && (
          <div role="alert" className="rounded-lg border border-red-500/40 p-3 text-sm text-red-200">
            <p className="font-medium">Correct these rows before importing.</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {preview.problems.map(problem => <li key={problem}>{problem}</li>)}
            </ul>
          </div>
        )}
        {preview && !preview.problems.length && (
          <div className="max-h-60 overflow-auto rounded-lg border border-slate-700">
            <table className="w-full text-left text-sm">
              <caption className="p-3 text-left text-slate-300">Preview · {preview.rows.length} student records</caption>
              <thead className="bg-slate-950 text-slate-300">
                <tr><th scope="col" className="p-2">Admission number</th><th scope="col" className="p-2">Name</th><th scope="col" className="p-2">Email</th></tr>
              </thead>
              <tbody>
                {preview.rows.map(row => (
                  <tr key={row.line} className="border-t border-slate-800">
                    <td className="p-2">{row.admissionNumber}</td><td className="p-2">{row.name}</td><td className="break-all p-2">{row.email || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <button type="submit" disabled={busy || !preview?.rows.length || Boolean(preview.problems.length) || !placement.sectionId}
          className="rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-50">
          {busy ? 'Working…' : 'Import roster'}
        </button>
        {error && <p role="alert" className="text-sm text-red-200">{error}</p>}
        {receipt && <p role="status" className="text-sm text-emerald-300">
          Imported {receipt.added}. Already enrolled {receipt.alreadyEnrolled}.
        </p>}
      </form>
    </section>
  )
}
