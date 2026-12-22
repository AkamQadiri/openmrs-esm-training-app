import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type TFunction } from 'i18next';
import { Button, Tag } from '@carbon/react';
import { DownloadIcon } from '@openmrs/esm-framework';
import { DataTableWrapper, InlineNotification, SectionCard } from '../components';
import { type StudentCreationResult } from '../types';
import { downloadCSV } from '../utils/csv';
import { confirmDiscard, type LeavePrompt, useUnsavedChangesPrompt } from '../utils/unsaved-changes';
import { getStudentCells, getStudentHeaders } from './student-columns';
import styles from './bulk-student-creation.scss';

interface CreationResultsProps {
  fileName: string;
  results: StudentCreationResult[];
  onCreateMore: () => void;
}

/** Shows which students were created and why the others were not. */
const CreationResults: React.FC<CreationResultsProps> = ({ fileName, results, onCreateMore }) => {
  const { t } = useTranslation();
  const failedCount = results.filter((result) => result.error).length;
  const createdCount = results.length - failedCount;

  const generated = results.filter((result) => result.generatedPassword);
  const hasGenerated = generated.length > 0;
  const [isDownloaded, setIsDownloaded] = useState(false);
  const leavePrompt = getPasswordsLeavePrompt(t);
  const setPasswordsNotDownloaded = useUnsavedChangesPrompt(leavePrompt);
  const passwordsAtRisk = hasGenerated && !isDownloaded;
  useEffect(() => {
    setPasswordsNotDownloaded(passwordsAtRisk);
  }, [passwordsAtRisk, setPasswordsNotDownloaded]);

  const createMore = async () => {
    if (!passwordsAtRisk || (await confirmDiscard(leavePrompt))) {
      onCreateMore();
    }
  };

  const headers = [
    ...getStudentHeaders(t),
    ...(hasGenerated ? [{ key: 'password', header: t('generatedPassword', 'Generated password') }] : []),
    { key: 'error', header: t('reason', 'Reason') },
  ];

  const rows = results.map((result) => ({
    ...getStudentCells(result),
    gender: result.student.gender.toUpperCase() || '-',
    status: result.error ? (
      <Tag type="red" size="sm">
        {t('failed', 'Failed')}
      </Tag>
    ) : (
      <Tag type="green" size="sm">
        {t('created', 'Created')}
      </Tag>
    ),
    password: result.generatedPassword || '-',
    error: result.error || '-',
  }));

  const downloadPasswords = () => {
    downloadCSV(`${fileName.replace(/\.csv$/i, '')}-passwords.csv`, [
      ['username', 'password'],
      ...generated.map(({ student, generatedPassword }) => [student.username, generatedPassword]),
    ]);
    setIsDownloaded(true);
  };

  const createdTitle = t('studentsCreated', '{{count}} students created', {
    count: createdCount,
    defaultValue_one: '{{count}} student created',
  });

  return (
    <SectionCard
      title={fileName}
      headerAction={
        <Button kind="ghost" size="sm" onClick={createMore}>
          {t('createMoreStudents', 'Create more students')}
        </Button>
      }
      padded
    >
      {failedCount === 0 ? (
        <InlineNotification kind="success" title={createdTitle} lowContrast hideCloseButton />
      ) : (
        <InlineNotification
          kind={createdCount > 0 ? 'warning' : 'error'}
          title={createdTitle}
          subtitle={t('studentsFailed', '{{count}} could not be created. The table shows why.', {
            count: failedCount,
          })}
          lowContrast
          hideCloseButton
        />
      )}

      {hasGenerated && (
        <>
          <InlineNotification
            kind="warning"
            title={t('savePasswords', 'Save the generated passwords')}
            subtitle={t(
              'passwordsShownOnce',
              'They are not shown again once you leave this page. Download them to give each student theirs.',
            )}
            lowContrast
            hideCloseButton
          />
          <Button
            className={styles.downloadButton}
            kind="tertiary"
            size="md"
            renderIcon={DownloadIcon}
            onClick={downloadPasswords}
          >
            {t('downloadPasswords', 'Download passwords')}
          </Button>
        </>
      )}

      <DataTableWrapper ariaLabel={fileName} rows={rows} headers={headers} />
    </SectionCard>
  );
};

/** What the dialog says when leaving would lose generated passwords. */
export function getPasswordsLeavePrompt(t: TFunction): LeavePrompt {
  return {
    title: t('leaveWithoutPasswords', 'Leave without the passwords?'),
    message: t('generatedPasswordsLost', 'The generated passwords are not shown again once you leave this page.'),
    stayLabel: t('stayOnPage', 'Stay on this page'),
    leaveLabel: t('leavePage', 'Leave page'),
  };
}

export default CreationResults;
