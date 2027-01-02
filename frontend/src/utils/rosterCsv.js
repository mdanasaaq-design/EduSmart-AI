const maxRows = 100
const requiredHeaders = ['admission_number', 'name']
const allowedHeaders = [...requiredHeaders, 'email']
export const maxRosterBytes = 128 * 1024
export const rosterTemplate = 'admission_number,name,email\nPILOT-001,Sample Student,student@example.test\n'

function readCsv(text) {
  const records = []
  let fields = []
  let value = ''
  let mode = 'start'
  let line = 1
  let recordLine = 1

  function finishField() {
    fields.push(value.trim())
    value = ''
    mode = 'start'
  }

  function finishRecord() {
    finishField()
    if (fields.length > 1 || fields.some(Boolean)) records.push({ line: recordLine, fields })
    fields = []
  }

  const input = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index]
    if (mode === 'quoted') {
      if (character === '"' && input[index + 1] === '"') {
        value += '"'
        index += 1
      } else if (character === '"') {
        mode = 'closed'
      } else {
        value += character
        if (character === '\n') line += 1
      }
    } else if (character === ',') {
      finishField()
    } else if (character === '\n') {
      finishRecord()
      line += 1
      recordLine = line
    } else if (character === '"' && mode === 'start') {
      mode = 'quoted'
    } else if (character !== '"' && mode !== 'closed') {
      value += character
      mode = 'plain'
    } else {
      throw new Error(`Line ${line}: Check the CSV quotation marks.`)
    }
  }
  if (mode === 'quoted') throw new Error(`Line ${recordLine}: A quoted value was left open.`)
  finishRecord()
  return records
}

export function isRosterAdmissionNumber(value) {
  return /^[A-Z0-9][A-Z0-9._-]{0,63}$/.test(value)
}

export function parseRosterCsv(text) {
  const [header, ...records] = readCsv(text)
  if (!header) throw new Error('The CSV is empty.')
  const headers = header.fields.map(value => value.toLowerCase())
  if (new Set(headers).size !== headers.length ||
      !requiredHeaders.every(name => headers.includes(name)) ||
      !headers.every(name => allowedHeaders.includes(name))) {
    throw new Error('Use the admission_number and name columns. The email column is optional.')
  }
  if (!records.length || records.length > maxRows) throw new Error(`Include between 1 and ${maxRows} students per file.`)

  const rows = []
  const problems = []
  const seen = new Set()
  const admissionColumn = headers.indexOf('admission_number')
  const nameColumn = headers.indexOf('name')
  const emailColumn = headers.indexOf('email')
  for (const { fields, line } of records) {
    if (fields.length !== headers.length) {
      problems.push(`Line ${line}: The number of columns does not match the header.`)
      continue
    }
    const admissionNumber = fields[admissionColumn].toUpperCase()
    const name = fields[nameColumn]
    const email = fields[emailColumn] ?? ''
    if (!isRosterAdmissionNumber(admissionNumber)) {
      problems.push(`Line ${line}: Use 1–64 letters, digits, periods, underscores or hyphens for the admission number, starting with a letter or digit.`)
    } else if (seen.has(admissionNumber)) {
      problems.push(`Line ${line}: This admission number occurs more than once.`)
    }
    seen.add(admissionNumber)
    if (!name || name.length > 160 || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(name)) {
      problems.push(`Line ${line}: Enter a name of up to 160 characters on one line.`)
    }
    if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      problems.push(`Line ${line}: Enter an email address or leave it blank.`)
    }
    rows.push({ line, admissionNumber, name, email })
  }
  return { rows, problems }
}
