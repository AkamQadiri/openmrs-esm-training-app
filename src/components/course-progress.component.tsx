import React from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { ProgressBar } from '@carbon/react';
import { type CourseDetail, type CourseEnrollment } from '../types';
import { formatPercentage } from '../utils/helpers';
import styles from './course-progress.scss';

interface CourseProgressProps {
  /** The student's enrollment in the course, or their course detail from the analytics; none if not enrolled. */
  enrollment: Pick<CourseEnrollment | CourseDetail, 'progressPercentage' | 'dateCompleted' | 'passed'> | undefined;
  className?: string;
}

/** How far the student is through a course they are enrolled in, and whether they passed it once completed. */
const CourseProgress: React.FC<CourseProgressProps> = ({ enrollment, className }) => {
  const { t } = useTranslation();
  const progressClassName = classNames(styles.progress, className);

  if (!enrollment) {
    return null;
  }

  if (enrollment.dateCompleted != null) {
    return enrollment.passed === false ? (
      <ProgressBar className={progressClassName} label={t('notPassed', 'Not passed')} status="error" size="small" />
    ) : (
      <ProgressBar
        className={progressClassName}
        label={t('completed', 'Completed')}
        value={100}
        status="finished"
        size="small"
      />
    );
  }

  return (
    <ProgressBar
      className={progressClassName}
      // Carbon announces helper text as "Loading", so the percentage goes in the label.
      label={t('percentageComplete', '{{percentage}} complete', {
        percentage: formatPercentage(enrollment.progressPercentage),
      })}
      value={enrollment.progressPercentage}
      max={100}
      size="small"
    />
  );
};

export default CourseProgress;
