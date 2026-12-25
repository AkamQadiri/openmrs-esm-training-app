import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ContentSwitcher, Dropdown, Layer, Search, Switch } from '@carbon/react';
import {
  AddIcon,
  ErrorState,
  navigate,
  PageHeader,
  PageHeaderContent,
  useDebounce,
  useLayoutType,
  useOnVisible,
} from '@openmrs/esm-framework';
import { CoursesPictogram, InlineLoading, PageTitle } from '../../components';
import { type CourseSort, useCourseCategories, useCourses } from '../../resources/course.resource';
import { useEnrollments } from '../../resources/enrollment.resource';
import { type Course, type CourseCategory, type CourseEnrollment } from '../../types';
import { compareDueDates, translateListBox } from '../../utils/helpers';
import { useTrainingAccess } from '../../utils/training-access';
import CourseCard from './course-card.component';
import ImportCourseButton from './import-course-button.component';
import styles from './course-catalog.scss';

const progressFilters = ['all', 'assigned', 'inProgress', 'completed', 'notStarted'] as const;
type ProgressFilter = (typeof progressFilters)[number];

/**
 * Managers also see the unpublished and retired courses and the revisions that a later one replaced; "All" leaves out
 * the last two, which the server sends only when asked. Students get only the courses they can take and those they are
 * enrolled in.
 */
const statusFilters = ['all', 'published', 'unpublished', 'retired'] as const;
type StatusFilter = (typeof statusFilters)[number];

interface FilterChoiceProps<T extends string> {
  id: string;
  label: string;
  values: ReadonlyArray<T>;
  labels: Record<T, string>;
  selected: T;
  onChange: (value: T) => void;
}

/** A filter as a row of buttons, or on a phone, where the row would take several lines, as an inline dropdown. */
function FilterChoice<T extends string>({ id, label, values, labels, selected, onChange }: FilterChoiceProps<T>) {
  const isPhone = useLayoutType() === 'phone';
  const { t } = useTranslation();
  if (isPhone) {
    return (
      <Layer className={styles.dropdown}>
        <Dropdown<T>
          translateWithId={translateListBox(t)}
          id={id}
          type="inline"
          titleText={label}
          label={labels[selected]}
          items={[...values]}
          itemToString={(item) => (item ? labels[item] : '')}
          selectedItem={selected}
          onChange={({ selectedItem }) => onChange(selectedItem)}
        />
      </Layer>
    );
  }
  return (
    <div className={styles.filterChoice}>
      <span id={`${id}-label`} className="cds--label">
        {label}
      </span>
      <ContentSwitcher
        className={styles.filter}
        aria-labelledby={`${id}-label`}
        size="lg"
        selectedIndex={values.indexOf(selected)}
        onChange={({ name }) => onChange(name as T)}
      >
        {values.map((value) => (
          <Switch key={value} name={value} text={labels[value]} />
        ))}
      </ContentSwitcher>
    </div>
  );
}

function getStatus(course: Course): Exclude<StatusFilter, 'all'> {
  if (course.retired || course.superseded) {
    return 'retired';
  }
  return course.published ? 'published' : 'unpublished';
}

/** The student's progress in the course, as the report of assigned training counts it: started once a module is opened. */
function getProgress(enrollment: CourseEnrollment | undefined): Exclude<ProgressFilter, 'assigned'> {
  if (enrollment?.dateCompleted != null) {
    return 'completed';
  }
  return enrollment?.lastAccessedModule ? 'inProgress' : 'notStarted';
}

