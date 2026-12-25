import React from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { ProgressBar } from '@carbon/react';
import { type CourseDetail, type CourseEnrollment } from '../types';
import { formatPercentage, hasCertificate } from '../utils/helpers';
import styles from './course-progress.scss';

interface CourseProgressProps {
  /** The student's enrollment in the course, or their course detail from the analytics; none if not enrolled. */
  enrollment:
    | Pick<CourseEnrollment | CourseDetail, 'progressPercentage' | 'dateCompleted' | 'passed' | 'revoked'>
    | undefined;
  className?: string;
}

/** How far the student is through a course they are enrolled in, and whether they completed it. */
const CourseProgress: React.FC<CourseProgressProps> = ({ enrollment, className }) => {
  const { t } = useTranslation();
  const progressClassName = classNames(styles.progress, className);

  if (!enrollment) {
    return null;
  }

  // A course completed below the pass mark, or whose certificate was revoked, is marked as an error rather than with a
  // check. The tags beside the progress say why.
  if (enrollment.dateCompleted != null) {
    return (
      <ProgressBar
        className={progressClassName}
        label={t('completed', 'Completed')}
        value={100}
        status={hasCertificate(enrollment) ? 'finished' : 'error'}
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
