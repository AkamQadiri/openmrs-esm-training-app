import React from 'react';
import { useTranslation } from 'react-i18next';
import { TimeIcon } from '@openmrs/esm-framework';
import { formatMinutes } from '../utils/helpers';
import styles from './duration-display.scss';

interface DurationDisplayProps {
  minutes: number;
}

const DurationDisplay: React.FC<DurationDisplayProps> = ({ minutes }) => {
  const { t } = useTranslation();
  const duration = formatMinutes(minutes);

  return (
    <p className={styles.duration}>
      <TimeIcon size={16} />
      {/* The clock icon has no accessible name. */}
      <span className="cds--visually-hidden">{t('estimatedTime', 'Estimated time')}</span>
      <time dateTime={`PT${minutes}M`}>{duration}</time>
    </p>
  );
};

export default DurationDisplay;
