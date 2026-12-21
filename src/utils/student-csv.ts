import { type CheckedStudentRow, type ParsedStudentRow } from '../types';
import { parseCSV } from './csv';

/** What core's user validator accepts: 2 to 50 ASCII letters, digits, underscores, hyphens and periods. */
const usernamePattern = /^\w[\w.-]{1,49}$/;

/** The length of core's name columns. */
const maxNameLength = 50;

/** The genders the reference application offers: male, female, other and unknown. */
const genders = ['M', 'F', 'O', 'U'];

/** Whether the password meets core's default password policy. A server can set a stricter one. */
function meetsPasswordPolicy(password: string) {
  return password.length >= 8 && /[A-Z]/.test(password) && /[a-z]/.test(password) && /\d/.test(password);
}

/** Letters and digits that cannot be taken for one another, such as O and 0, since students may copy it from paper. */
const passwordCharacters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const generatedPasswordLength = 12;

/** Makes a random password that meets core's default password policy. */
export function generatePassword(): string {
  // Bytes from the largest multiple of the number of characters up are skipped, so every character is equally likely.
  const limit = 256 - (256 % passwordCharacters.length);
  for (;;) {
    const password = Array.from(crypto.getRandomValues(new Uint8Array(generatedPasswordLength * 2)))
      .filter((byte) => byte < limit)
      .slice(0, generatedPasswordLength)
      .map((byte) => passwordCharacters[byte % passwordCharacters.length])
      .join('');
    if (password.length === generatedPasswordLength && meetsPasswordPolicy(password)) {
      return password;
    }
  }
}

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
  t: (key: string, defaultValue: string) => string,
): CheckedStudentRow[] {
  const usernames = new Set<string>();

  return rows.map(({ row, student }) => {
    const errors: string[] = [];
    const username = student.username.trim();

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

    if (!student.givenName.trim()) {
      errors.push(t('givenNameRequired', 'Given name is required'));
    } else if (student.givenName.trim().length > maxNameLength) {
      errors.push(t('givenNameTooLong', 'Given name is longer than 50 characters'));
    }

    if ((student.familyName?.trim().length ?? 0) > maxNameLength) {
      errors.push(t('familyNameTooLong', 'Family name is longer than 50 characters'));
    }

    if (`${student.givenName}${student.familyName ?? ''}`.includes('?')) {
      errors.push(
        t(
          'nameHasQuestionMark',
          'The name has a question mark, which Excel writes for letters it cannot save. In Excel, save the file as CSV UTF-8.',
        ),
      );
    }

    if (!genders.includes(student.gender.toUpperCase())) {
      errors.push(t('genderInvalid', 'Gender must be M, F, O or U'));
    }

    // An empty password is generated when the student is created.
    if (student.password && student.password === username) {
      errors.push(t('passwordIsUsername', 'Password must not be the username'));
    } else if (student.password && !meetsPasswordPolicy(student.password)) {
      errors.push(
        t(
          'passwordTooWeak',
          'Password must be at least 8 characters, with uppercase and lowercase letters and a digit',
        ),
      );
    }

    return { row, student, errors };
  });
}
