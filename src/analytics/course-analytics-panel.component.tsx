import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DataTableSkeleton, Layer, Select, SelectItem, SelectItemGroup, SelectSkeleton, Tag } from '@carbon/react';
import { EmptyCard, ErrorState } from '@openmrs/esm-framework';
import { DataTableWrapper, SectionCard, StatisticTile } from '../components';
import { useCourseAnalytics } from '../resources/analytics.resource';
import { useAllCourses } from '../resources/course.resource';
import { type CourseAnalytics, type User } from '../types';
import { useExerciseTypeLabels } from '../utils/exercise-types';
import { formatMinutes } from '../utils/helpers';
import CourseStudents from './course-students.component';
import panelStyles from './analytics-panel.scss';
import styles from './course-analytics-panel.scss';

interface CourseAnalyticsPanelProps {
  /** Shows a student's progress in every course. */
  onSelectStudent: (user: User) => void;
}

const CourseAnalyticsPanel: React.FC<CourseAnalyticsPanelProps> = ({ onSelectStudent }) => {
  const { t } = useTranslation();
  const [selectedCourseUuid, setSelectedCourseUuid] = useState('');
  const { courses, isLoading: isLoadingCourses, error: coursesError } = useAllCourses();
  // Published courses come first, and two courses with the same name differ by the group they are in.
  const courseGroups = [
    { label: t('published', 'Published'), courses: courses.filter((course) => course.published) },
    { label: t('unpublished', 'Unpublished'), courses: courses.filter((course) => !course.published) },
  ].filter((group) => group.courses.length > 0);
  const courseUuid = selectedCourseUuid || courseGroups[0]?.courses[0].uuid;
  const { courseAnalytics, isLoading, error } = useCourseAnalytics(courseUuid);
  const title = t('courseAnalytics', 'Course analytics');

  if (isLoadingCourses) {
    return <SelectSkeleton />;
  }

  if (coursesError) {
    return <ErrorState headerTitle={title} error={coursesError} />;
  }

  if (courses.length === 0) {
    return <p>{t('noCoursesFound', 'No courses found')}</p>;
  }

  let content: React.ReactNode = null;
  if (isLoading) {
    content = <DataTableSkeleton role="progressbar" showHeader={false} showToolbar={false} />;
  } else if (error) {
    content = <ErrorState headerTitle={title} error={error} />;
  } else if (courseAnalytics) {
    content = <CourseStatistics courseAnalytics={courseAnalytics} />;
  }

  return (
    <section className={panelStyles.panel}>
      {/* The layer gives the field the white background it needs on the gray page. */}
      <Layer>
        <Select
          id="course-select"
          className={panelStyles.filter}
          labelText={t('selectCourse', 'Select course')}
          value={courseUuid}
          onChange={(event) => setSelectedCourseUuid(event.target.value)}
        >
          {courseGroups.map((group) => (
            <SelectItemGroup key={group.label} label={group.label}>
              {group.courses.map((course) => (
                <SelectItem key={course.uuid} value={course.uuid} text={course.name} />
              ))}
            </SelectItemGroup>
          ))}
        </Select>
      </Layer>
      {content}
      <CourseStudents courseUuid={courseUuid} onSelectStudent={onSelectStudent} />
    </section>
  );
};

function formatPercentage(value: number) {
  return `${Math.round(value * 10) / 10}%`;
}

/** Ratings are given from 1 to 5. */
function formatRating(value: number) {
  return `${value.toFixed(1)} / 5`;
}

