import React from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState, useSession } from '@openmrs/esm-framework';
import { useUserAnalytics } from '../resources/analytics.resource';
import ContinueLearning, { getCoursesInProgress } from './continue-learning.component';

/** The course to continue, on the home page. A user with no course in progress sees nothing there. */
const ContinueLearningWidget: React.FC = () => {
  const { t } = useTranslation();
  const { userAnalytics, error } = useUserAnalytics(useSession()?.user?.uuid);

  if (error) {
    return <ErrorState headerTitle={t('continueLearning', 'Continue learning')} error={error} />;
  }

  return <ContinueLearning courseUuids={userAnalytics ? getCoursesInProgress(userAnalytics.courseDetails) : []} />;
};

export default ContinueLearningWidget;
