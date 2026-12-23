import React from 'react';
import { useTranslation } from 'react-i18next';
import { InlineNotification } from '../components';
import { useEnrollments } from '../resources/enrollment.resource';
import { describeReminders, getTrainingReminders, hasReminders, isUrgent } from './training-reminders';
import styles from './reminders-notice.scss';

/** The learner's overdue, due and newly assigned courses, at the top of their dashboard. */
const RemindersNotice: React.FC = () => {
  const { t } = useTranslation();
  const { enrollments } = useEnrollments();
  const reminders = getTrainingReminders(enrollments);
  if (!hasReminders(reminders)) {
    return null;
  }

  return (
    <InlineNotification
      className={styles.notice}
      kind={isUrgent(reminders) ? 'warning' : 'info'}
      title={t('trainingReminders', 'Training reminders')}
      lowContrast
      hideCloseButton
    >
      <div className={styles.lines}>
        {describeReminders(t, reminders).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </InlineNotification>
  );
};

export default RemindersNotice;
