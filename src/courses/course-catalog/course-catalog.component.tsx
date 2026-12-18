import React, { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ContentSwitcher, InlineLoading, Layer, Search, Switch } from '@carbon/react';
import {
  AddIcon,
  ErrorState,
  navigate,
  PageHeader,
  PageHeaderContent,
  useDebounce,
  useOnVisible,
  userHasAccess,
  useSession,
} from '@openmrs/esm-framework';
import { CoursesPictogram } from '../../components';
import { PRIVILEGE_MANAGE_COURSES } from '../../constants/privileges';
import { useCourses } from '../../resources/course.resource';
import { useEnrollments } from '../../resources/enrollment.resource';
import { type CourseEnrollment } from '../../types';
import CourseCard from './course-card.component';
import ImportCourseButton from './import-course-button.component';
import styles from './course-catalog.scss';

const progressFilters = ['all', 'inProgress', 'completed', 'notStarted'] as const;
type ProgressFilter = (typeof progressFilters)[number];

/** Managers also see the unpublished courses, which students do not. */
const statusFilters = ['all', 'published', 'unpublished'] as const;
type StatusFilter = (typeof statusFilters)[number];

function getProgress(enrollment: CourseEnrollment | undefined): ProgressFilter {
  if (!enrollment) {
    return 'notStarted';
  }
  return enrollment.dateCompleted != null ? 'completed' : 'inProgress';
}

const CourseCatalog: React.FC = () => {
  const { t } = useTranslation();
  const [courseFilter, setCourseFilter] = useState('');
  const [progressFilter, setProgressFilter] = useState<ProgressFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const canManageCourses = userHasAccess(PRIVILEGE_MANAGE_COURSES, useSession()?.user);
  const debouncedCourseFilter = useDebounce(courseFilter, 500);
  const {
    courses,
    isLoading: isLoadingCourses,
    error: coursesError,
    hasMore,
    loadMore,
    isValidating,
  } = useCourses(debouncedCourseFilter, !canManageCourses);
  const { enrollments, isLoading: isLoadingEnrollments, error: enrollmentsError } = useEnrollments();
  const title = t('courses', 'Courses');
  const error = coursesError ?? enrollmentsError;
  const findEnrollment = (courseUuid: string) =>
    enrollments.find((enrollment) => enrollment.course.uuid === courseUuid);
  const shownCourses = courses.filter(
    (course) =>
      (progressFilter === 'all' || getProgress(findEnrollment(course.uuid)) === progressFilter) &&
      (statusFilter === 'all' || course.published === (statusFilter === 'published')),
  );

  // The observer reports a visible end again on every render, so a page already loading is not asked for again.
  const onScrollToEnd = useCallback(() => {
    if (hasMore && !isValidating) {
      loadMore();
    }
  }, [hasMore, isValidating, loadMore]);
  const ref = useOnVisible(onScrollToEnd);

  const courseCount = t('coursesShown', '{{count}} courses', {
    count: shownCourses.length,
    defaultValue_one: '{{count}} course',
  });
  const isSettled = !isLoadingCourses && !isLoadingEnrollments && !error && (shownCourses.length > 0 || !hasMore);

  let content: React.ReactNode;
  if (isLoadingCourses || isLoadingEnrollments) {
    content = <InlineLoading description={t('loading', 'Loading...')} />;
  } else if (error) {
    content = <ErrorState headerTitle={title} error={error} />;
  } else if (shownCourses.length === 0) {
    // A filter may match nothing on the pages loaded so far, but something on a later one.
    content = hasMore ? (
      <InlineLoading description={t('loading', 'Loading...')} />
    ) : (
      <p>{t('noCoursesFound', 'No courses found')}</p>
    );
  } else {
    content = (
      <section>
        <ul className={styles.coursesGrid}>
          {shownCourses.map((course) => (
            <li key={course.uuid}>
              <CourseCard course={course} enrollment={findEnrollment(course.uuid)} />
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <article className={styles.catalogContainer}>
      <PageHeader className={styles.header}>
        <PageHeaderContent title={title} illustration={<CoursesPictogram />} />
        {canManageCourses && (
          <div className={styles.headerActions}>
            <ImportCourseButton />
            <Button
              kind="primary"
              renderIcon={AddIcon}
              onClick={() => navigate({ to: `${window.spaBase}/training/courses/new` })}
            >
              {t('newCourse', 'New course')}
            </Button>
          </div>
        )}
      </PageHeader>

      <div className={styles.toolbar}>
        {/* The layer gives the field the white background it needs on the gray page. */}
        <Layer className={styles.search}>
          <Search
            size="lg"
            labelText={t('searchCourses', 'Search courses')}
            placeholder={t('searchCourses', 'Search courses')}
            value={courseFilter}
            onChange={(event) => setCourseFilter(event.target.value)}
            onClear={() => setCourseFilter('')}
          />
        </Layer>
        <ContentSwitcher
          className={styles.progressFilter}
          aria-label={t('filterCoursesByProgress', 'Filter courses by progress')}
          size="lg"
          selectedIndex={progressFilters.indexOf(progressFilter)}
          onChange={({ name }) => setProgressFilter(name as ProgressFilter)}
        >
          <Switch name="all" text={t('all', 'All')} />
          <Switch name="inProgress" text={t('inProgress', 'In progress')} />
          <Switch name="completed" text={t('completed', 'Completed')} />
          <Switch name="notStarted" text={t('notStarted', 'Not started')} />
        </ContentSwitcher>
        {canManageCourses && (
          <ContentSwitcher
            className={styles.statusFilter}
            aria-label={t('filterCoursesByStatus', 'Filter courses by status')}
            size="lg"
            selectedIndex={statusFilters.indexOf(statusFilter)}
            onChange={({ name }) => setStatusFilter(name as StatusFilter)}
          >
            <Switch name="all" text={t('all', 'All')} />
            <Switch name="published" text={t('published', 'Published')} />
            <Switch name="unpublished" text={t('unpublished', 'Unpublished')} />
          </ContentSwitcher>
        )}
      </div>

      {/* Says how many courses a search or a filter left, for those who cannot see the cards change. */}
      <p role="status" className="cds--visually-hidden">
        {isSettled && courseCount}
      </p>
      {content}
      {!isLoadingCourses && !isLoadingEnrollments && !error && hasMore && <span ref={ref} />}
    </article>
  );
};

export default CourseCatalog;
