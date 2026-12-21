import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, FileUploaderDropContainer, InlineLoading } from '@carbon/react';
import { DownloadIcon } from '@openmrs/esm-framework';
import { DataTableWrapper, SectionCard } from '../components';
import { downloadCSV } from '../utils/csv';
import styles from './bulk-student-creation.scss';

/** The file's columns. Their names are not translated, since the file must use them as they are. */
const columns = ['username', 'givenName', 'familyName', 'gender', 'password'];

interface CsvUploadProps {
  /** Whether the usernames of the chosen file are being looked up on the server. */
  isChecking: boolean;
  /** Gets no file when the one dropped was refused, such as a file without an extension. */
  onFileSelected: (file: File | undefined) => void;
}

/** Explains the file format and takes the file. */
const CsvUpload: React.FC<CsvUploadProps> = ({ isChecking, onFileSelected }) => {
  const { t } = useTranslation();
  const required = t('requiredColumn', 'Required');
  const optional = t('optionalColumn', 'Optional');

  const rows = [
    { id: 'username', column: <code>username</code>, required, values: t('usernameColumn', 'Unique sign-in name') },
    { id: 'givenName', column: <code>givenName</code>, required, values: '' },
    { id: 'familyName', column: <code>familyName</code>, required: optional, values: '' },
    {
      id: 'gender',
      column: <code>gender</code>,
      required,
      values: t('genderValues', 'M (male), F (female), O (other) or U (unknown)'),
    },
    {
      id: 'password',
      column: <code>password</code>,
      required: optional,
      values: t(
        'passwordColumn',
        'At least 8 characters, with uppercase and lowercase letters and a digit. Left empty, a password is generated and shown once, after the students are created.',
      ),
    },
  ];

  const headers = [
    { key: 'column', header: t('column', 'Column') },
    { key: 'required', header: t('requiredOrOptional', 'Required or optional') },
    { key: 'values', header: t('notes', 'Notes') },
  ];

  return (
    <SectionCard
      title={t('uploadStudentFile', 'Upload a student file')}
      headerAction={
        <Button kind="ghost" size="sm" renderIcon={DownloadIcon} onClick={() => downloadCSV('students.csv', [columns])}>
          {t('downloadTemplate', 'Download template')}
        </Button>
      }
      padded
    >
      <p className={styles.description}>
        {t(
          'studentFileDescription',
          'Each row of the CSV file becomes a student account. The first row names the columns. Save the file as UTF-8, which Excel calls CSV UTF-8.',
        )}
      </p>
      <DataTableWrapper ariaLabel={t('csvColumns', 'CSV columns')} rows={rows} headers={headers} />
      {isChecking ? (
        <InlineLoading className={styles.dropZone} description={t('checkingUsernames', 'Checking the usernames...')} />
      ) : (
        <FileUploaderDropContainer
          className={styles.dropZone}
          accept={['.csv']}
          labelText={t('dropCsvFile', 'Drag and drop a CSV file here or click to choose one')}
          onAddFiles={(_, { addedFiles }) => onFileSelected(addedFiles[0])}
        />
      )}
    </SectionCard>
  );
};

export default CsvUpload;
