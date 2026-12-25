import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, DataTableSkeleton, Search } from '@carbon/react';
import { DownloadIcon, showSnackbar, useDebounce } from '@openmrs/esm-framework';
import {
  CourseProgress,
  DataTableWrapper,
  EnrollmentTags,
  InlineNotification,
  pageSizes,
  ResultCount,
  SectionCard,
  TablePagination,
  useReportResultCount,
} from '../components';
import { fetchAllCourseStudents, useCourseStudents } from '../resources/analytics.resource';
import { type UserWithPerson } from '../types';
import { downloadCSV, toCSVDate } from '../utils/csv';
import { formatOptionalDate, formatPassed, formatScore, formatYesNo, getErrorMessage } from '../utils/helpers';
import StudentLink from './student-link.component';
import styles from './course-students.scss';

interface CourseStudentsProps {
  courseUuid: string;
  /** Names the exported file. */
  courseName: string;
  /** Shows the student's progress in every course. */
  onSelectStudent: (user: UserWithPerson) => void;
}

/** The students enrolled in a course and how far each of them is, so those who stopped can be found. */
const CourseStudents: React.FC<CourseStudentsProps> = ({ courseUuid, courseName, onSelectStudent }) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query);
  const [pageSize, setPageSize] = useState(pageSizes[0]);
  const [resultCount, setResultCount] = useState<number | null>(null);
  const title = t('students', 'Students');

  return (
    <SectionCard title={title} headerAction={<ExportStudentsButton courseUuid={courseUuid} courseName={courseName} />}>
      <Search
        closeButtonLabelText={t('clearSearchInput', 'Clear search input')}
        labelText={t('searchStudents', 'Search students')}
        placeholder={t('searchByNameOrUsername', 'Search by name or username')}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <ResultCount count={resultCount} />
      {/* A new course or search starts on the first page. */}
      <StudentsTable
        key={`${courseUuid}:${debouncedQuery}`}
        courseUuid={courseUuid}
        query={debouncedQuery}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
        onResultCount={setResultCount}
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
      downloadCSV(
        t('courseStudentsFileName', '{{course}} students', {
          course: courseName,
          interpolation: { escapeValue: false },
        }),
        [
          [
            t('name', 'Name'),
            t('username', 'Username'),
            t('progressPercent', 'Progress (%)'),
            t('enrolledDate', 'Enrolled date'),
            t('lastAccessed', 'Last accessed'),
            t('completedDate', 'Completed date'),
            t('scorePercent', 'Score (%)'),
            t('passed', 'Passed'),
            t('assigned', 'Assigned'),
            t('dueDate', 'Due date'),
            t('completedLate', 'Completed late'),
            t('certificateValidUntil', 'Certificate valid until'),
            t('certificateRevoked', 'Certificate revoked'),
          ],
          ...students.map((student) => [
            student.user.person?.display ?? '',
            student.user.display,
            Math.round(student.progressPercentage),
            toCSVDate(student.dateEnrolled),
            toCSVDate(student.dateLastAccessed),
            toCSVDate(student.dateCompleted),
            student.score ?? '',
            formatPassed(t, student.passed) ?? '',
            student.assigned ? t('yes', 'Yes') : t('no', 'No'),
            toCSVDate(student.dateDue),
            formatYesNo(t, student.completedLate),
            toCSVDate(student.dateExpires),
            formatYesNo(t, student.revoked),
          ]),
        ],
      );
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
  /** Gets the number of results once they are known, and null while they load or failed to. */
  onResultCount: (count: number | null) => void;
  title: string;
}

const StudentsTable: React.FC<StudentsTableProps> = ({
  courseUuid,
  query,
  pageSize,
  onPageSizeChange,
  onResultCount,
  title,
  onSelectStudent,
}) => {
  const { t } = useTranslation();
  const { students, totalCount, currentPage, goTo, isLoading, error } = useCourseStudents(courseUuid, query, pageSize);
  useReportResultCount(onResultCount, { totalCount, isLoading, isEmpty: students.length === 0, error });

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
    { key: 'progress', header: t('progress', 'Progress') },
    { key: 'score', header: t('score', 'Score') },
    { key: 'dateEnrolled', header: t('enrolledDate', 'Enrolled date') },
    { key: 'dateLastAccessed', header: t('lastAccessed', 'Last accessed') },
    { key: 'dateCompleted', header: t('completedDate', 'Completed date') },
  ];

  const rows = students.map((student) => ({
    id: student.uuid,
    // The username goes under the name rather than in a column of its own, and a failed course shows as a tag and in
    // the progress rather than in a Passed column, which leaves the dates room beside the side menu.
    name: (
      <span className={styles.student}>
        <StudentLink student={student.user} onSelect={onSelectStudent} />
        <span className={styles.username}>{student.user.display}</span>
        <EnrollmentTags enrollment={student} />
      </span>
    ),
    progress: <CourseProgress enrollment={student} />,
    score: formatScore(student.score),
    dateEnrolled: formatOptionalDate(student.dateEnrolled),
    dateLastAccessed: formatOptionalDate(student.dateLastAccessed),
    dateCompleted: formatOptionalDate(student.dateCompleted),
  }));

  return (
    <>
      <DataTableWrapper ariaLabel={title} rows={rows} headers={headers} />
      <TablePagination
        page={currentPage}
        pageSize={pageSize}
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
