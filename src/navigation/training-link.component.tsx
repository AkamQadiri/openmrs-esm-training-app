import React from 'react';
import { useTranslation } from 'react-i18next';
import { ConfigurableLink, useSession, userHasAccess } from '@openmrs/esm-framework';
import { PRIVILEGE_MANAGE_COURSES, PRIVILEGE_TAKE_COURSES, PRIVILEGE_VIEW_ANALYTICS } from '../constants/privileges';

const TrainingLink: React.FC = () => {
  const { t } = useTranslation();
  const session = useSession();
  const canParticipate = userHasAccess(PRIVILEGE_TAKE_COURSES, session?.user);
  const canManage = userHasAccess(PRIVILEGE_MANAGE_COURSES, session?.user);
  const canViewAnalytics = userHasAccess(PRIVILEGE_VIEW_ANALYTICS, session?.user);

  if (!canParticipate && !canManage && !canViewAnalytics) {
    return null;
  }

  return <ConfigurableLink to={`${window.spaBase}/training`}>{t('training', 'Training')}</ConfigurableLink>;
};

export default TrainingLink;
