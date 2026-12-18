import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, InlineNotification, Tag } from '@carbon/react';
import { DataTableWrapper, SectionCard } from '../components';
import { type StudentCreationResult } from '../types';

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

  const headers = [
    { key: 'row', header: t('row', 'Row') },
    { key: 'status', header: t('status', 'Status') },
    { key: 'username', header: t('username', 'Username') },
    { key: 'givenName', header: t('givenName', 'Given name') },
    { key: 'familyName', header: t('familyName', 'Family name') },
    { key: 'gender', header: t('gender', 'Gender') },
    { key: 'error', header: t('reason', 'Reason') },
  ];

  const rows = results.map(({ row, student, error }) => ({
    id: String(row),
    row,
    status: error ? (
      <Tag type="red" size="sm">
        {t('failed', 'Failed')}
      </Tag>
    ) : (
      <Tag type="green" size="sm">
        {t('created', 'Created')}
      </Tag>
    ),
    username: student.username,
    givenName: student.givenName,
    familyName: student.familyName || '-',
    gender: student.gender.toUpperCase(),
    error: error || '-',
  }));

  const createdTitle = t('studentsCreated', '{{count}} students created', {
    count: createdCount,
    defaultValue_one: '{{count}} student created',
  });

  return (
    <SectionCard
      title={fileName}
      headerAction={
        <Button kind="ghost" size="sm" onClick={onCreateMore}>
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

      <DataTableWrapper ariaLabel={fileName} rows={rows} headers={headers} />
    </SectionCard>
  );
};

export default CreationResults;