const CourseCatalog: React.FC = () => {
  const { t } = useTranslation();
  const [courseFilter, setCourseFilter] = useState('');
  const [progressFilter, setProgressFilter] = useState<ProgressFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [category, setCategory] = useState<CourseCategory | null>(null);
  const { categories } = useCourseCategories();
  const [sort, setSort] = useState<CourseSort>('name');
  const { canManageCourses } = useTrainingAccess();
  const debouncedCourseFilter = useDebounce(courseFilter, 500);
  const {
    courses,
    isLoading: isLoadingCourses,
    error: coursesError,
    hasMore,
    loadMore,
    isValidating,
  } = useCourses(debouncedCourseFilter, {
    categoryUuid: category?.uuid,
    publishedOnly: !canManageCourses,
    includeRetired: statusFilter === 'retired',
    sort,
  });
  const sortLabels: Record<CourseSort, string> = {
    name: t('byName', 'Name'),
    newest: t('newestFirst', 'Newest first'),
    oldest: t('oldestFirst', 'Oldest first'),
  };
  const progressLabels: Record<ProgressFilter, string> = {
    all: t('all', 'All'),
    assigned: t('assignedToMe', 'Assigned to me'),
    inProgress: t('inProgress', 'In progress'),
    completed: t('completed', 'Completed'),
    notStarted: t('notStarted', 'Not started'),
  };
  const statusLabels: Record<StatusFilter, string> = {
    all: t('all', 'All'),
    published: t('published', 'Published'),
    unpublished: t('unpublished', 'Unpublished'),
    retired: t('retiredOrReplaced', 'Retired or replaced'),
  };
  const { enrollments, isLoading: isLoadingEnrollments, error: enrollmentsError } = useEnrollments();
  const title = t('courses', 'Courses');
  const error = coursesError ?? enrollmentsError;
  const findEnrollment = (courseUuid: string) =>
    enrollments.find((enrollment) => enrollment.course.uuid === courseUuid);
  const matchesProgress = (course: Course) => {
    const enrollment = findEnrollment(course.uuid);
    if (progressFilter === 'assigned') {
      return Boolean(enrollment?.assigned);
    }
    return progressFilter === 'all' || getProgress(enrollment) === progressFilter;
  };
  const shownCourses = courses.filter(
    (course) => matchesProgress(course) && (statusFilter === 'all' || getStatus(course) === statusFilter),
  );
  // The assigned courses still to do come first, the one due soonest first, in place of the chosen sort.
  if (progressFilter === 'assigned') {
    const isDone = (course: Course) => findEnrollment(course.uuid)?.dateCompleted != null;
    shownCourses.sort(
      (a, b) =>
        Number(isDone(a)) - Number(isDone(b)) ||
        compareDueDates(findEnrollment(a.uuid)?.dateDue, findEnrollment(b.uuid)?.dateDue),
    );
  }

  // The observer reports a visible end again on every render, so a page already loading is not asked for again.
  const onScrollToEnd = useCallback(() => {
    if (hasMore && !isValidating) {
      loadMore();
    }
  }, [hasMore, isValidating, loadMore]);
  const ref = useOnVisible(onScrollToEnd);
  // Sorting by due date needs every course, so the assigned ones are shown once all pages are in.
  const isLoadingAllPages = progressFilter === 'assigned' && hasMore;
  useEffect(() => {
    if (isLoadingAllPages && !isValidating) {
      loadMore();
    }
  }, [isLoadingAllPages, isValidating, loadMore]);

  const courseCount = t('coursesShown', '{{count}} courses', {
    count: shownCourses.length,
    defaultValue_one: '{{count}} course',
  });
  const isSettled =
    !isLoadingCourses && !isLoadingEnrollments && !error && !isLoadingAllPages && (shownCourses.length > 0 || !hasMore);

  let content: React.ReactNode;
  if (isLoadingCourses || isLoadingEnrollments || (isLoadingAllPages && !error)) {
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
      <ul className={styles.coursesGrid}>
        {shownCourses.map((course) => (
          <li key={course.uuid}>
            <CourseCard course={course} enrollment={findEnrollment(course.uuid)} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className={styles.catalogContainer}>
      <PageHeader className={styles.header}>
        <PageHeaderContent title={<PageTitle>{title}</PageTitle>} illustration={<CoursesPictogram />} />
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
            closeButtonLabelText={t('clearSearchInput', 'Clear search input')}
            size="lg"
            labelText={t('searchCourses', 'Search courses')}
            placeholder={t('searchCourses', 'Search courses')}
            value={courseFilter}
            onChange={(event) => setCourseFilter(event.target.value)}
            onClear={() => setCourseFilter('')}
          />
        </Layer>
        <FilterChoice
          id="course-progress-filter"
          label={t('progress', 'Progress')}
          values={progressFilters}
          labels={progressLabels}
          selected={progressFilter}
          onChange={setProgressFilter}
        />
        {canManageCourses && (
          <FilterChoice
            id="course-status-filter"
            label={t('status', 'Status')}
            values={statusFilters}
            labels={statusLabels}
            selected={statusFilter}
            onChange={setStatusFilter}
          />
        )}
        {categories.length > 0 && (
          <Layer className={styles.dropdown}>
            <Dropdown<CourseCategory | null>
              translateWithId={translateListBox(t)}
              id="course-category"
              type="inline"
              titleText={t('category', 'Category')}
              label={t('all', 'All')}
              items={[null, ...categories]}
              itemToString={(item) => item?.display ?? t('all', 'All')}
              selectedItem={category}
              onChange={({ selectedItem }) => setCategory(selectedItem)}
            />
          </Layer>
        )}
        {progressFilter !== 'assigned' && (
          <Layer className={styles.dropdown}>
            <Dropdown<CourseSort>
              translateWithId={translateListBox(t)}
              id="course-sort"
              type="inline"
              titleText={t('sortBy', 'Sort by')}
              label={sortLabels[sort]}
              items={Object.keys(sortLabels) as Array<CourseSort>}
              itemToString={(item) => (item ? sortLabels[item] : '')}
              selectedItem={sort}
              onChange={({ selectedItem }) => setSort(selectedItem)}
            />
          </Layer>
        )}
      </div>

      {/* Says how many courses a search or a filter left, for those who cannot see the cards change. */}
      <p role="status" className="cds--visually-hidden">
        {isSettled && courseCount}
      </p>
      {content}
      {!isLoadingCourses && !isLoadingEnrollments && !error && hasMore && <span ref={ref} />}
    </div>
  );
};

export default CourseCatalog;
