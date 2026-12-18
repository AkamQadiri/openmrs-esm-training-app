import React from 'react';
import { useTranslation } from 'react-i18next';
import { DataTableSkeleton } from '@carbon/react';
import { EmptyCard, ErrorState } from '@openmrs/esm-framework';
import { CourseProgress, DataTableWrapper, SectionCard } from '../components';
import { useCourseStudents } from '../resources/analytics.resource';
import { formatOptionalDate } from '../utils/helpers';

/** The students enrolled in a course and how far each of them is, so those who stopped can be found. */
const CourseStudents: React.FC<{ courseUuid: string }> = ({ courseUuid }) => {
  const { t } = useTranslation();
  const { students, isLoading, error } = useCourseStudents(courseUuid);
  const title = t('students', 'Students');

  if (isLoading) {
    return <DataTableSkeleton role="progressbar" showHeader={false} showToolbar={false} />;
  }

  if (error) {
    return <ErrorState headerTitle={title} error={error} />;
  }

  if (students.length === 0) {
    return <EmptyCard headerTitle={title} displayText={t('studentsLowercase', 'students')} />;
  }

  const headers = [
    { key: 'name', header: t('student', 'Student') },
    { key: 'username', header: t('username', 'Username') },
    { key: 'progress', header: t('progress', 'Progress') },
    { key: 'enrolledAt', header: t('enrolledDate', 'Enrolled date') },
    { key: 'lastAccessedAt', header: t('lastAccessed', 'Last accessed') },
    { key: 'completedAt', header: t('completedDate', 'Completed date') },
  ];

  const rows = students.map((student) => ({
    id: student.uuid,
    name: student.user.person.display,
    username: student.user.display,
    progress: <CourseProgress enrollment={student} />,
    enrolledAt: formatOptionalDate(student.enrolledAt),
    lastAccessedAt: formatOptionalDate(student.lastAccessedAt),
    completedAt: formatOptionalDate(student.completedAt),
  }));

  return (
    <SectionCard title={title}>
      <DataTableWrapper ariaLabel={title} rows={rows} headers={headers} />
    </SectionCard>
  );
};

export default CourseStudents;
