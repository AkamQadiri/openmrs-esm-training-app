import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ContentSwitcher, InlineNotification, ProgressBar, Switch, Tag } from '@carbon/react';
import { DataTableWrapper, SectionCard } from '../components';
import { type CheckedStudentRow } from '../types';
import styles from './bulk-student-creation.scss';

type RowFilter = 'all' | 'needsFixes' | 'ready';

interface StudentReviewProps {
  fileName: string;
  rows: CheckedStudentRow[];
  /** How many students have been sent so far, or null before creation starts. */
  createdCount: number | null;
  onChooseAnotherFile: () => void;
  onCreate: () => void;
}

/** Shows every row of the file with what stops it from being created, and creates the rows that are ready. */
const StudentReview: React.FC<StudentReviewProps> = ({
  fileName,
  rows,
  createdCount,
  onChooseAnotherFile,
  onCreate,
}) => {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<RowFilter>('all');
  const isCreating = createdCount !== null;
  const readyCount = rows.filter((row) => row.errors.length === 0).length;
  const needsFixesCount = rows.length - readyCount;

  const shownRows = rows.filter((row) => {
    const isReady = row.errors.length === 0;
    return filter === 'all' || (filter === 'ready' ? isReady : !isReady);
  });

  const headers = [
    { key: 'row', header: t('row', 'Row') },
    { key: 'status', header: t('status', 'Status') },
    { key: 'username', header: t('username', 'Username') },
    { key: 'givenName', header: t('givenName', 'Given name') },
    { key: 'familyName', header: t('familyName', 'Family name') },
    { key: 'gender', header: t('gender', 'Gender') },
    { key: 'issues', header: t('issues', 'Issues') },
  ];

  const tableRows = shownRows.map(({ row, student, errors }) => ({
    id: String(row),
    row,
    status:
      errors.length === 0 ? (
        <Tag type="green" size="sm">
          {t('ready', 'Ready')}
        </Tag>
      ) : (
        <Tag type="red" size="sm">
          {t('needsFixes', 'Needs fixes')}
        </Tag>
      ),
    username: student.username || '-',
    givenName: student.givenName || '-',
    familyName: student.familyName || '-',
    gender: student.gender || '-',
    issues: errors.length > 0 ? errors.join('; ') : '-',
  }));

  const filters: Array<{ name: RowFilter; text: string }> = [
    { name: 'all', text: t('allRows', 'All ({{total}})', { total: rows.length }) },
    { name: 'needsFixes', text: t('needsFixesRows', 'Needs fixes ({{total}})', { total: needsFixesCount }) },
    { name: 'ready', text: t('readyRows', 'Ready ({{total}})', { total: readyCount }) },
  ];

  return (
    <SectionCard
      title={fileName}
      headerAction={
        <Button kind="ghost" size="sm" onClick={onChooseAnotherFile} disabled={isCreating}>
          {t('chooseAnotherFile', 'Choose another file')}
        </Button>
      }
      padded
    >
      {needsFixesCount === 0 ? (
        <InlineNotification
          kind="success"
          title={t('allRowsReady', 'All {{count}} rows are ready', {
            count: rows.length,
            defaultValue_one: 'The row is ready',
          })}
          lowContrast
          hideCloseButton
        />
      ) : (
        <InlineNotification
          kind={readyCount > 0 ? 'warning' : 'error'}
          title={t('someRowsReady', '{{ready}} of {{total}} rows are ready', { ready: readyCount, total: rows.length })}
          subtitle={
            readyCount > 0
              ? t(
                  'rowsWithIssuesSkipped',
                  'Rows that need fixes are skipped. Fix them in the file and upload it again.',
                )
              : t('fixFileAndUpload', 'Fix the file and upload it again.')
          }
          lowContrast
          hideCloseButton
        />
      )}

      {needsFixesCount > 0 && readyCount > 0 && (
        <ContentSwitcher
          className={styles.filter}
          size="sm"
          selectedIndex={filters.findIndex(({ name }) => name === filter)}
          onChange={({ name }) => setFilter(name as RowFilter)}
        >
          {filters.map(({ name, text }) => (
            <Switch key={name} name={name} text={text} />
          ))}
        </ContentSwitcher>
      )}

      <DataTableWrapper ariaLabel={fileName} rows={tableRows} headers={headers} />

      {isCreating ? (
        <ProgressBar
          label={t('creatingStudents', 'Creating students')}
          helperText={t('progressCount', '{{done}} of {{total}}', { done: createdCount, total: readyCount })}
          value={createdCount}
          max={readyCount}
        />
      ) : (
        readyCount > 0 && (
          <div className={styles.actions}>
            <Button kind="primary" onClick={onCreate}>
              {t('createStudents', 'Create {{count}} students', {
                count: readyCount,
                defaultValue_one: 'Create {{count}} student',
              })}
            </Button>
          </div>
        )
      )}
    </SectionCard>
  );
};

export default StudentReview;
