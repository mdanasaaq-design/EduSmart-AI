export function enrollmentFields(student, year, courseClass, section) {
  return {
    studentId: student.id,
    studentUserId: student.userId || '',
    studentName: student.name,
    admissionNumber: student.admissionNumber,
    academicYearId: year.id,
    academicYearName: year.name,
    classId: courseClass.id,
    className: courseClass.name,
    sectionId: section.id,
    sectionName: section.name,
  }
}

export function currentEnrollmentFields(year, courseClass, section) {
  return {
    currentAcademicYearId: year.id,
    currentAcademicYearName: year.name,
    currentClassId: courseClass.id,
    currentClassName: courseClass.name,
    currentSectionId: section.id,
    currentSectionName: section.name,
  }
}

export function enrollmentDocumentId(studentId, classId, yearId) {
  return [studentId, classId, yearId].join('__')
}
