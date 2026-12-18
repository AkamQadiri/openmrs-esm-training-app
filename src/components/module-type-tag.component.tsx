import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag } from '@carbon/react';
import { type ModuleType } from '../types';

interface ModuleTypeTagProps {
  moduleType: ModuleType;
  className?: string;
}

/** Whether a course module is a lesson or an exercise. */
const ModuleTypeTag: React.FC<ModuleTypeTagProps> = ({ moduleType, className }) => {
  const { t } = useTranslation();

  return moduleType === 'LESSON' ? (
    <Tag type="blue" size="sm" className={className}>
      {t('lesson', 'Lesson')}
    </Tag>
  ) : (
    <Tag type="purple" size="sm" className={className}>
      {t('exercise', 'Exercise')}
    </Tag>
  );
};

export default ModuleTypeTag;
