import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MAX_TRAINED_MISSED_ASSESSMENTS, findLatestInsight, parseMissedAssessments, summarizeSavedPerformance } from '../src/ml/predictionFeatures.js'

test('missed-assessment input remains unset when no count is supplied', () => {
  assert.equal(parseMissedAssessments(''), null)
  assert.equal(parseMissedAssessments('   '), null)
  assert.equal(parseMissedAssessments(null), null)
  assert.equal(parseMissedAssessments(undefined), null)
})

test('missed-assessment input accepts integer values within the training domain', () => {
  assert.equal(parseMissedAssessments('0'), 0)
  assert.equal(parseMissedAssessments(0), 0)
  assert.equal(parseMissedAssessments('4'), 4)
  assert.equal(parseMissedAssessments(String(MAX_TRAINED_MISSED_ASSESSMENTS)), 7)
})

test('missed-assessment input rejects fractions, negatives and out-of-domain counts', () => {
  assert.equal(parseMissedAssessments('1.5'), null)
  assert.equal(parseMissedAssessments(-1), null)
  assert.equal(parseMissedAssessments('8'), null)
  assert.equal(parseMissedAssessments('not a number'), null)
})

test('prediction inputs include only saved grades for the selected student, year, class and subject', () => {
  const scope = { studentId: 's', studentUserId: 'uid', classId: 'c', academicYearId: 'year', subjectId: 'math' }
  const marks = [
    { ...scope, value: 84, createdAt: { seconds: 1, nanoseconds: 9 } },
    { ...scope, value: 70, createdAt: { seconds: 1, nanoseconds: 2 } },
    { ...scope, subjectId: 'physics', value: 10 },
    { ...scope, academicYearId: 'last-year', value: 10 },
    { ...scope, classId: 'other-class', value: 10 },
    { ...scope, studentUserId: 'old-uid', value: 10 },
    { ...scope, value: 101 },
  ]
  const attendance = [{ ...scope, value: 0 }, { ...scope, value: 80 }, { ...scope, studentId: 'other', value: 100 }]
  assert.deepEqual(summarizeSavedPerformance(marks, attendance, scope), {
    attendance: 40,
    averageMarks: 77,
    recentTrend: 14,
  })
  assert.equal(summarizeSavedPerformance([], [], scope).averageMarks, null)
})

test('latest insight uses timestamp precision and only displays its own recommendation', () => {
  const previous = { id: 'old', studentId: 's', createdAt: { seconds: 1, nanoseconds: 1 } }
  const current = { id: 'new', modelVersion: 'v1', studentId: 's', createdAt: { seconds: 1, nanoseconds: 2 } }
  const oldAdvice = { id: 'old', predictionId: 'old', studentId: 's' }
  const paired = { id: 'new', predictionId: 'new', studentId: 's' }
  assert.deepEqual(findLatestInsight([previous, current], [oldAdvice, paired]), { prediction: current, recommendation: paired })
  assert.deepEqual(findLatestInsight([previous, current], [oldAdvice]), { prediction: current, recommendation: undefined })
  const legacyAdvice = { ...previous, id: 'legacy-random-id' }
  assert.equal(findLatestInsight([previous], [legacyAdvice]).recommendation, legacyAdvice)
})
