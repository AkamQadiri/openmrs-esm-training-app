import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, DataTableSkeleton, Search, Tag } from '@carbon/react';
import { EmptyCard, ErrorState, PageHeader, showSnackbar } from '@openmrs/esm-framework';
import { CoursesPictogram, DataTableWrapper, SectionCard } from '../components';
import { retireStudentMetadata, useStudentMetadata } from '../resources/student-metadata.resource';
import { showConfirmModal } from '../utils/confirm';
import { formatOptionalDate, getErrorMessage } from '../utils/helpers';
import styles from './student-metadata.scss';

/**
 * The concepts and forms students created in exercises, so that course managers can retire the practice ones that
 * would otherwise show up in the concept dictionary and the form list.
 */
const StudentMetadataPage: React.FC = () => {
  const { t } = useTranslation();
  const { metadata, isLoading, error, mutate } = useStudentMetadata();
  const [query, setQuery] = useState('');
  const title = t('studentConceptsAndForms', 'Student concepts and forms');

  const retire = (uuid: string, name: string) =>
    showConfirmModal({
      title: t('retireMetadataQuestion', 'Retire {{name}}?', { name, interpolation: { escapeValue: false } }),
      explanation: t(
        'retireMetadataExplanation',
        'It no longer shows up when concepts or forms are chosen. Data already recorded with it stays, and an administrator can unretire it.',
      ),
      confirmLabel: t('retire', 'Retire'),
      onConfirm: async () => {
        try {
          await retireStudentMetadata(uuid);
          showSnackbar({ kind: 'success', isLowContrast: true, title: t('retired', 'Retired') });
          mutate();
        } catch (retireError) {
          showSnackbar({
            kind: 'error',
            title: t('metadataNotRetired', '{{name}} could not be retired', {
              name,
              interpolation: { escapeValue: false },
            }),
            subtitle: getErrorMessage(t, retireError),
          });
        }
      },
    });

  let content: React.ReactNode;
  if (isLoading) {
    content = <DataTableSkeleton role="progressbar" showHeader={false} showToolbar={false} />;
  } else if (error) {
    content = <ErrorState headerTitle={title} error={error} />;
  } else if (metadata.length === 0) {
    content = (
      <EmptyCard
        headerTitle={title}
        displayText={t('studentConceptsAndFormsLowercase', 'student concepts and forms')}
      />
    );
  } else {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const shown = metadata.filter((item) => {
      const text = [item.name, item.studentName, item.exerciseName, item.courseName].join(' ').toLowerCase();
      return words.every((word) => text.includes(word));
    });
    const headers = [
      { key: 'name', header: t('name', 'Name') },
      { key: 'type', header: t('type', 'Type') },
      { key: 'student', header: t('student', 'Student') },
      { key: 'exercise', header: t('exercise', 'Exercise') },
      { key: 'course', header: t('course', 'Course') },
      { key: 'dateSubmitted', header: t('submitted', 'Submitted') },
      { key: 'action', header: '' },
    ];
    const rows = shown.map((item) => ({
      id: item.uuid,
      name: item.name,
      type: item.type === 'CONCEPT' ? t('concept', 'Concept') : t('form', 'Form'),
      student: item.studentName,
      exercise: item.exerciseName,
      course: item.courseName,
      dateSubmitted: formatOptionalDate(item.dateSubmitted),
      action: item.retired ? (
        <Tag type="warm-gray" size="sm">
          {t('retired', 'Retired')}
        </Tag>
      ) : (
        <Button kind="ghost" size="sm" onClick={() => retire(item.uuid, item.name)}>
          {t('retire', 'Retire')}
        </Button>
      ),
    }));
    content = (
      <SectionCard title={title}>
        <p className={styles.description}>
          {t(
            'studentConceptsAndFormsDescription',
            'Concepts and forms that students named in their answers to concept and form exercises. Retire the practice ones so that they stay out of the concept dictionary and form lists.',
          )}
        </p>
        <Search
          labelText={t('searchStudentMetadata', 'Search by name, student, exercise or course')}
          placeholder={t('searchStudentMetadata', 'Search by name, student, exercise or course')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {rows.length > 0 ? (
          <DataTableWrapper ariaLabel={title} rows={rows} headers={headers} />
        ) : (
          <p className={styles.empty}>{t('noMatches', 'Nothing matches the search')}</p>
        )}
      </SectionCard>
    );
  }

  return (
    <article className={styles.container}>
      <PageHeader title={title} illustration={<CoursesPictogram />} />
      {content}
    </article>
  );
};

export default StudentMetadataPage;
