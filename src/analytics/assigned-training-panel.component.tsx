import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, DataTableSkeleton, Layer, Search, Select, SelectItem, Tag } from '@carbon/react';
import { DownloadIcon, OpenmrsDatePicker, PenIcon, showSnackbar, useDebounce } from '@openmrs/esm-framework';
import {
  CompletionTags,
  CourseProgress,
  DataTableWrapper,
  InlineNotification,
  pageSizes,
  ResourceComboBox,
  ResultCount,
  SectionCard,
  StatisticsGrid,
  StatisticTile,
  TablePagination,
  useReportResultCount,
} from '../components';
import {
  type AssignedEnrollmentFilter,
  fetchAllAssignedEnrollments,
  useAssignedEnrollmentCounts,
  useAssignedEnrollments,
  useRevalidateAnalytics,
} from '../resources/analytics.resource';
import { useAllCourses } from '../resources/course.resource';
import { useAllLocations, useRoles } from '../resources/user.resource';
import { type Course, type EnrollmentStatus, type NamedResource, type UserWithPerson } from '../types';
import { downloadCSV, toCSVDate } from '../utils/csv';
import {
  formatOptionalDate,
  formatPassed,
  formatPercentage,
  formatScore,
  formatYesNo,
  getEnrollmentStatus,
  getErrorMessage,
  getPersonName,
  isOpen,
  toDateString,
} from '../utils/helpers';
import { openModal } from '../utils/modal';
import { useTrainingAccess } from '../utils/training-access';
import CourseComboBox from './course-combo-box.component';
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
 * The courses assigned to students across every course, retired ones too, filtered by course, role, location and status,
 * so that the students who are behind on required training can be found and the list exported.
 */
const AssignedTrainingPanel: React.FC<AssignedTrainingPanelProps> = ({ onSelectStudent }) => {
  const { t } = useTranslation();
  const statusLabels = useStatusLabels();
  const { courses, error: coursesError } = useAllCourses();
  const { roles, error: rolesError } = useRoles();
  const [course, setCourse] = useState<Course | null>(null);
  const [role, setRole] = useState<NamedResource | null>(null);
  const { locations, error: locationsError } = useAllLocations();
  const [location, setLocation] = useState<NamedResource | null>(null);
  const [status, setStatus] = useState<EnrollmentStatus | 'COMPLETED_LATE' | ''>('');
  const [completedFrom, setCompletedFrom] = useState<Date | null>(null);
  const [completedTo, setCompletedTo] = useState<Date | null>(null);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query);
  const [pageSize, setPageSize] = useState(pageSizes[0]);
  const [resultCount, setResultCount] = useState<number | null>(null);
  const filter: AssignedEnrollmentFilter = {
    courseUuid: course?.uuid,
    roleUuid: role?.uuid,
    locationUuid: location?.uuid,
    ...(status === 'COMPLETED_LATE' ? { completedLate: true } : { status: status || undefined }),
    query: debouncedQuery,
    completedFrom: completedFrom ? toDateString(completedFrom) : undefined,
    completedTo: completedTo ? toDateString(completedTo) : undefined,
  };
  const title = t('assignedTraining', 'Assigned training');

  return (
    <div className={panelStyles.panel}>
      {/* The layer gives the fields the white background they need on the gray page. */}
      <Layer className={styles.filters}>
        <CourseComboBox
          id="assigned-course"
          titleText={t('course', 'Course')}
          placeholder={t('allCourses', 'All courses')}
          // Retired courses and earlier revisions come last; their students can still finish them.
          courses={[...courses.filter(isOpen), ...courses.filter((item) => !isOpen(item))]}
          error={coursesError}
          value={course}
          onChange={setCourse}
        />
        <ResourceComboBox
          id="assigned-role"
          titleText={t('role', 'Role')}
          placeholder={t('allRoles', 'All roles')}
          items={roles}
          error={rolesError}
          value={role}
          onChange={setRole}
        />
        <ResourceComboBox
          id="assigned-location"
          titleText={t('location', 'Location')}
          placeholder={t('allLocations', 'All locations')}
          items={locations}
          error={locationsError}
          value={location}
          onChange={setLocation}
        />
        <Select
          id="assigned-status"
          labelText={t('status', 'Status')}
          value={status}
          onChange={(event) => setStatus(event.target.value as typeof status)}
        >
          <SelectItem value="" text={t('allStatuses', 'All statuses')} />
          {statuses.map((item) => (
            <SelectItem key={item} value={item} text={statusLabels[item]} />
          ))}
          <SelectItem value="COMPLETED_LATE" text={t('completedLate', 'Completed late')} />
        </Select>
        <OpenmrsDatePicker
          id="assigned-completed-from"
          labelText={t('completedFrom', 'Completed from')}
          maxDate={completedTo ?? new Date()}
          value={completedFrom}
          onChange={(date) => setCompletedFrom(date ?? null)}
        />
        <OpenmrsDatePicker
          id="assigned-completed-to"
          labelText={t('completedTo', 'Completed to')}
          minDate={completedFrom ?? undefined}
          maxDate={new Date()}
          value={completedTo}
          onChange={(date) => setCompletedTo(date ?? null)}
        />
      </Layer>
      <AssignedTrainingSummary filter={filter} />
      <SectionCard
        title={title}
        headerAction={
          <div className={styles.headerActions}>
            <ChangeDueDatesButton filter={filter} />
            <ExportButton filter={filter} />
          </div>
        }
      >
        <Search
          closeButtonLabelText={t('clearSearchInput', 'Clear search input')}
          labelText={t('searchStudents', 'Search students')}
          placeholder={t('searchByNameOrUsername', 'Search by name or username')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <ResultCount count={resultCount} />
        {/* Another filter starts on the first page. */}
        <AssignedEnrollmentsTable
          key={JSON.stringify(filter)}
          filter={filter}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          onResultCount={setResultCount}
          title={title}
          onSelectStudent={onSelectStudent}
        />
      </SectionCard>
    </div>
  );
};

