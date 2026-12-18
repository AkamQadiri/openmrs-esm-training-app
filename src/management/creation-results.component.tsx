import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, InlineNotification, Tag } from '@carbon/react';
import { DataTableWrapper, SectionCard } from '../components';
import { type StudentCreationResult } from '../types';
import { getStudentCells, getStudentHeaders } from './student-columns';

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

  const headers = [...getStudentHeaders(t), { key: 'error', header: t('reason', 'Reason') }];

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
    error: result.error || '-',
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