const CourseStatistics: React.FC<{ courseAnalytics: CourseAnalytics }> = ({ courseAnalytics }) => {
  const { t } = useTranslation();
  const { moduleStatistics, feedbackSummary } = courseAnalytics;
  const moduleStatisticsTitle = t('moduleStatistics', 'Module statistics');
  const feedbackSummaryTitle = t('feedbackSummary', 'Feedback summary');
  const exerciseTypeLabels: Record<string, string> = useExerciseTypeLabels();

  const moduleStatisticsHeaders = [
    { key: 'name', header: t('module', 'Module') },
    { key: 'type', header: t('type', 'Type') },
    { key: 'studentsStarted', header: t('started', 'Started') },
    { key: 'studentsCompleted', header: t('completed', 'Completed') },
    { key: 'studentsAnswered', header: t('answered', 'Answered') },
    { key: 'firstTryPassRate', header: t('passedOnFirstTry', 'Passed on first try') },
    { key: 'averageAttempts', header: t('averageAttempts', 'Average attempts') },
    { key: 'medianTimeSpent', header: t('medianTime', 'Median time') },
  ];

  // A lesson has no answers, and an exercise nobody answered has no answer statistics.
  const moduleStatisticsRows = moduleStatistics.map((stat) => ({
    id: stat.moduleUuid,
    name: (
      <span className={styles.moduleName}>
        {stat.name}
        {!stat.required && (
          <Tag type="gray" size="sm">
            {t('optional', 'Optional')}
          </Tag>
        )}
      </span>
    ),
    type:
      stat.moduleType === 'LESSON'
        ? t('lesson', 'Lesson')
        : (exerciseTypeLabels[stat.exerciseType] ?? stat.exerciseType),
    studentsStarted: stat.studentsStarted,
    studentsCompleted: stat.studentsCompleted,
    studentsAnswered: stat.studentsAnswered ?? '-',
    firstTryPassRate: stat.firstTryPassRate != null ? formatPercentage(stat.firstTryPassRate) : '-',
    averageAttempts: stat.averageAttempts != null ? stat.averageAttempts.toFixed(1) : '-',
    medianTimeSpent: stat.medianTimeSpentMinutes != null ? formatMinutes(stat.medianTimeSpentMinutes) : '-',
  }));

  return (
    <>
      <dl className={styles.statisticsGrid}>
        <StatisticTile label={t('totalEnrollments', 'Total enrollments')} value={courseAnalytics.totalEnrollments} />
        <StatisticTile label={t('inProgress', 'In progress')} value={courseAnalytics.inProgressEnrollments} />
        <StatisticTile label={t('completed', 'Completed')} value={courseAnalytics.completedEnrollments} />
        <StatisticTile
          label={t('completionRate', 'Completion rate')}
          value={formatPercentage(courseAnalytics.completionRate)}
        />
      </dl>

      {moduleStatisticsRows.length > 0 ? (
        <SectionCard title={moduleStatisticsTitle}>
          <DataTableWrapper
            ariaLabel={moduleStatisticsTitle}
            rows={moduleStatisticsRows}
            headers={moduleStatisticsHeaders}
          />
        </SectionCard>
      ) : (
        <EmptyCard headerTitle={moduleStatisticsTitle} displayText={t('modulesLowercase', 'modules')} />
      )}

      {feedbackSummary.totalResponses > 0 ? (
        <SectionCard title={feedbackSummaryTitle} padded>
          <dl className={styles.statisticsGrid}>
            <StatisticTile label={t('totalResponses', 'Total responses')} value={feedbackSummary.totalResponses} />
            <StatisticTile
              label={t('averageClarityRating', 'Average clarity rating')}
              value={formatRating(feedbackSummary.averageClarityRating)}
            />
            <StatisticTile
              label={t('averageDifficultyRating', 'Average difficulty rating')}
              value={formatRating(feedbackSummary.averageDifficultyRating)}
            />
            <StatisticTile
              label={t('averageUsefulnessRating', 'Average usefulness rating')}
              value={formatRating(feedbackSummary.averageUsefulnessRating)}
            />
            <StatisticTile
              label={t('averageOverallRating', 'Average overall rating')}
              value={formatRating(feedbackSummary.averageOverallRating)}
            />
          </dl>

          {feedbackSummary.comments.length > 0 && (
            <section className={styles.comments}>
              <h5>{t('comments', 'Comments')}</h5>
              <ul>
                {/* Comments are plain strings without ids. */}
                {feedbackSummary.comments.map((comment, index) => (
                  <li key={index}>{comment}</li>
                ))}
              </ul>
            </section>
          )}
        </SectionCard>
      ) : (
        <EmptyCard headerTitle={feedbackSummaryTitle} displayText={t('feedbackResponses', 'feedback responses')} />
      )}
    </>
  );
};

export default CourseAnalyticsPanel;
