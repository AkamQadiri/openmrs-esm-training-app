export interface StudentRecord {
  username: string;
  givenName: string;
  familyName?: string;
  gender: string;
  password?: string;
}

/** A student read from a row of the spreadsheet. */
export interface ParsedStudentRow {
  /** The student's row in the spreadsheet, counting the header as row 1. */
  row: number;
  student: StudentRecord;
}

export interface CheckedStudentRow extends ParsedStudentRow {
  /** What stops the student from being created; empty when the row is ready. */
  errors: string[];
}

export interface StudentCreationResult extends ParsedStudentRow {
  /** Why the student was not created; absent when they were. */
  error?: string;
  /** The password made for a created student whose row had none. */
  generatedPassword?: string;
}
