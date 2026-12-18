import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DataTableSkeleton, Layer, Select, SelectItem, SelectSkeleton } from '@carbon/react';
import { EmptyCard, ErrorState } from '@openmrs/esm-framework';
import { DataTableWrapper, SectionCard, StatisticTile } from '../components';
import { useCourseAnalytics } from '../resources/analytics.resource';
import { useAllCourses } from '../resources/course.resource';
import { type CourseAnalytics } from '../types';
import { formatMinutes } from '../utils/helpers';
import styles from './course-analytics-panel.scss';

const CourseAnalyticsPanel: React.FC = () => {
  const { t } = useTranslation();
  const [selectedCourseUuid, setSelectedCourseUuid] = useState('');
  const { courses, isLoading: isLoadingCourses, error: coursesError } = useAllCourses();
  const courseUuid = selectedCourseUuid || courses[0]?.uuid;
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
    <section className={styles.panel}>
      {/* The layer gives the field the white background it needs on the gray page. */}
      <Layer>
        <Select
          id="course-select"
          className={styles.filter}
          labelText={t('selectCourse', 'Select course')}
          value={courseUuid}
          onChange={(event) => setSelectedCourseUuid(event.target.value)}
        >
          {courses.map((course) => (
            <SelectItem key={course.uuid} value={course.uuid} text={course.name} />
          ))}
        </Select>
      </Layer>
      {content}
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
  const { exerciseStatistics = [], feedbackSummary } = courseAnalytics;
  const exerciseStatisticsTitle = t('exerciseStatistics', 'Exercise statistics');
  const feedbackSummaryTitle = t('feedbackSummary', 'Feedback summary');
  const exerciseTypeLabels: Record<string, string> = {
    MULTIPLE_CHOICE: t('multipleChoice', 'Multiple choice'),
    TRUE_FALSE: t('trueFalse', 'True or false'),
    FILL_IN_BLANK: t('fillInBlank', 'Fill in the blank'),
    MATCHING: t('matching', 'Matching'),
    ORDERING: t('ordering', 'Ordering'),
    CONCEPT_CREATION: t('conceptCreation', 'Concept creation'),
    FORM_CREATION: t('formCreation', 'Form creation'),
  };

  const exerciseStatisticsHeaders = [
    { key: 'exerciseName', header: t('exerciseName', 'Exercise name') },
    { key: 'exerciseType', header: t('exerciseType', 'Exercise type') },
    { key: 'totalAttempts', header: t('totalAttempts', 'Total attempts') },
    { key: 'uniqueUsers', header: t('uniqueUsers', 'Unique users') },
    { key: 'successRate', header: t('successRate', 'Success rate') },
    { key: 'averageAttemptsPerUser', header: t('averageAttemptsPerUser', 'Average attempts per user') },
    { key: 'averageTimeSpent', header: t('averageTimeSpent', 'Average time spent') },
  ];

  // Exercise statistics have no uuid to key them by.
  const exerciseStatisticsRows = exerciseStatistics.map((stat, index) => {
    // The server reports zeros for an exercise nobody has attempted, which would read as a 0% success rate.
    const isAttempted = stat.totalAttempts > 0;
    return {
      id: String(index),
      exerciseName: stat.exerciseName,
      exerciseType: exerciseTypeLabels[stat.exerciseType] ?? stat.exerciseType,
      totalAttempts: stat.totalAttempts,
      uniqueUsers: stat.uniqueUsers,
      successRate: isAttempted ? formatPercentage(stat.successRate) : '-',
      averageAttemptsPerUser: isAttempted ? stat.averageAttemptsPerUser.toFixed(1) : '-',
      averageTimeSpent: isAttempted ? formatMinutes(stat.averageTimeSpentMinutes) : '-',
    };
  });

  return (
    <>
      <div className={styles.statisticsGrid}>
        <StatisticTile label={t('totalEnrollments', 'Total enrollments')} value={courseAnalytics.totalEnrollments} />
        <StatisticTile label={t('activeEnrollments', 'Active enrollments')} value={courseAnalytics.activeEnrollments} />
        <StatisticTile
          label={t('completedEnrollments', 'Completed enrollments')}
          value={courseAnalytics.completedEnrollments}
        />
        <StatisticTile
          label={t('averageProgress', 'Average progress')}
          value={formatPercentage(courseAnalytics.averageProgress)}
        />
        <StatisticTile
          label={t('completionRate', 'Completion rate')}
          value={formatPercentage(courseAnalytics.completionRate)}
        />
      </div>

      {exerciseStatisticsRows.length > 0 ? (
        <SectionCard title={exerciseStatisticsTitle}>
          <DataTableWrapper
            ariaLabel={exerciseStatisticsTitle}
            rows={exerciseStatisticsRows}
            headers={exerciseStatisticsHeaders}
          />
        </SectionCard>
      ) : (
        <EmptyCard headerTitle={exerciseStatisticsTitle} displayText={t('exercisesLowercase', 'exercises')} />
      )}

      {feedbackSummary?.totalResponses > 0 ? (
        <SectionCard title={feedbackSummaryTitle} padded>
          <div className={styles.statisticsGrid}>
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
          </div>

          {feedbackSummary.comments?.length > 0 && (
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