/**
 * How many of the assigned courses that the filters keep are in each status, whichever status the table shows, so
 * that the share of staff who completed their required training can be reported. A course finished without the pass
 * mark is not passed rather than completed, as in the status filter. Days of completion keep only finished courses, so
 * the summary then counts only those.
 */
const AssignedTrainingSummary: React.FC<{ filter: AssignedEnrollmentFilter }> = ({ filter }) => {
  const { t } = useTranslation();
  const { counts } = useAssignedEnrollmentCounts(filter);
  if (!counts) {
    return null;
  }
  const total = statuses.reduce((sum, status) => sum + counts[status], 0);
  const completed = counts.COMPLETED;
  const completedLate = counts.completedLate > 0 && (
    <StatisticTile
      label={t('completedLateCount', 'Completed late')}
      value={counts.completedLate}
      detail={t('completedLateCountedTwice', 'Also counted as completed or not passed')}
    />
  );
  // Counts of students, which some languages label differently from a status.
  if (filter.completedFrom || filter.completedTo) {
    return (
      <StatisticsGrid>
        <StatisticTile label={t('completedCount', 'Completed')} value={completed} />
        {counts.NOT_PASSED > 0 && <StatisticTile label={t('notPassedCount', 'Not passed')} value={counts.NOT_PASSED} />}
        {completedLate}
      </StatisticsGrid>
    );
  }
  return (
    <StatisticsGrid>
      <StatisticTile label={t('assigned', 'Assigned')} value={total} />
      <StatisticTile
        label={t('completedCount', 'Completed')}
        value={completed}
        detail={
          total > 0
            ? t('completionRateDetail', '{{rate}} completion rate', {
                rate: formatPercentage((completed / total) * 100),
              })
            : undefined
        }
      />
      {counts.NOT_PASSED > 0 && <StatisticTile label={t('notPassedCount', 'Not passed')} value={counts.NOT_PASSED} />}
      {completedLate}
      <StatisticTile label={t('inProgressCount', 'In progress')} value={counts.IN_PROGRESS} />
      <StatisticTile label={t('notStartedCount', 'Not started')} value={counts.NOT_STARTED} />
      <StatisticTile
        label={t('overdueStudentCount', 'Overdue')}
        value={counts.OVERDUE}
        detail={t('overdueCountedOnce', 'Not counted as in progress or not started')}
      />
    </StatisticsGrid>
  );
};

