import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeader, showSnackbar, useConfig } from '@openmrs/esm-framework';
import { AddStudentsPictogram } from '../components';
import { type Config } from '../config-schema';
import { createStudent } from '../resources/user.resource';
import { type CheckedStudentRow, type StudentCreationResult } from '../types';
import { decodeCSV } from '../utils/csv-parser';
import { getErrorMessage } from '../utils/helpers';
import { parseStudentCSV, validateStudents } from '../utils/student-csv';
import CreationResults from './creation-results.component';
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
  const [createdCount, setCreatedCount] = useState<number | null>(null);
  const [results, setResults] = useState<StudentCreationResult[] | null>(null);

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

    const students = parseStudentCSV(decodeCSV(bytes));
    if (students.length === 0) {
      showSnackbar({
        title: t('emptyFile', 'Empty file'),
        subtitle: t('csvFileContainsNoRecords', 'The file has no student rows'),
        kind: 'warning',
      });
      return;
    }

    setFile({ name: selected.name, rows: validateStudents(students, Boolean(config.defaultStudentPassword), t) });
  };

  const createStudents = async () => {
    const readyRows = file.rows.filter((row) => row.errors.length === 0);
    const created: StudentCreationResult[] = [];
    setCreatedCount(0);
    for (const { row, student } of readyRows) {
      try {
        await createStudent(
          student,
          student.password || config.defaultStudentPassword,
          config.defaultStudentLocationUuid,
        );
        created.push({ row, student });
      } catch (error) {
        created.push({
          row,
          student,
          error: getErrorMessage(error, t('unexpectedError', 'An unexpected error occurred')),
        });
      }
      setCreatedCount(created.length);
    }
    setResults(created);
    setCreatedCount(null);
  };

  const startOver = () => {
    setFile(null);
    setResults(null);
  };

  return (
    <article className={styles.bulkCreationContainer}>
      <PageHeader title={t('bulkStudentCreation', 'Bulk student creation')} illustration={<AddStudentsPictogram />} />

      {!file && <CsvUpload defaultPassword={config.defaultStudentPassword} onFileSelected={readFile} />}

      {file && !results && (
        <StudentReview
          fileName={file.name}
          rows={file.rows}
          createdCount={createdCount}
          onChooseAnotherFile={startOver}
          onCreate={createStudents}
        />
      )}

      {file && results && <CreationResults fileName={file.name} results={results} onCreateMore={startOver} />}
    </article>
  );
};

export default BulkStudentCreation;
