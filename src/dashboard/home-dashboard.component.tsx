import React from 'react';
import { useTranslation } from 'react-i18next';
import Dashboard from './dashboard.component';

/** The student's dashboard as a dashboard of the home page, where the home page's navigation names it Training. */
const HomeDashboard: React.FC = () => {
  const { t } = useTranslation();
  return <Dashboard title={t('training', 'Training')} />;
};

export default HomeDashboard;
