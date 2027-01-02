import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseRosterCsv } from '../src/utils/rosterCsv.js'

test('accepts a UTF-8 BOM, CRLF, reordered headers and quoted commas', () => {
  const result = parseRosterCsv('\uFEFFemail,name,admission_number\r\n,"Jo ""JJ"", Jr.",st-001\r\n')
  assert.deepEqual(result, {
    problems: [],
    rows: [{ line: 2, name: 'Jo "JJ", Jr.', email: '', admissionNumber: 'ST-001' }],
  })
})

test('rejects invalid rows, duplicate IDs and excess or missing columns', () => {
  const result = parseRosterCsv('admission_number,name,email\na1,A,\nA1,B,bad\na2\n,,\n')
  assert.equal(result.problems.length, 5)
  assert.match(result.problems[0], /^Line 3:.*more than once/)
  assert.match(result.problems[2], /^Line 4:.*columns/)
})

test('rejects unsupported columns, an open quote and more than 100 rows', () => {
  assert.throws(() => parseRosterCsv('admission_number,name,role\n1,A,admin'), /columns/)
  assert.throws(() => parseRosterCsv('admission_number,name\n1,"A'), /left open/)
  const records = Array.from({ length: 101 }, (_, index) => `${index},Name`).join('\n')
  assert.throws(() => parseRosterCsv('admission_number,name\n' + records), /between 1 and 100/)
})
