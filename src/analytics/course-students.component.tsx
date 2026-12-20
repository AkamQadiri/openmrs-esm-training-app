import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DataTableSkeleton, InlineNotification, Pagination, Search } from '@carbon/react';
import { isDesktop, useDebounce, useLayoutType } from '@openmrs/esm-framework';
import { CourseProgress, DataTableWrapper, SectionCard } from '../components';
import { useCourseStudents } from '../resources/analytics.resource';
import { type User } from '../types';
import { formatOptionalDate, getErrorMessage } from '../utils/helpers';
import StudentLink from './student-link.component';
import styles from './course-students.scss';

const pageSizes = [10, 25, 50];

interface CourseStudentsProps {
  courseUuid: string;
  /** Shows the student's progress in every course. */
  onSelectStudent: (user: User) => void;
}

/** The students enrolled in a course and how far each of them is, so those who stopped can be found. */
const CourseStudents: React.FC<CourseStudentsProps> = ({ courseUuid, onSelectStudent }) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query);
  const [pageSize, setPageSize] = useState(pageSizes[0]);
  const title = t('students', 'Students');

  return (
    <SectionCard title={title}>
      <Search
        labelText={t('searchStudents', 'Search students')}
        placeholder={t('searchByNameOrUsername', 'Search by name or username')}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {/* A new course or search starts on the first page. */}
      <StudentsTable
        key={`${courseUuid}:${debouncedQuery}`}
        courseUuid={courseUuid}
        query={debouncedQuery}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
        title={title}
        onSelectStudent={onSelectStudent}
      />
    </SectionCard>
  );
};

interface StudentsTableProps extends CourseStudentsProps {
  query: string;
  pageSize: number;
  onPageSizeChange: (pageSize: number) => void;
  title: string;
}

const StudentsTable: React.FC<StudentsTableProps> = ({
  courseUuid,
  query,
  pageSize,
  onPageSizeChange,
  title,
  onSelectStudent,
}) => {
  const { t } = useTranslation();
  const layout = useLayoutType();
  const { students, totalCount, currentPage, goTo, isLoading, error } = useCourseStudents(courseUuid, query, pageSize);

  // Another page keeps the table, and with it the focus on the pagination, until it arrives.
  if (isLoading && students.length === 0) {
    return <DataTableSkeleton role="progressbar" showHeader={false} showToolbar={false} />;
  }

  if (error) {
    return (
      <InlineNotification
        kind="error"
        lowContrast
        hideCloseButton
        title={t('errorLoadingStudents', 'The students could not be loaded')}
        subtitle={getErrorMessage(error, t('unknownError', 'An unknown error occurred'))}
      />
    );
  }

  // A page past the last one, after students left the course, keeps the pagination to go back.
  if (totalCount === 0) {
    return (
      <p className={styles.empty}>
        {query.trim()
          ? t('noStudentsMatch', 'No students match the search')
          : t('noStudentsEnrolled', 'No students are enrolled in this course')}
      </p>
    );
  }

  const headers = [
    { key: 'name', header: t('student', 'Student') },
    { key: 'username', header: t('username', 'Username') },
    { key: 'progress', header: t('progress', 'Progress') },
    { key: 'dateEnrolled', header: t('enrolledDate', 'Enrolled date') },
    { key: 'dateLastAccessed', header: t('lastAccessed', 'Last accessed') },
    { key: 'dateCompleted', header: t('completedDate', 'Completed date') },
  ];

  const rows = students.map((student) => ({
    id: student.uuid,
    name: <StudentLink student={student.user} onSelect={onSelectStudent} />,
    username: student.user.display,
    progress: <CourseProgress enrollment={student} />,
    dateEnrolled: formatOptionalDate(student.dateEnrolled),
    dateLastAccessed: formatOptionalDate(student.dateLastAccessed),
    dateCompleted: formatOptionalDate(student.dateCompleted),
  }));

  return (
    <>
      <DataTableWrapper ariaLabel={title} rows={rows} headers={headers} />
      <Pagination
        size={isDesktop(layout) ? 'sm' : 'lg'}
        forwardText={t('nextPage', 'Next page')}
        backwardText={t('previousPage', 'Previous page')}
        itemsPerPageText={t('itemsPerPage', 'Items per page:')}
        itemRangeText={(min, max, total) =>
          t('paginationItemRange', '{{min}}–{{max}} of {{count}} items', { min, max, count: total })
        }
        pageRangeText={(_, total) => t('paginationPageRange', 'of {{count}} pages', { count: total })}
        page={currentPage}
        pageSize={pageSize}
        pageSizes={pageSizes}
        totalItems={totalCount}
        onChange={(change) => {
          onPageSizeChange(change.pageSize);
          goTo(change.page);
        }}
      />
    </>
  );
};

export default CourseStudents;
