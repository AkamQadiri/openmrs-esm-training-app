import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Tabs, TabList, Tab, TabPanels, TabPanel } from '@carbon/react';
import { PageHeader } from '@openmrs/esm-framework';
import { AnalyticsPictogram } from '../components';
import { type User } from '../types';
import CourseAnalyticsPanel from './course-analytics-panel.component';
import UserAnalyticsPanel from './user-analytics-panel.component';
import styles from './analytics-dashboard.scss';

const AnalyticsDashboard: React.FC = () => {
  const { t } = useTranslation();
  const [selectedTab, setSelectedTab] = useState(0);
  const [student, setStudent] = useState<User | null>(null);

  const showStudent = (user: User) => {
    setStudent(user);
    setSelectedTab(1);
  };

  return (
    <article className={styles.analyticsContainer}>
      <PageHeader title={t('analytics', 'Analytics')} illustration={<AnalyticsPictogram />} />

      <Tabs selectedIndex={selectedTab} onChange={({ selectedIndex }) => setSelectedTab(selectedIndex)}>
        <TabList aria-label={t('analyticsTabList', 'Analytics tabs')}>
          <Tab>{t('courseAnalytics', 'Course analytics')}</Tab>
          <Tab>{t('userAnalytics', 'User analytics')}</Tab>
        </TabList>

        <TabPanels>
          <TabPanel>
            <CourseAnalyticsPanel onSelectStudent={showStudent} />
          </TabPanel>
          <TabPanel>
            <UserAnalyticsPanel user={student} onSelectStudent={setStudent} />
          </TabPanel>
        </TabPanels>
      </Tabs>
    </article>
  );
};

export default AnalyticsDashboard;
