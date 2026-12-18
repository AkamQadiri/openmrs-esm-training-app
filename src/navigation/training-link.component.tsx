import React from 'react';
import { useTranslation } from 'react-i18next';
import { ConfigurableLink } from '@openmrs/esm-framework';
import { useTrainingAccess } from '../utils/training-access';

const TrainingLink: React.FC = () => {
  const { t } = useTranslation();
  const { hasAnyAccess } = useTrainingAccess();

  if (!hasAnyAccess) {
    return null;
  }

  return <ConfigurableLink to={`${window.spaBase}/training`}>{t('training', 'Training')}</ConfigurableLink>;
};

export default TrainingLink;
