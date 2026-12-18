import { type TFunction } from 'i18next';
import { type ParsedStudentRow } from '../types';

/** The columns that the tables of students to create and of students created share, before their last column. */
export function getStudentHeaders(t: TFunction) {
  return [
    { key: 'row', header: t('row', 'Row') },
    { key: 'status', header: t('status', 'Status') },
    { key: 'username', header: t('username', 'Username') },
    { key: 'givenName', header: t('givenName', 'Given name') },
    { key: 'familyName', header: t('familyName', 'Family name') },
    { key: 'gender', header: t('gender', 'Gender') },
  ];
}

/** The cells of the shared columns but the status, as the file has them, with a dash for an empty value. */
export function getStudentCells({ row, student }: ParsedStudentRow) {
  return {
    id: String(row),
    row,
    username: student.username || '-',
    givenName: student.givenName || '-',
    familyName: student.familyName || '-',
    gender: student.gender || '-',
  };
}
