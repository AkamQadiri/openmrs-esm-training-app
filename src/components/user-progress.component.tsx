import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import { ConfigurableLink, DownloadIcon, EmptyCard, useLayoutType } from '@openmrs/esm-framework';
import { type UserAnalytics } from '../types';
import { downloadCSV, toCSVDate } from '../utils/csv';
import { formatOptionalDate, formatPassed, formatScore, formatYesNo } from '../utils/helpers';
import { openModal } from '../utils/modal';
import CourseProgress from './course-progress.component';
import DataTableWrapper from './data-table-wrapper.component';
import EnrollmentTags from './enrollment-tags.component';
import SectionCard from './section-card.component';
import StatisticTile from './statistic-tile.component';
import StatisticsGrid from './statistics-grid.component';
import styles from './user-progress.scss';

interface UserProgressProps {
  userAnalytics: UserAnalytics;
  /**
   * Links each course to its page. Only for the student's own progress: a manager looking at a student would land on
   * their own view of the course.
   */
  linkCourses?: boolean;
  /**
   * Offers the student's modules and attempts in each course, and the courses as a CSV file, for those looking at
   * another user.
   */
  student?: { name: string; onChange: () => void };
}

/** Shows a user's course totals and the progress in each course they are enrolled in. */
const UserProgress: React.FC<UserProgressProps> = ({ userAnalytics, linkCourses = false, student }) => {
  const { t } = useTranslation();
  // A phone has room only for the course, its progress and the score. The progress and the tags beside the course
  // already say whether a completed course was passed.
  const isPhone = useLayoutType() === 'phone';
  const title = t('courseDetails', 'Course details');

  const exportCourses = () =>
    downloadCSV(
      t('studentCoursesFileName', '{{student}} courses', {
        student: student.name,
        interpolation: { escapeValue: false },
      }),
      [
        [
          t('courseName', 'Course name'),
          t('progressPercent', 'Progress (%)'),
          t('scorePercent', 'Score (%)'),
          t('passed', 'Passed'),
          t('enrolledDate', 'Enrolled date'),
          t('lastAccessed', 'Last accessed'),
          t('completedDate', 'Completed date'),
          t('dueDate', 'Due date'),
          t('completedLate', 'Completed late'),
          t('certificateValidUntil', 'Certificate valid until'),
          t('certificateRevoked', 'Certificate revoked'),
        ],
        ...userAnalytics.courseDetails.map((detail) => [
          detail.courseName,
          Math.round(detail.progressPercentage),
          detail.score ?? '',
          formatPassed(t, detail.passed) ?? '',
          toCSVDate(detail.dateEnrolled),
          toCSVDate(detail.dateLastAccessed),
          toCSVDate(detail.dateCompleted),
          toCSVDate(detail.dateDue),
          formatYesNo(t, detail.completedLate),
          toCSVDate(detail.dateExpires),
          formatYesNo(t, detail.revoked),
        ]),
      ],
    );

  const headers = [
    { key: 'courseName', header: t('courseName', 'Course name') },
    { key: 'progress', header: t('progress', 'Progress') },
    { key: 'score', header: t('score', 'Score') },
    ...(isPhone
      ? []
      : [
          { key: 'passed', header: t('passed', 'Passed') },
          { key: 'dateEnrolled', header: t('enrolledDate', 'Enrolled date') },
          { key: 'dateLastAccessed', header: t('lastAccessed', 'Last accessed') },
          { key: 'dateCompleted', header: t('completedDate', 'Completed date') },
        ]),
    ...(student ? [{ key: 'details', header: t('actions', 'Actions'), isHidden: true }] : []),
  ];

  const rows = userAnalytics.courseDetails.map((detail) => ({
    id: detail.courseUuid,
    courseName: (
      <span className={styles.course}>
        {linkCourses ? (
          <ConfigurableLink
            to={`${window.spaBase}/training/courses/${detail.courseUuid}`}
            className={styles.courseLink}
            dir="auto"
          >
            {detail.courseName}
          </ConfigurableLink>
        ) : (
          <span dir="auto">{detail.courseName}</span>
        )}
        <EnrollmentTags enrollment={detail} />
      </span>
    ),
    progress: <CourseProgress enrollment={detail} />,
    score: formatScore(detail.score),
    passed: formatPassed(t, detail.passed) ?? '-',
    dateEnrolled: formatOptionalDate(detail.dateEnrolled),
    dateLastAccessed: formatOptionalDate(detail.dateLastAccessed),
    dateCompleted: formatOptionalDate(detail.dateCompleted),
    details: student && (
      <Button
        kind="ghost"
        // Every row has this button, so its name says which course it is for.
        aria-label={t('detailsForCourse', 'Details: {{course}}', {
          course: detail.courseName,
          interpolation: { escapeValue: false },
        })}
        size="sm"
        onClick={() =>
          openModal('training-student-course-modal', {
            size: 'lg',
            detail,
            studentName: student.name,
            onChange: student.onChange,
          })
        }
      >
        {t('details', 'Details')}
      </Button>
    ),
  }));

  return (
    <>
      <StatisticsGrid>
        <StatisticTile
          label={t('totalCoursesEnrolled', 'Total courses enrolled')}
          value={userAnalytics.totalCoursesEnrolled}
        />
        <StatisticTile label={t('coursesCompleted', 'Courses completed')} value={userAnalytics.coursesCompleted} />
        {/* Only once a course with a pass mark is completed. As in the table, a course without one is not counted. */}
        {userAnalytics.courseDetails.some((detail) => detail.passed != null) && (
          <StatisticTile
            label={t('coursesPassed', 'Courses passed')}
            value={userAnalytics.courseDetails.filter((detail) => detail.passed && !detail.revoked).length}
          />
        )}
        {userAnalytics.coursesNotPassed > 0 && (
          <StatisticTile label={t('coursesNotPassed', 'Courses not passed')} value={userAnalytics.coursesNotPassed} />
        )}
        <StatisticTile label={t('coursesInProgress', 'Courses in progress')} value={userAnalytics.coursesInProgress} />
      </StatisticsGrid>

      {rows.length > 0 ? (
        <SectionCard
          title={title}
          headerAction={
            student && (
              <Button
                kind="ghost"
                size="sm"
                renderIcon={(props) => <DownloadIcon size={16} {...props} />}
                onClick={exportCourses}
              >
                {t('exportCsv', 'Export CSV')}
              </Button>
            )
          }
        >
          <DataTableWrapper ariaLabel={title} rows={rows} headers={headers} />
        </SectionCard>
      ) : (
        <EmptyCard headerTitle={title} displayText={t('courseEnrollments', 'course enrollments')} />
      )}
    </>
  );
};

export default UserProgress;
