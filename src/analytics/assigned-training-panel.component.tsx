import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ComboBox, DataTableSkeleton, Layer, Search, Select, SelectItem, Tag } from '@carbon/react';
import { DownloadIcon, showSnackbar, useDebounce } from '@openmrs/esm-framework';
import {
  CourseProgress,
  DataTableWrapper,
  InlineNotification,
  pageSizes,
  SectionCard,
  TablePagination,
} from '../components';
import {
  type AssignedEnrollmentFilter,
  fetchAllAssignedEnrollments,
  useAssignedEnrollments,
} from '../resources/analytics.resource';
import { useAllCourses } from '../resources/course.resource';
import { useRoles } from '../resources/user.resource';
import { type Course, type EnrollmentStatus, type UserWithPerson } from '../types';
import { downloadCSV, toCSVDate, toCSVFileName } from '../utils/csv';
import {
  formatOptionalDate,
  formatPassed,
  formatScore,
  getEnrollmentStatus,
  getErrorMessage,
  translateListBox,
} from '../utils/helpers';
import StudentLink from './student-link.component';
import panelStyles from './analytics-panel.scss';
import styles from './assigned-training-panel.scss';

const statuses: Array<EnrollmentStatus> = ['OVERDUE', 'NOT_STARTED', 'IN_PROGRESS', 'NOT_PASSED', 'COMPLETED'];
const statusTagTypes: Record<EnrollmentStatus, 'red' | 'gray' | 'blue' | 'green'> = {
  OVERDUE: 'red',
  NOT_STARTED: 'gray',
  IN_PROGRESS: 'blue',
  NOT_PASSED: 'red',
  COMPLETED: 'green',
};

function useStatusLabels(): Record<EnrollmentStatus, string> {
  const { t } = useTranslation();
  return {
    OVERDUE: t('overdue', 'Overdue'),
    NOT_STARTED: t('notStarted', 'Not started'),
    IN_PROGRESS: t('inProgress', 'In progress'),
    NOT_PASSED: t('notPassed', 'Not passed'),
    COMPLETED: t('completed', 'Completed'),
  };
}

interface AssignedTrainingPanelProps {
  /** Shows the student's progress in every course. */
  onSelectStudent: (user: UserWithPerson) => void;
}

/**
 * The courses assigned to students across every open course, filtered by course, role and status, so that the
 * students who are behind on required training can be found and the list exported.
 */
const AssignedTrainingPanel: React.FC<AssignedTrainingPanelProps> = ({ onSelectStudent }) => {
  const { t } = useTranslation();
  const statusLabels = useStatusLabels();
  const { courses, error: coursesError } = useAllCourses();
  const { roles, error: rolesError } = useRoles();
  const [course, setCourse] = useState<Course | null>(null);
  const [role, setRole] = useState<{ uuid: string; display: string } | null>(null);
  const [status, setStatus] = useState<EnrollmentStatus | ''>('');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query);
  const [pageSize, setPageSize] = useState(pageSizes[0]);
  const filter: AssignedEnrollmentFilter = {
    courseUuid: course?.uuid,
    roleUuid: role?.uuid,
    status: status || undefined,
    query: debouncedQuery,
  };
  const title = t('assignedTraining', 'Assigned training');

  return (
    <div className={panelStyles.panel}>
      {/* The layer gives the fields the white background they need on the gray page. */}
      <Layer className={styles.filters}>
        <ComboBox<Course>
          translateWithId={translateListBox(t)}
          id="assigned-course"
          titleText={t('course', 'Course')}
          placeholder={t('allCourses', 'All courses')}
          items={courses.filter((item) => !item.retired)}
          invalid={Boolean(coursesError)}
          invalidText={coursesError && getErrorMessage(t, coursesError)}
          selectedItem={course}
          itemToString={(item) => item?.name ?? ''}
          onChange={({ selectedItem }) => setCourse(selectedItem ?? null)}
        />
        <ComboBox<{ uuid: string; display: string }>
          translateWithId={translateListBox(t)}
          id="assigned-role"
          titleText={t('role', 'Role')}
          placeholder={t('allRoles', 'All roles')}
          items={roles}
          invalid={Boolean(rolesError)}
          invalidText={rolesError && getErrorMessage(t, rolesError)}
          selectedItem={role}
          itemToString={(item) => item?.display ?? ''}
          onChange={({ selectedItem }) => setRole(selectedItem ?? null)}
        />
        <Select
          id="assigned-status"
          labelText={t('status', 'Status')}
          value={status}
          onChange={(event) => setStatus(event.target.value as EnrollmentStatus | '')}
        >
          <SelectItem value="" text={t('allStatuses', 'All statuses')} />
          {statuses.map((item) => (
            <SelectItem key={item} value={item} text={statusLabels[item]} />
          ))}
        </Select>
      </Layer>
      <SectionCard title={title} headerAction={<ExportButton filter={filter} />}>
        <Search
          closeButtonLabelText={t('clearSearchInput', 'Clear search input')}
          labelText={t('searchStudents', 'Search students')}
          placeholder={t('searchByNameOrUsername', 'Search by name or username')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {/* Another filter starts on the first page. */}
        <AssignedEnrollmentsTable
          key={JSON.stringify(filter)}
          filter={filter}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          title={title}
          onSelectStudent={onSelectStudent}
        />
      </SectionCard>
    </div>
  );
};

