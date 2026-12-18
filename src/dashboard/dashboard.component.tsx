import React from 'react';
import { useTranslation } from 'react-i18next';
import { DataTableSkeleton } from '@carbon/react';
import { ErrorState, PageHeader, useSession } from '@openmrs/esm-framework';
import { ProgressPictogram, UserProgress } from '../components';
import { useUserAnalytics } from '../resources/analytics.resource';
import { type CourseDetail } from '../types';
import ContinueLearning from './continue-learning.component';
import styles from './dashboard.scss';

/** The courses in progress, the one the student opened last (or enrolled in last, if they opened none) first. */
function getCoursesInProgress(courseDetails: Array<CourseDetail>) {
  const lastActivity = (detail: CourseDetail) => detail.dateLastAccessed ?? detail.dateEnrolled;
  return courseDetails
    .filter((detail) => detail.dateCompleted == null)
    .sort((a, b) => lastActivity(b) - lastActivity(a))
    .map((detail) => detail.courseUuid);
}

const Dashboard: React.FC = () => {
  const { t } = useTranslation();
  const { userAnalytics, isLoading, error } = useUserAnalytics(useSession()?.user?.uuid);
  const title = t('myProgress', 'My progress');

  let content: React.ReactNode = null;
  if (isLoading) {
    content = <DataTableSkeleton role="progressbar" showHeader={false} showToolbar={false} />;
  } else if (error) {
    content = <ErrorState headerTitle={title} error={error} />;
  } else if (userAnalytics) {
    const coursesInProgress = getCoursesInProgress(userAnalytics.courseDetails);
    content = (
      <>
        {coursesInProgress.length > 0 && <ContinueLearning courseUuids={coursesInProgress} />}
        <UserProgress userAnalytics={userAnalytics} linkCourses />
      </>
    );
  }

  return (
    <article className={styles.dashboardContainer}>
      <PageHeader title={title} illustration={<ProgressPictogram />} />
      {content}
    </article>
  );
};

export default Dashboard;
