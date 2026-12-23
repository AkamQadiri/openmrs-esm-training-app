import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Tabs, TabList, Tab, TabPanels, TabPanel } from '@carbon/react';
import { navigate, PageHeader, PageHeaderContent } from '@openmrs/esm-framework';
import { AnalyticsPictogram, PageTitle } from '../components';
import { type UserWithPerson } from '../types';
import AssignedTrainingPanel from './assigned-training-panel.component';
import CourseAnalyticsPanel from './course-analytics-panel.component';
import UserAnalyticsPanel from './user-analytics-panel.component';
import styles from './analytics-dashboard.scss';

const AnalyticsDashboard: React.FC = () => {
  const { t } = useTranslation();
  const [selectedTab, setSelectedTab] = useState(0);
  const [student, setStudent] = useState<UserWithPerson | null>(null);
  // The report loads once opened, as it fetches across every course, and then stays to keep its filters.
  const [hasOpenedReport, setHasOpenedReport] = useState(false);
  if (selectedTab === 2 && !hasOpenedReport) {
    setHasOpenedReport(true);
  }

  const showStudent = (user: UserWithPerson) => {
    setStudent(user);
    setSelectedTab(1);
  };

  return (
    <div className={styles.analyticsContainer}>
      <PageHeader className={styles.header}>
        <PageHeaderContent
          title={<PageTitle>{t('analytics', 'Analytics')}</PageTitle>}
          illustration={<AnalyticsPictogram />}
        />
        <Button
          kind="tertiary"
          className={styles.headerAction}
          onClick={() => navigate({ to: `${window.spaBase}/training/verify` })}
        >
          {t('verifyCertificate', 'Verify a certificate')}
        </Button>
      </PageHeader>

      <Tabs selectedIndex={selectedTab} onChange={({ selectedIndex }) => setSelectedTab(selectedIndex)}>
        <TabList aria-label={t('analyticsTabList', 'Analytics tabs')}>
          <Tab>{t('courseAnalytics', 'Course analytics')}</Tab>
          <Tab>{t('userAnalytics', 'User analytics')}</Tab>
          <Tab>{t('assignedTraining', 'Assigned training')}</Tab>
        </TabList>

        <TabPanels>
          <TabPanel>
            <CourseAnalyticsPanel onSelectStudent={showStudent} />
          </TabPanel>
          <TabPanel>
            <UserAnalyticsPanel user={student} onSelectStudent={setStudent} />
          </TabPanel>
          <TabPanel>{hasOpenedReport && <AssignedTrainingPanel onSelectStudent={showStudent} />}</TabPanel>
        </TabPanels>
      </Tabs>
    </div>
  );
};

export default AnalyticsDashboard;
