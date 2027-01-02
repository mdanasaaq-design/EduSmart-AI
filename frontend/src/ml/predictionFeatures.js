export const MAX_TRAINED_MISSED_ASSESSMENTS = 7

/**
 * Parse the explicit missed-assessment count accepted by the demo model.
 * The synthetic training data uses integer values from 0 through 7 inclusive.
 * Return null for empty or out-of-domain input rather than guessing a count.
 */
export function parseMissedAssessments(value) {
  if (value === '' || value === null || value === undefined) return null
  if (typeof value === 'string' && value.trim() === '') return null

  const count = Number(value)
  if (!Number.isInteger(count) || count < 0 || count > MAX_TRAINED_MISSED_ASSESSMENTS) {
    return null
  }
  return count
}

export function compareRecordTime(a, b) {
  return (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0)
    || (a.createdAt?.nanoseconds ?? 0) - (b.createdAt?.nanoseconds ?? 0)
}

export function findLatestInsight(predictions, recommendations) {
  const prediction = [...predictions].sort((a, b) => compareRecordTime(b, a) || b.id.localeCompare(a.id))[0]
  if (!prediction) return { prediction, recommendation: undefined }
  const recommendation = recommendations.find(item =>
    item.predictionId === prediction.id || item.id === prediction.id,
  ) ?? recommendations.find(item =>
    prediction.createdAt && item.createdAt && !prediction.modelVersion && !item.predictionId &&
    compareRecordTime(item, prediction) === 0 &&
    ['studentId', 'classId', 'academicYearId', 'subjectId', 'riskLevel'].every(field => item[field] === prediction[field]),
  )
  return { prediction, recommendation }
}

export function summarizeSavedPerformance(marks, attendance, scope) {
  const validRecords = records => records.filter(record =>
    record.studentId === scope.studentId &&
    record.studentUserId === scope.studentUserId &&
    record.classId === scope.classId &&
    record.academicYearId === scope.academicYearId &&
    record.subjectId === scope.subjectId &&
    Number.isFinite(record.value) && record.value >= 0 && record.value <= 100,
  )
  const savedMarks = validRecords(marks).sort(compareRecordTime)
  const savedAttendance = validRecords(attendance)
  const average = records => records.length
    ? Number((records.reduce((sum, record) => sum + record.value, 0) / records.length).toFixed(2))
    : null
  return {
    attendance: average(savedAttendance),
    averageMarks: average(savedMarks),
    recentTrend: savedMarks.length > 1 ? Number((savedMarks.at(-1).value - savedMarks[0].value).toFixed(2)) : 0,
  }
}
