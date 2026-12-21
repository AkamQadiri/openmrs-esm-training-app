import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ContentSwitcher, InlineNotification, ProgressBar, Switch, Tag } from '@carbon/react';
import { DataTableWrapper, SectionCard } from '../components';
import { type CheckedStudentRow } from '../types';
import { getStudentCells, getStudentHeaders } from './student-columns';
import styles from './bulk-student-creation.scss';

type RowFilter = 'all' | 'needsFixes' | 'ready';

interface StudentReviewProps {
  fileName: string;
  rows: CheckedStudentRow[];
  /** How many students have been sent so far, including those that failed, or null before creation starts. */
  sentCount: number | null;
  onChooseAnotherFile: () => void;
  onCreate: () => void;
}

/** Shows every row of the file with what stops it from being created, and creates the rows that are ready. */
const StudentReview: React.FC<StudentReviewProps> = ({ fileName, rows, sentCount, onChooseAnotherFile, onCreate }) => {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<RowFilter>('all');
  const isCreating = sentCount !== null;
  const readyCount = rows.filter((row) => row.errors.length === 0).length;
  const needsFixesCount = rows.length - readyCount;

  const shownRows = rows.filter((row) => {
    const isReady = row.errors.length === 0;
    return filter === 'all' || (filter === 'ready' ? isReady : !isReady);
  });

  const headers = [...getStudentHeaders(t), { key: 'issues', header: t('issues', 'Issues') }];

  const tableRows = shownRows.map((row) => ({
    ...getStudentCells(row),
    status:
      row.errors.length === 0 ? (
        <Tag type="green" size="sm">
          {t('ready', 'Ready')}
        </Tag>
      ) : (
        <Tag type="red" size="sm">
          {t('needsFixes', 'Needs fixes')}
        </Tag>
      ),
    issues: row.errors.length > 0 ? row.errors.join('; ') : '-',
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
          title={t('someRowsReady', '{{ready}} of {{count}} rows are ready', {
            ready: readyCount,
            count: rows.length,
            defaultValue_one: '{{ready}} of {{count}} row is ready',
          })}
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
          aria-label={t('rowsToShow', 'Rows to show')}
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
          helperText={t('progressCount', '{{done}} of {{total}}', { done: sentCount, total: readyCount })}
          value={sentCount}
          max={readyCount}
        />
      ) : (
        readyCount > 0 && (
          <Button className={styles.createButton} kind="primary" onClick={onCreate}>
            {t('createStudents', 'Create {{count}} students', {
              count: readyCount,
              defaultValue_one: 'Create {{count}} student',
            })}
          </Button>
        )
      )}
    </SectionCard>
  );
};

export default StudentReview;
