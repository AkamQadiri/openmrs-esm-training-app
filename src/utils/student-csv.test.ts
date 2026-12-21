import { describe, expect, it } from 'vitest';
import { generatePassword, parseStudentCSV, validateStudents } from './student-csv';

const t = (key: string) => key;

describe('parseStudentCSV', () => {
  it('reads the semicolon-separated files Excel writes in locales with a decimal comma', () => {
    const csv = 'username;givenname;familyname;gender\njdoe;Jane;Doe;F';
    expect(parseStudentCSV(csv)[0].student).toMatchObject({ username: 'jdoe', givenName: 'Jane', familyName: 'Doe' });
  });

  it('maps the accepted header spellings to student fields', () => {
    const csv = 'Username,First_Name,Last_Name,Gender\njdoe,Jane,Doe,F\n';

    expect(parseStudentCSV(csv)).toEqual([
      { row: 2, student: { username: 'jdoe', givenName: 'Jane', familyName: 'Doe', gender: 'F', password: '' } },
    ]);
  });

  it('reads files with Windows line endings', () => {
    const csv = 'username,givenname,familyname,gender\r\njdoe,Jane,Doe,F\r\nasmith,Alex,Smith,M\r\n';

    expect(parseStudentCSV(csv).map(({ student }) => student.gender)).toEqual(['F', 'M']);
  });

  it('reads files saved by Excel with a byte order mark', () => {
    const csv = '\uFEFFusername,givenname,gender\njdoe,Jane,F\n';

    expect(parseStudentCSV(csv)[0].student.username).toBe('jdoe');
  });

  it('reads quoted values that contain commas and quotes', () => {
    const csv = 'username,givenname,familyname,gender\njdoe,"Jane, Q.","O""Brien",F\n';

    expect(parseStudentCSV(csv)[0].student).toMatchObject({
      givenName: 'Jane, Q.',
      familyName: 'O"Brien',
      gender: 'F',
    });
  });

  it('numbers each student by their spreadsheet row, counting empty rows', () => {
    const csv = '\nusername,givenname,gender\njdoe,Jane,F\n,,\n"asmith","Alex\nSmith",M\nbjones,Bo,M';

    expect(parseStudentCSV(csv).map(({ row }) => row)).toEqual([3, 5, 6]);
  });

  it('returns no students for a file with only a header', () => {
    expect(parseStudentCSV('username,givenname,gender')).toEqual([]);
  });
});

const ready = { givenName: 'Jane', familyName: 'Doe', gender: 'F', password: 'Secret12' };

describe('validateStudents', () => {
  it('checks every row and keeps its spreadsheet row', () => {
    const rows = [
      { row: 2, student: { ...ready, username: 'jdoe', gender: 'f', password: '' } },
      { row: 4, student: { ...ready, username: ' ', gender: 'X', password: '' } },
    ];

    expect(validateStudents(rows, t)).toEqual([
      { ...rows[0], errors: [] },
      { ...rows[1], errors: ['usernameRequired', 'genderInvalid'] },
    ]);
  });

  it('flags a name with question marks, which Excel writes for letters it cannot save outside UTF-8', () => {
    const rows = [{ row: 2, student: { ...ready, username: 'nino', givenName: '????', familyName: '?????' } }];

    expect(validateStudents(rows, t)[0].errors).toEqual(['nameHasQuestionMark']);
  });

  it('accepts the genders OpenMRS offers', () => {
    const rows = ['M', 'F', 'O', 'u'].map((gender, index) => ({
      row: index + 2,
      student: { ...ready, username: `student${index}`, gender },
    }));

    expect(validateStudents(rows, t).map((row) => row.errors)).toEqual([[], [], [], []]);
  });

  it('flags a password that the default OpenMRS password policy refuses, and accepts an empty one', () => {
    const students = [
      { username: 'short', password: 'Secret1' },
      { username: 'lower', password: 'secret12' },
      { username: 'upper', password: 'SECRET12' },
      { username: 'nodigit', password: 'SecretAb' },
      { username: 'Jdoe1234', password: 'Jdoe1234' },
      { username: 'strong', password: 'Secret12' },
      { username: 'empty', password: '' },
    ];
    const rows = students.map((student, index) => ({ row: index + 2, student: { ...ready, ...student } }));

    expect(validateStudents(rows, t).map((row) => row.errors)).toEqual([
      ...Array(4).fill(['passwordTooWeak']),
      ['passwordIsUsername'],
      [],
      [],
    ]);
  });

  it('flags a username that an earlier row already uses, whatever its case', () => {
    const rows = [
      { row: 2, student: { ...ready, username: 'jdoe' } },
      { row: 3, student: { ...ready, username: 'JDoe ' } },
    ];

    expect(validateStudents(rows, t).map((row) => row.errors)).toEqual([[], ['usernameRepeated']]);
  });

  it('flags usernames that OpenMRS refuses', () => {
    const usernames = [
      'j',
      'jean dupont',
      'élève',
      'j@school.org',
      '.jdoe',
      'a'.repeat(51),
      'j.doe-2_x',
      'a'.repeat(50),
    ];
    const rows = usernames.map((username, index) => ({ row: index + 2, student: { ...ready, username } }));

    expect(validateStudents(rows, t).map((row) => row.errors)).toEqual([...Array(6).fill(['usernameInvalid']), [], []]);
  });

  it('flags names longer than OpenMRS stores', () => {
    const rows = [
      { row: 2, student: { ...ready, username: 'jdoe', givenName: 'a'.repeat(51), familyName: 'b'.repeat(51) } },
    ];

    expect(validateStudents(rows, t)[0].errors).toEqual(['givenNameTooLong', 'familyNameTooLong']);
  });
});

describe('generatePassword', () => {
  it('makes different passwords that meet the default OpenMRS password policy', () => {
    const passwords = Array.from({ length: 50 }, generatePassword);

    expect(new Set(passwords).size).toBe(50);
    passwords.forEach((password) => expect(password).toMatch(/^(?=.*[A-Z])(?=.*[a-z])(?=.*\d).{12}$/));
  });
});