/** Saves every assigned enrollment that the filters keep as a CSV file. */
const ExportButton: React.FC<{ filter: AssignedEnrollmentFilter }> = ({ filter }) => {
  const { t } = useTranslation();
  const statusLabels = useStatusLabels();
  const [isExporting, setIsExporting] = useState(false);

  const exportEnrollments = async () => {
    setIsExporting(true);
    try {
      const enrollments = await fetchAllAssignedEnrollments(filter);
      downloadCSV(toCSVFileName(t('assignedTrainingFileName', 'Assigned training report')), [
        [
          t('name', 'Name'),
          t('username', 'Username'),
          t('course', 'Course'),
          t('status', 'Status'),
          t('progressPercent', 'Progress (%)'),
          t('dueDate', 'Due date'),
          t('completedDate', 'Completed date'),
          t('scorePercent', 'Score (%)'),
          t('passed', 'Passed'),
        ],
        ...enrollments.map((enrollment) => [
          enrollment.user.person?.display ?? '',
          enrollment.user.display,
          enrollment.course.display,
          statusLabels[getEnrollmentStatus(enrollment)],
          Math.round(enrollment.progressPercentage),
          toCSVDate(enrollment.dateDue),
          toCSVDate(enrollment.dateCompleted),
          enrollment.score ?? '',
          formatPassed(t, enrollment.passed) ?? '',
        ]),
      ]);
    } catch (error) {
      showSnackbar({
        kind: 'error',
        title: t('reportNotExported', 'The report could not be exported'),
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
      onClick={exportEnrollments}
      disabled={isExporting}
    >
      {t('exportCsv', 'Export CSV')}
    </Button>
  );
};

interface AssignedEnrollmentsTableProps extends AssignedTrainingPanelProps {
  filter: AssignedEnrollmentFilter;
  pageSize: number;
  onPageSizeChange: (pageSize: number) => void;
  title: string;
}

const AssignedEnrollmentsTable: React.FC<AssignedEnrollmentsTableProps> = ({
  filter,
  pageSize,
  onPageSizeChange,
  title,
  onSelectStudent,
}) => {
  const { t } = useTranslation();
  const statusLabels = useStatusLabels();
  const { enrollments, totalCount, currentPage, goTo, isLoading, error } = useAssignedEnrollments(filter, pageSize);

  // Another page keeps the table, and with it the focus on the pagination, until it arrives.
  if (isLoading && enrollments.length === 0) {
    return <DataTableSkeleton role="progressbar" showHeader={false} showToolbar={false} />;
  }
  if (error) {
    return (
      <InlineNotification
        kind="error"
        lowContrast
        hideCloseButton
        title={t('errorLoadingAssignedTraining', 'The assigned training could not be loaded')}
        subtitle={getErrorMessage(t, error)}
      />
    );
  }
  if (totalCount === 0) {
    return <p className={styles.empty}>{t('noAssignedTrainingMatches', 'No assigned courses match the filters')}</p>;
  }

  const headers = [
    { key: 'name', header: t('student', 'Student') },
    { key: 'course', header: t('course', 'Course') },
    { key: 'progress', header: t('progress', 'Progress') },
    { key: 'dateDue', header: t('dueDate', 'Due date') },
    { key: 'dateCompleted', header: t('completedDate', 'Completed date') },
    { key: 'score', header: t('score', 'Score') },
  ];
  const rows = enrollments.map((enrollment) => {
    const status = getEnrollmentStatus(enrollment);
    return {
      id: enrollment.uuid,
      // The username goes under the name and the status under the course rather than in columns of their own, and a
      // failed course shows in the status and the progress rather than in a Passed column, which leaves the dates room
      // for a line of their own beside the side menu.
      name: (
        <span className={styles.student}>
          <StudentLink student={enrollment.user} onSelect={onSelectStudent} />
          <span className={styles.username}>{enrollment.user.display}</span>
        </span>
      ),
      course: (
        <span className={styles.course}>
          <span dir="auto">{enrollment.course.display}</span>
          <Tag type={statusTagTypes[status]} size="sm">
            {statusLabels[status]}
          </Tag>
        </span>
      ),
      progress: <CourseProgress enrollment={enrollment} />,
      dateDue: <span className={styles.date}>{formatOptionalDate(enrollment.dateDue)}</span>,
      dateCompleted: <span className={styles.date}>{formatOptionalDate(enrollment.dateCompleted)}</span>,
      score: formatScore(enrollment.score),
    };
  });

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

export default AssignedTrainingPanel;