/** Gives the assigned courses that the filters keep and that are not completed yet another due date. */
const ChangeDueDatesButton: React.FC<{ filter: AssignedEnrollmentFilter }> = ({ filter }) => {
  const { t } = useTranslation();
  const { canManageCourses } = useTrainingAccess();
  const revalidate = useRevalidateAnalytics();
  const [isLoading, setIsLoading] = useState(false);

  if (!canManageCourses) {
    return null;
  }

  const openDueDateModal = async () => {
    setIsLoading(true);
    try {
      const open = (await fetchAllAssignedEnrollments(filter)).filter((enrollment) => !enrollment.dateCompleted);
      if (open.length === 0) {
        showSnackbar({
          kind: 'info',
          isLowContrast: true,
          title: t('noOpenAssignments', 'Every assigned course that matches the filters is completed'),
        });
        return;
      }
      openModal('training-change-due-date-modal', {
        size: 'sm',
        enrollmentUuids: open.map((enrollment) => enrollment.uuid),
        onChange: revalidate,
      });
    } catch (error) {
      showSnackbar({
        kind: 'error',
        title: t('errorLoadingAssignedTraining', 'The assigned training could not be loaded'),
        subtitle: getErrorMessage(t, error),
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      kind="ghost"
      size="sm"
      renderIcon={(props) => <PenIcon size={16} {...props} />}
      onClick={openDueDateModal}
      disabled={isLoading}
    >
      {t('changeDueDates', 'Change due dates')}
    </Button>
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
      downloadCSV(t('assignedTrainingFileName', 'Assigned training report'), [
        [
          t('name', 'Name'),
          t('username', 'Username'),
          t('course', 'Course'),
          t('revision', 'Revision'),
          t('status', 'Status'),
          t('progressPercent', 'Progress (%)'),
          t('assignedDate', 'Assigned date'),
          t('assignedBy', 'Assigned by'),
          t('dueDate', 'Due date'),
          t('lastAccessed', 'Last accessed'),
          t('completedDate', 'Completed date'),
          t('completedLate', 'Completed late'),
          t('scorePercent', 'Score (%)'),
          t('passed', 'Passed'),
          t('certificateValidUntil', 'Certificate valid until'),
          t('certificateRevoked', 'Certificate revoked'),
        ],
        ...enrollments.map((enrollment) => [
          enrollment.user.person?.display ?? '',
          enrollment.user.display,
          enrollment.course.display,
          enrollment.course.revision,
          statusLabels[getEnrollmentStatus(enrollment)],
          Math.round(enrollment.progressPercentage),
          toCSVDate(enrollment.dateAssigned),
          getPersonName(enrollment.assignedBy),
          toCSVDate(enrollment.dateDue),
          toCSVDate(enrollment.dateLastAccessed),
          toCSVDate(enrollment.dateCompleted),
          formatYesNo(t, enrollment.completedLate),
          enrollment.score ?? '',
          formatPassed(t, enrollment.passed) ?? '',
          toCSVDate(enrollment.dateExpires),
          formatYesNo(t, enrollment.revoked),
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
  /** Gets the number of results once they are known, and null while they load or failed to. */
  onResultCount: (count: number | null) => void;
  title: string;
}

const AssignedEnrollmentsTable: React.FC<AssignedEnrollmentsTableProps> = ({
  filter,
  pageSize,
  onPageSizeChange,
  onResultCount,
  title,
  onSelectStudent,
}) => {
  const { t } = useTranslation();
  const statusLabels = useStatusLabels();
  const { enrollments, totalCount, currentPage, goTo, isLoading, error } = useAssignedEnrollments(filter, pageSize);
  useReportResultCount(onResultCount, { totalCount, isLoading, isEmpty: enrollments.length === 0, error });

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
    { key: 'dateAssigned', header: t('assigned', 'Assigned') },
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
          <CompletionTags enrollment={enrollment} />
        </span>
      ),
      progress: <CourseProgress enrollment={enrollment} />,
      dateAssigned: (
        <span className={styles.assigned}>
          <span className={styles.date}>{formatOptionalDate(enrollment.dateAssigned)}</span>
          <span className={styles.username}>{getPersonName(enrollment.assignedBy)}</span>
        </span>
      ),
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
