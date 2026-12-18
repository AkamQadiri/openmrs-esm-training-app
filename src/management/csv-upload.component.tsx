import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, FileUploaderDropContainer } from '@carbon/react';
import { DownloadIcon } from '@openmrs/esm-framework';
import { DataTableWrapper, SectionCard } from '../components';
import styles from './bulk-student-creation.scss';

/** The file's columns. Their names are not translated, since the file must use them as they are. */
const columns = ['username', 'givenName', 'familyName', 'gender', 'password'];

interface CsvUploadProps {
  defaultPassword: string;
  /** Gets no file when the one dropped was refused, such as a file without an extension. */
  onFileSelected: (file: File | undefined) => void;
}

/** Explains the file format and takes the file. */
const CsvUpload: React.FC<CsvUploadProps> = ({ defaultPassword, onFileSelected }) => {
  const { t } = useTranslation();
  const required = t('required', 'Required');
  const optional = t('optional', 'Optional');

  const rows = [
    { id: 'username', column: <code>username</code>, required, values: t('usernameColumn', 'Unique sign-in name') },
    { id: 'givenName', column: <code>givenName</code>, required, values: '' },
    { id: 'familyName', column: <code>familyName</code>, required: optional, values: '' },
    { id: 'gender', column: <code>gender</code>, required, values: t('genderColumn', 'M or F') },
    {
      id: 'password',
      column: <code>password</code>,
      required: defaultPassword ? optional : required,
      values: defaultPassword
        ? t('passwordColumnWithDefault', 'Defaults to {{password}}', {
            password: defaultPassword,
            interpolation: { escapeValue: false },
          })
        : '',
    },
  ];

  const headers = [
    { key: 'column', header: t('column', 'Column') },
    { key: 'required', header: t('requiredOrOptional', 'Required or optional') },
    { key: 'values', header: t('notes', 'Notes') },
  ];

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([columns.join(',') + '\n'], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'students.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <SectionCard
      title={t('uploadStudentFile', 'Upload a student file')}
      headerAction={
        <Button kind="ghost" size="sm" renderIcon={DownloadIcon} onClick={downloadTemplate}>
          {t('downloadTemplate', 'Download template')}
        </Button>
      }
      padded
    >
      <p className={styles.description}>
        {t(
          'studentFileDescription',
          'Each row of the CSV file becomes a student account. The first row names the columns.',
        )}
      </p>
      <DataTableWrapper ariaLabel={t('csvColumns', 'CSV columns')} rows={rows} headers={headers} />
      <FileUploaderDropContainer
        className={styles.dropZone}
        accept={['.csv']}
        labelText={t('dropCsvFile', 'Drag and drop a CSV file here or click to choose one')}
        onAddFiles={(_, { addedFiles }) => onFileSelected(addedFiles[0])}
      />
    </SectionCard>
  );
};

export default CsvUpload;
