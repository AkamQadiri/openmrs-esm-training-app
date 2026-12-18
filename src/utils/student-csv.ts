import { type CheckedStudentRow, type StudentRecord } from '../types';
import { parseCSV } from './csv-parser';

export interface ParsedStudentRow {
  /** The student's row in the spreadsheet. */
  row: number;
  student: StudentRecord;
}

/** What core's user validator accepts: 2 to 50 ASCII letters, digits, underscores, hyphens and periods. */
const usernamePattern = /^\w[\w.-]{1,49}$/;

/** The length of core's name columns. */
const maxNameLength = 50;

/** Reads student records from CSV text, accepting several spellings of each header. */
export function parseStudentCSV(text: string): ParsedStudentRow[] {
  const { headers, rows } = parseCSV(text);
  return rows.map(({ number, values: row }) => {
    const values: Record<string, string> = Object.fromEntries(headers.map((header, index) => [header, row[index]]));
    return {
      row: number,
      student: {
        username: values.username || '',
        givenName: values.givenname || values.given_name || values.firstname || values.first_name || '',
        familyName: values.familyname || values.family_name || values.lastname || values.last_name || '',
        gender: values.gender || '',
        password: values.password || '',
      },
    };
  });
}

/** Checks each row in file order. Usernames are compared ignoring case, as the database does. */
export function validateStudents(
  rows: ParsedStudentRow[],
  hasDefaultPassword: boolean,
  t: (key: string, defaultValue: string) => string,
): CheckedStudentRow[] {
  const usernames = new Set<string>();

  return rows.map(({ row, student }) => {
    const errors: string[] = [];
    const username = student.username?.trim() ?? '';

    if (!username) {
      errors.push(t('usernameRequired', 'Username is required'));
    } else if (!usernamePattern.test(username)) {
      errors.push(
        t(
          'usernameInvalid',
          'Username must be 2 to 50 letters (a to z), digits, underscores, hyphens or periods, starting with a letter, digit or underscore',
        ),
      );
    } else if (usernames.has(username.toLowerCase())) {
      errors.push(t('usernameRepeated', 'An earlier row has this username'));
    }
    usernames.add(username.toLowerCase());

    if (!student.givenName?.trim()) {
      errors.push(t('givenNameRequired', 'Given name is required'));
    } else if (student.givenName.trim().length > maxNameLength) {
      errors.push(t('givenNameTooLong', 'Given name is longer than 50 characters'));
    }

    if ((student.familyName?.trim().length ?? 0) > maxNameLength) {
      errors.push(t('familyNameTooLong', 'Family name is longer than 50 characters'));
    }

    if (!['M', 'F'].includes(student.gender?.toUpperCase())) {
      errors.push(t('genderMustBeMOrF', 'Gender must be M or F'));
    }

    if (!hasDefaultPassword && !student.password) {
      errors.push(t('passwordRequired', 'Password is required'));
    }

    return { row, student, errors };
  });
}
