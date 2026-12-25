import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DataTableSkeleton, Layer, SelectSkeleton, Tag } from '@carbon/react';
import { EmptyCard, ErrorState } from '@openmrs/esm-framework';
import { DataTableWrapper, ModuleTypeTag, SectionCard, StatisticsGrid, StatisticTile } from '../components';
import { useCourseAnalytics } from '../resources/analytics.resource';
import { useAllCourses } from '../resources/course.resource';
import {
  type AnswerCount,
  type Course,
  type CourseAnalytics,
  type ModuleStatistics,
  type UserWithPerson,
} from '../types';
import { useExerciseTypeLabels } from '../utils/exercise-types';
import { formatMinutes, formatNumber, formatPercentage, isOpen } from '../utils/helpers';
import CourseComboBox from './course-combo-box.component';
import CourseStudents from './course-students.component';
import panelStyles from './analytics-panel.scss';
import styles from './course-analytics-panel.scss';

interface CourseAnalyticsPanelProps {
  /** Shows a student's progress in every course. */
  onSelectStudent: (user: UserWithPerson) => void;
}

const CourseAnalyticsPanel: React.FC<CourseAnalyticsPanelProps> = ({ onSelectStudent }) => {
  const { t } = useTranslation();
  // The first course until the user chooses one, and none once they clear the field.
  const [selectedCourseUuid, setSelectedCourseUuid] = useState<string | null>();
  const { courses, isLoading: isLoadingCourses, error: coursesError } = useAllCourses();
  // Open courses come first, and retired ones and earlier revisions last. Two courses with the same name differ by the
  // status and revision shown with them.
  const isClosed = (course: Course) => course.retired || course.superseded;
  const sortedCourses = [
    ...courses.filter(isOpen),
    ...courses.filter((course) => !course.published && !isClosed(course)),
    ...courses.filter(isClosed),
  ];
  const selectedCourse =
    selectedCourseUuid === undefined
      ? sortedCourses[0]
      : sortedCourses.find((course) => course.uuid === selectedCourseUuid);
  const courseUuid = selectedCourse?.uuid;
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
    <div className={panelStyles.panel}>
      {/* The layer gives the field the white background it needs on the gray page. */}
      <Layer>
        <CourseComboBox
          id="course-select"
          className={panelStyles.filter}
          titleText={t('selectCourse', 'Select course')}
          courses={sortedCourses}
          value={selectedCourse ?? null}
          onChange={(course) => setSelectedCourseUuid(course?.uuid ?? null)}
        />
      </Layer>
      {content}
      {selectedCourse && (
        <CourseStudents courseUuid={courseUuid} courseName={selectedCourse.name} onSelectStudent={onSelectStudent} />
      )}
    </div>
  );
};

