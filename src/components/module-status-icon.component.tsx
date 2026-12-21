import React from 'react';
import { useTranslation } from 'react-i18next';
import classNames from 'classnames';
import { InProgress, Locked } from '@carbon/react/icons';
import { CheckmarkFilledIcon } from '@openmrs/esm-framework';
import styles from './module-status-icon.scss';

interface ModuleStatusIconProps {
  isLocked: boolean;
  isCompleted: boolean;
  isStarted: boolean;
  size: 16 | 20;
  className?: string;
}

/**
 * Whether a course module is locked, completed or in progress, in that order, or nothing when it is none of them. A
 * completed module is locked again when a required module is added before it, and the lock says why its row has no
 * link.
 */
const ModuleStatusIcon: React.FC<ModuleStatusIconProps> = ({ isLocked, isCompleted, isStarted, size, className }) => {
  const { t } = useTranslation();

  // Framework icons drop aria-label, so a wrapper names each icon.
  if (isLocked) {
    return (
      <span role="img" aria-label={t('locked', 'Locked')} className={classNames(styles.locked, className)}>
        <Locked size={size} />
      </span>
    );
  }
  if (isCompleted) {
    return (
      <span
        role="img"
        aria-label={t('moduleCompleted', 'Completed')}
        className={classNames(styles.completed, className)}
      >
        <CheckmarkFilledIcon size={size} />
      </span>
    );
  }
  if (isStarted) {
    return (
      <span role="img" aria-label={t('inProgress', 'In progress')} className={classNames(styles.started, className)}>
        <InProgress size={size} />
      </span>
    );
  }
  return null;
};

export default ModuleStatusIcon;
