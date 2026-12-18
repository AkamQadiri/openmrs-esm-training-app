export interface StudentRecord {
  username: string;
  givenName: string;
  familyName?: string;
  gender: string;
  password?: string;
}

export interface CheckedStudentRow {
  /** The student's row in the spreadsheet, counting the header as row 1. */
  row: number;
  student: StudentRecord;
  /** What stops the student from being created; empty when the row is ready. */
  errors: string[];
}

export interface StudentCreationResult {
  /** The student's row in the spreadsheet, counting the header as row 1. */
  row: number;
  student: StudentRecord;
  /** Why the student was not created; absent when they were. */
  error?: string;
}
