import React from 'react';
import { useTranslation } from 'react-i18next';
import { ConfigurableLink, EmptyCard } from '@openmrs/esm-framework';
import { type UserAnalytics } from '../types';
import { formatOptionalDate } from '../utils/helpers';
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

/** Shows a user's course totals and the progress in each course they are enrolled in. */
const UserProgress: React.FC<UserProgressProps> = ({ userAnalytics, linkCourses = false }) => {
  const { t } = useTranslation();
  const title = t('courseDetails', 'Course details');

  const headers = [
    { key: 'courseName', header: t('courseName', 'Course name') },
    { key: 'progress', header: t('progress', 'Progress') },
    { key: 'dateEnrolled', header: t('enrolledDate', 'Enrolled date') },
    { key: 'dateLastAccessed', header: t('lastAccessed', 'Last accessed') },
    { key: 'dateCompleted', header: t('completedDate', 'Completed date') },
  ];

  const rows = userAnalytics.courseDetails.map((detail) => ({
    id: detail.courseUuid,
    courseName: linkCourses ? (
      <ConfigurableLink to={`${window.spaBase}/training/courses/${detail.courseUuid}`} className={styles.courseLink}>
        {detail.courseName}
      </ConfigurableLink>
    ) : (
      detail.courseName
    ),
    progress: <CourseProgress enrollment={detail} />,
    dateEnrolled: formatOptionalDate(detail.dateEnrolled),
    dateLastAccessed: formatOptionalDate(detail.dateLastAccessed),
    dateCompleted: formatOptionalDate(detail.dateCompleted),
  }));

  return (
    <>
      <dl className={styles.statisticsGrid}>
        <StatisticTile
          label={t('totalCoursesEnrolled', 'Total courses enrolled')}
          value={userAnalytics.totalCoursesEnrolled}
        />
        <StatisticTile label={t('coursesCompleted', 'Courses completed')} value={userAnalytics.coursesCompleted} />
        <StatisticTile label={t('coursesInProgress', 'Courses in progress')} value={userAnalytics.coursesInProgress} />
      </dl>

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
