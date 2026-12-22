import React from 'react';
import { useTranslation } from 'react-i18next';
import { DataTableSkeleton } from '@carbon/react';
import { ErrorState, PageHeader, useSession } from '@openmrs/esm-framework';
import { ProgressPictogram, UserProgress } from '../components';
import { useUserAnalytics } from '../resources/analytics.resource';
import RemindersNotice from '../reminders/reminders-notice.component';
import ContinueLearning, { getCoursesToContinue } from './continue-learning.component';
import StartLearning from './start-learning.component';
import styles from './dashboard.scss';

interface DashboardProps {
  /** Defaults to "Dashboard". */
  title?: string;
}

const Dashboard: React.FC<DashboardProps> = ({ title: titleProp }) => {
  const { t } = useTranslation();
  const { userAnalytics, isLoading, error } = useUserAnalytics(useSession()?.user?.uuid);
  const title = titleProp ?? t('dashboard', 'Dashboard');

  let content: React.ReactNode = null;
  if (isLoading) {
    content = <DataTableSkeleton role="progressbar" showHeader={false} showToolbar={false} />;
  } else if (error) {
    content = <ErrorState headerTitle={title} error={error} />;
  } else if (userAnalytics) {
    const coursesToContinue = getCoursesToContinue(userAnalytics.courseDetails);
    content = (
      <>
        <RemindersNotice />
        {coursesToContinue.length > 0 ? (
          <ContinueLearning courseUuids={coursesToContinue} />
        ) : (
          <StartLearning allCompleted={userAnalytics.courseDetails.length > 0} />
        )}
        <UserProgress userAnalytics={userAnalytics} linkCourses />
      </>
    );
  }

  return (
    <div className={styles.dashboardContainer}>
      <PageHeader title={title} illustration={<ProgressPictogram />} />
      {content}
    </div>
  );
};

export default Dashboard;
