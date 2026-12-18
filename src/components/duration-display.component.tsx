import React from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { TimeIcon } from '@openmrs/esm-framework';
import { formatMinutes } from '../utils/helpers';
import styles from './duration-display.scss';

interface DurationDisplayProps {
  minutes: number;
  className?: string;
}

const DurationDisplay: React.FC<DurationDisplayProps> = ({ minutes, className }) => {
  const { t } = useTranslation();
  const duration = formatMinutes(minutes);

  return (
    <p className={classNames(styles.duration, className)}>
      <TimeIcon size={16} />
      {/* The clock icon has no accessible name. */}
      <span className="cds--visually-hidden">{t('estimatedTime', 'Estimated time')}</span>
      <time dateTime={`PT${minutes}M`}>{duration}</time>
    </p>
  );
};

export default DurationDisplay;
