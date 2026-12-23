import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeader, showSnackbar, useConfig } from '@openmrs/esm-framework';
import { AddStudentsPictogram, PageTitle } from '../components';
import { type Config } from '../config-schema';
import { createStudent, findTakenUsernames } from '../resources/user.resource';
import { type CheckedStudentRow, type StudentCreationResult } from '../types';
import { decodeCSV } from '../utils/csv';
import { getErrorMessage } from '../utils/helpers';
import { generatePassword, parseStudentCSV, validateStudents } from '../utils/student-csv';
import { useUnsavedChangesPrompt } from '../utils/unsaved-changes';
import CreationResults, { getPasswordsLeavePrompt } from './creation-results.component';
import CsvUpload from './csv-upload.component';
import StudentReview from './student-review.component';
import styles from './bulk-student-creation.scss';

interface StudentFile {
  name: string;
  rows: CheckedStudentRow[];
}

const BulkStudentCreation: React.FC = () => {
  const { t } = useTranslation();
  const config = useConfig<Config>();

  const [file, setFile] = useState<StudentFile | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [sentCount, setSentCount] = useState<number | null>(null);
  const [results, setResults] = useState<StudentCreationResult[] | null>(null);
  // The results guard the passwords once they show; until then, leaving loses those of the students created so far.
  const setCreatingWithPasswords = useUnsavedChangesPrompt(getPasswordsLeavePrompt(t));
  // Students created after the manager left would get passwords that nobody sees.
  const hasLeft = useRef(false);
  useEffect(() => {
    hasLeft.current = false;
    return () => {
      hasLeft.current = true;
    };
  }, []);

  const readFile = async (selected: File | undefined) => {
    if (!selected?.name.toLowerCase().endsWith('.csv')) {
      showSnackbar({
        title: t('invalidFileType', 'Invalid file type'),
        subtitle: t('chooseCsvFile', 'Choose a CSV file'),
        kind: 'error',
      });
      return;
    }

    let bytes: ArrayBuffer;
    try {
      bytes = await selected.arrayBuffer();
    } catch {
      showSnackbar({
        title: t('fileNotRead', 'The file could not be read'),
        subtitle: t('chooseFileAgain', 'Choose it again, or save it again and then choose it.'),
        kind: 'error',
      });
      return;
    }

    const text = decodeCSV(bytes);
    if (text === null) {
      showSnackbar({
        title: t('fileEncodingUnknown', 'The file is not saved as UTF-8'),
        subtitle: t('saveAsCsvUtf8', 'In Excel, save it as CSV UTF-8, then choose it again.'),
        kind: 'error',
      });
      return;
    }

    const students = parseStudentCSV(text);
    if (students.length === 0) {
      showSnackbar({
        title: t('emptyFile', 'Empty file'),
        subtitle: t('csvFileContainsNoRecords', 'The file has no student rows'),
        kind: 'warning',
      });
      return;
    }

    const rows = validateStudents(students, t);
    const usernames = rows.map(({ student }) => student.username.trim()).filter(Boolean);
    setIsChecking(true);
    try {
      const taken = await findTakenUsernames(usernames);
      for (const row of rows) {
        if (taken.has(row.student.username.trim().toLowerCase())) {
          row.errors.unshift(t('usernameTaken', 'A user with this username already exists'));
        }
      }
    } catch (error) {
      showSnackbar({
        title: t('usernamesNotChecked', 'The usernames could not be checked'),
        subtitle: getErrorMessage(t, error),
        kind: 'error',
      });
      return;
    } finally {
      setIsChecking(false);
    }
    setFile({ name: selected.name, rows });
  };

  const createStudents = async () => {
    const readyRows = file.rows.filter((row) => row.errors.length === 0);
    const sent: StudentCreationResult[] = [];
    setSentCount(0);
    setCreatingWithPasswords(readyRows.some(({ student }) => !student.password));
    for (const { row, student } of readyRows) {
      if (hasLeft.current) {
        return;
      }
      const generatedPassword = student.password ? undefined : generatePassword();
      try {
        await createStudent(student, student.password || generatedPassword, config.defaultStudentLocationUuid);
        sent.push({ row, student, generatedPassword });
      } catch (error) {
        sent.push({
          row,
          student,
          error: getErrorMessage(t, error),
        });
      }
      setSentCount(sent.length);
    }
    setCreatingWithPasswords(false);
    setResults(sent);
    setSentCount(null);
  };

  const startOver = () => {
    setFile(null);
    setResults(null);
  };

  return (
    <div className={styles.bulkCreationContainer}>
      <PageHeader
        title={<PageTitle>{t('bulkCreateStudents', 'Bulk create students')}</PageTitle>}
        illustration={<AddStudentsPictogram />}
      />

      {!file && <CsvUpload isChecking={isChecking} onFileSelected={readFile} />}

      {file && !results && (
        <StudentReview
          fileName={file.name}
          rows={file.rows}
          sentCount={sentCount}
          onChooseAnotherFile={startOver}
          onCreate={createStudents}
        />
      )}

      {file && results && <CreationResults fileName={file.name} results={results} onCreateMore={startOver} />}
    </div>
  );
};

export default BulkStudentCreation;
