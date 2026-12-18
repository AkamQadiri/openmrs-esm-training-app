import React from 'react';
import { useTranslation } from 'react-i18next';
import { ConfigurableLink, EmptyCard, formatDate } from '@openmrs/esm-framework';
import { type UserAnalytics } from '../types';
import CourseProgress from './course-progress.component';
import DataTableWrapper from './data-table-wrapper.component';
import SectionCard from './section-card.component';
import StatisticTile from './statistic-tile.component';
import styles from './user-progress.scss';

interface UserProgressProps {
  userAnalytics: UserAnalytics;
  /**
   * Links each course to its page. Only for the student's own progress: a manager looking at a student would land on
   * their own view of the course.
   */
  linkCourses?: boolean;
}

function formatOptionalDate(date: number | undefined) {
  return date ? formatDate(new Date(date), { time: false }) : '-';
}

/** Shows a user's course totals and the progress in each course they are enrolled in. */
const UserProgress: React.FC<UserProgressProps> = ({ userAnalytics, linkCourses = false }) => {
  const { t } = useTranslation();
  const title = t('courseDetails', 'Course details');

  const headers = [
    { key: 'courseName', header: t('courseName', 'Course name') },
    { key: 'progress', header: t('progress', 'Progress') },
    { key: 'enrolledAt', header: t('enrolledDate', 'Enrolled date') },
    { key: 'lastAccessedAt', header: t('lastAccessed', 'Last accessed') },
    { key: 'completedAt', header: t('completedDate', 'Completed date') },
  ];

  const rows = (userAnalytics.courseDetails ?? []).map((detail) => ({
    id: detail.courseUuid,
    courseName: linkCourses ? (
      <ConfigurableLink to={`${window.spaBase}/training/courses/${detail.courseUuid}`} className={styles.courseLink}>
        {detail.courseName}
      </ConfigurableLink>
    ) : (
      detail.courseName
    ),
    progress: <CourseProgress enrollment={detail} />,
    enrolledAt: formatOptionalDate(detail.enrolledAt),
    lastAccessedAt: formatOptionalDate(detail.lastAccessedAt),
    completedAt: formatOptionalDate(detail.completedAt),
  }));

  return (
    <>
      <div className={styles.statisticsGrid}>
        <StatisticTile
          label={t('totalCoursesEnrolled', 'Total courses enrolled')}
          value={userAnalytics.totalCoursesEnrolled ?? 0}
        />
        <StatisticTile label={t('coursesCompleted', 'Courses completed')} value={userAnalytics.coursesCompleted ?? 0} />
        <StatisticTile
          label={t('coursesInProgress', 'Courses in progress')}
          value={userAnalytics.coursesInProgress ?? 0}
        />
        <StatisticTile
          label={t('overallProgress', 'Overall progress')}
          value={`${Math.round(userAnalytics.overallProgress ?? 0)}%`}
        />
      </div>

      {rows.length > 0 ? (
        <SectionCard title={title}>
          <DataTableWrapper ariaLabel={title} rows={rows} headers={headers} />
        </SectionCard>
      ) : (
        <EmptyCard headerTitle={title} displayText={t('courseEnrollments', 'course enrollments')} />
      )}
    </>
  );
};

export default UserProgress;