const CourseStatistics: React.FC<{ courseAnalytics: CourseAnalytics }> = ({ courseAnalytics }) => {
  const { t } = useTranslation();
  const { moduleStatistics, feedbackSummary } = courseAnalytics;
  const moduleStatisticsTitle = t('moduleStatistics', 'Module statistics');
  const feedbackSummaryTitle = t('feedbackSummary', 'Feedback summary');
  const exerciseTypeLabels = useExerciseTypeLabels();
  // Ratings are given from 1 to 5.
  const formatRating = (value: number) =>
    t('ratingOutOfFive', '{{rating}} / 5', {
      rating: formatNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    });

  const moduleStatisticsHeaders = [
    { key: 'name', header: t('module', 'Module') },
    { key: 'studentsStarted', header: t('startedCount', 'Started') },
    { key: 'studentsCompleted', header: t('completedCount', 'Completed') },
    { key: 'studentsAnswered', header: t('answered', 'Answered') },
    { key: 'firstTryPassRate', header: t('rightOnFirstTry', 'Right on the first try') },
    { key: 'averageAttempts', header: t('averageAttempts', 'Average attempts') },
    { key: 'medianTimeSpent', header: t('medianTime', 'Median time') },
  ];

  // A lesson has no answers, and an exercise nobody answered has no answer statistics. The type is in tags beside the
  // name, as on the course page, which leaves the numbers room beside the side menu.
  const moduleStatisticsRows = moduleStatistics.map((stat) => ({
    id: stat.moduleUuid,
    name: (
      <span className={styles.textWithTags}>
        <span dir="auto">{stat.name}</span>
        <ModuleTypeTag moduleType={stat.moduleType} />
        {stat.moduleType === 'EXERCISE' && (
          <Tag type="gray" size="sm">
            {exerciseTypeLabels[stat.exerciseType] ?? stat.exerciseType}
          </Tag>
        )}
        {!stat.required && (
          <Tag type="gray" size="sm">
            {t('optional', 'Optional')}
          </Tag>
        )}
      </span>
    ),
    studentsStarted: formatNumber(stat.studentsStarted),
    studentsCompleted: formatNumber(stat.studentsCompleted),
    studentsAnswered: stat.studentsAnswered != null ? formatNumber(stat.studentsAnswered) : '-',
    firstTryPassRate: stat.firstTryPassRate != null ? formatPercentage(stat.firstTryPassRate) : '-',
    averageAttempts:
      stat.averageAttempts != null
        ? formatNumber(stat.averageAttempts, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
        : '-',
    medianTimeSpent: stat.medianTimeSpentMinutes != null ? formatMinutes(stat.medianTimeSpentMinutes) : '-',
  }));

  return (
    <>
      <StatisticsGrid>
        <StatisticTile label={t('totalEnrollments', 'Total enrollments')} value={courseAnalytics.totalEnrollments} />
        {/* Counts of students, which some languages label differently from a status. */}
        <StatisticTile label={t('notStartedCount', 'Not started')} value={courseAnalytics.notStartedEnrollments} />
        <StatisticTile label={t('inProgressCount', 'In progress')} value={courseAnalytics.inProgressEnrollments} />
        <StatisticTile
          label={t('completedCount', 'Completed')}
          value={courseAnalytics.completedEnrollments}
          detail={t('completionRateDetail', '{{rate}} completion rate', {
            rate: formatPercentage(courseAnalytics.completionRate),
          })}
        />
        {courseAnalytics.notPassedEnrollments > 0 && (
          <StatisticTile label={t('notPassedCount', 'Not passed')} value={courseAnalytics.notPassedEnrollments} />
        )}
        {courseAnalytics.averageScore != null && (
          <StatisticTile
            label={t('averageScore', 'Average score')}
            value={formatPercentage(courseAnalytics.averageScore)}
          />
        )}
        {courseAnalytics.passedEnrollments != null && (
          <StatisticTile
            label={t('passedCount', 'Passed')}
            value={courseAnalytics.passedEnrollments}
            detail={t('passMarkDetail', 'Pass mark {{passMark}}', {
              passMark: formatPercentage(courseAnalytics.passMark),
            })}
          />
        )}
        {courseAnalytics.assignedEnrollments > 0 && (
          <StatisticTile
            label={t('assigned', 'Assigned')}
            value={courseAnalytics.assignedEnrollments}
            detail={t('overdueCount', '{{count}} overdue', { count: courseAnalytics.overdueEnrollments })}
          />
        )}
      </StatisticsGrid>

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

      <AnswerDistributions moduleStatistics={moduleStatistics} />

      {feedbackSummary.totalResponses > 0 ? (
        <SectionCard title={feedbackSummaryTitle} padded>
          <StatisticsGrid>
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
          </StatisticsGrid>

          {feedbackSummary.comments.length > 0 && (
            <section className={styles.comments}>
              <h3>{t('comments', 'Comments')}</h3>
              <ul>
                {/* Comments are plain strings without ids. */}
                {feedbackSummary.comments.map((comment, index) => (
                  <li key={index} dir="auto">
                    {comment}
                  </li>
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

/**
 * How students answered on their first try: how often each answer was given to a multiple choice or true or false
 * question, and how many had each question of an exercise with several right.
 */
const AnswerDistributions: React.FC<{ moduleStatistics: Array<ModuleStatistics> }> = ({ moduleStatistics }) => {
  const { t } = useTranslation();
  const exercises = moduleStatistics.filter(
    (stat) => stat.answerDistribution?.length > 0 || stat.questions?.length > 0,
  );
  const title = t('firstTryAnswers', 'Answers on the first try');

  if (exercises.length === 0) {
    return null;
  }

  return (
    <SectionCard title={title} padded>
      {exercises.map((stat) => (
        <section key={stat.moduleUuid} className={styles.answerDistribution}>
          <h3 dir="auto">{stat.name}</h3>
          {stat.answerDistribution && (
            <AnswerTable
              ariaLabel={stat.name}
              answers={stat.answerDistribution}
              studentsAnswered={stat.studentsAnswered}
            />
          )}
          {stat.questions?.map((question, index) => (
            <section key={question.id} className={styles.answerDistribution}>
              <h4>
                {t('questionRightOnFirstTry', 'Question {{number}}: {{rate}} right on the first try', {
                  number: index + 1,
                  rate: formatPercentage(question.firstTryPassRate),
                })}
              </h4>
              {question.answerDistribution && (
                <AnswerTable
                  ariaLabel={t('questionNumber', 'Question {{number}}', { number: index + 1 })}
                  answers={question.answerDistribution}
                  studentsAnswered={stat.studentsAnswered}
                />
              )}
            </section>
          ))}
        </section>
      ))}
    </SectionCard>
  );
};

interface AnswerTableProps {
  ariaLabel: string;
  answers: Array<AnswerCount>;
  /** Whom the shares are of. They add up to more than 100% where a student can give several answers. */
  studentsAnswered: number;
}

const AnswerTable: React.FC<AnswerTableProps> = ({ ariaLabel, answers, studentsAnswered }) => {
  const { t } = useTranslation();
  const headers = [
    { key: 'answer', header: t('answerHeader', 'Answer') },
    { key: 'students', header: t('students', 'Students') },
    { key: 'share', header: t('share', 'Share') },
  ];
  const rows = answers.map((answer) => ({
    id: answer.answer,
    answer: (
      <span className={styles.textWithTags}>
        {answer.label ?? (answer.answer === 'true' ? t('true', 'True') : t('false', 'False'))}
        {answer.correct && (
          <Tag type="green" size="sm">
            {t('correctAnswerTag', 'Correct answer')}
          </Tag>
        )}
      </span>
    ),
    students: answer.count,
    share: studentsAnswered > 0 ? formatPercentage((answer.count * 100) / studentsAnswered) : '-',
  }));
  return <DataTableWrapper ariaLabel={ariaLabel} rows={rows} headers={headers} />;
};

export default CourseAnalyticsPanel;
