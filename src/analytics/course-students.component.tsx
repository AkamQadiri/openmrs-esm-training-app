import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, DataTableSkeleton, InlineNotification, Pagination, Search } from '@carbon/react';
import { DownloadIcon, isDesktop, showSnackbar, useDebounce, useLayoutType } from '@openmrs/esm-framework';
import { CourseProgress, DataTableWrapper, EnrollmentTags, SectionCard } from '../components';
import { fetchAllCourseStudents, useCourseStudents } from '../resources/analytics.resource';
import { type User } from '../types';
import { downloadCSV, toCSVDate, toCSVFileName } from '../utils/csv';
import { formatOptionalDate, formatPercentage, getErrorMessage } from '../utils/helpers';
import StudentLink from './student-link.component';
import styles from './course-students.scss';

const pageSizes = [10, 25, 50];

interface CourseStudentsProps {
  courseUuid: string;
  /** Names the exported file. */
  courseName: string;
  /** Shows the student's progress in every course. */
  onSelectStudent: (user: User) => void;
}

/** The students enrolled in a course and how far each of them is, so those who stopped can be found. */
const CourseStudents: React.FC<CourseStudentsProps> = ({ courseUuid, courseName, onSelectStudent }) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query);
  const [pageSize, setPageSize] = useState(pageSizes[0]);
  const title = t('students', 'Students');

  return (
    <SectionCard title={title} headerAction={<ExportStudentsButton courseUuid={courseUuid} courseName={courseName} />}>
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

/** Saves every student of the course and their progress as a CSV file, whatever the search shows. */
const ExportStudentsButton: React.FC<{ courseUuid: string; courseName: string }> = ({ courseUuid, courseName }) => {
  const { t } = useTranslation();
  const [isExporting, setIsExporting] = useState(false);

  const exportStudents = async () => {
    setIsExporting(true);
    try {
      const students = await fetchAllCourseStudents(courseUuid);
      downloadCSV(toCSVFileName(courseName, 'students'), [
        [
          t('name', 'Name'),
          t('username', 'Username'),
          t('progressPercent', 'Progress (%)'),
          t('enrolledDate', 'Enrolled date'),
          t('lastAccessed', 'Last accessed'),
          t('completedDate', 'Completed date'),
          t('scorePercent', 'Score (%)'),
          t('assigned', 'Assigned'),
          t('dueDate', 'Due date'),
        ],
        ...students.map((student) => [
          student.user.person?.display ?? '',
          student.user.display,
          Math.round(student.progressPercentage),
          toCSVDate(student.dateEnrolled),
          toCSVDate(student.dateLastAccessed),
          toCSVDate(student.dateCompleted),
          student.score ?? '',
          student.assigned ? t('yes', 'Yes') : t('no', 'No'),
          toCSVDate(student.dateDue),
        ]),
      ]);
    } catch (error) {
      showSnackbar({
        kind: 'error',
        title: t('studentsNotExported', 'The students could not be exported'),
        subtitle: getErrorMessage(t, error),
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Button
      kind="ghost"
      size="sm"
      renderIcon={(props) => <DownloadIcon size={16} {...props} />}
      onClick={exportStudents}
      disabled={isExporting}
    >
      {t('exportCsv', 'Export CSV')}
    </Button>
  );
};

interface StudentsTableProps extends Omit<CourseStudentsProps, 'courseName'> {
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
        subtitle={getErrorMessage(t, error)}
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
    { key: 'score', header: t('score', 'Score') },
    { key: 'dateEnrolled', header: t('enrolledDate', 'Enrolled date') },
    { key: 'dateLastAccessed', header: t('lastAccessed', 'Last accessed') },
    { key: 'dateCompleted', header: t('completedDate', 'Completed date') },
  ];

  const rows = students.map((student) => ({
    id: student.uuid,
    name: (
      <span className={styles.student}>
        <StudentLink student={student.user} onSelect={onSelectStudent} />
        <EnrollmentTags enrollment={student} />
      </span>
    ),
    username: student.user.display,
    progress: <CourseProgress enrollment={student} />,
    score: student.score != null ? formatPercentage(student.score) : '-',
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
