import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tabs, TabList, Tab, TabPanels, TabPanel } from '@carbon/react';
import { PageHeader } from '@openmrs/esm-framework';
import { AnalyticsPictogram } from '../components';
import CourseAnalyticsPanel from './course-analytics-panel.component';
import UserAnalyticsPanel from './user-analytics-panel.component';
import styles from './analytics-dashboard.scss';

const AnalyticsDashboard: React.FC = () => {
  const { t } = useTranslation();

  return (
    <article className={styles.analyticsContainer}>
      <PageHeader title={t('analytics', 'Analytics')} illustration={<AnalyticsPictogram />} />

      <Tabs>
        <TabList aria-label={t('analyticsTabList', 'Analytics tabs')}>
          <Tab>{t('courseAnalytics', 'Course analytics')}</Tab>
          <Tab>{t('userAnalytics', 'User analytics')}</Tab>
        </TabList>

        <TabPanels>
          <TabPanel>
            <CourseAnalyticsPanel />
          </TabPanel>
          <TabPanel>
            <UserAnalyticsPanel />
          </TabPanel>
        </TabPanels>
      </Tabs>
    </article>
  );
};

export default AnalyticsDashboard;
