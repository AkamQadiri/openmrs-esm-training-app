import React from 'react';
import { useTranslation } from 'react-i18next';
import { DataTableSkeleton } from '@carbon/react';
import { ErrorState, PageHeader, useSession } from '@openmrs/esm-framework';
import CompletionHistory from '../certificates/completion-history.component';
import { PageTitle, ProgressPictogram, UserProgress } from '../components';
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
  const userUuid = useSession()?.user?.uuid;
  const { userAnalytics, isLoading, error } = useUserAnalytics(userUuid);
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
          // A test enrollment in a draft is not one of the user's courses.
          <StartLearning allCompleted={userAnalytics.courseDetails.some((detail) => !detail.test)} />
        )}
        <UserProgress userAnalytics={userAnalytics} linkCourses />
        <CompletionHistory userUuid={userUuid} isOwn />
      </>
    );
  }

  return (
    <div className={styles.dashboardContainer}>
      <PageHeader title={<PageTitle>{title}</PageTitle>} illustration={<ProgressPictogram />} />
      {content}
    </div>
  );
};

export default Dashboard;
