import React from 'react';
import { useTranslation } from 'react-i18next';
import { InlineNotification } from '../components';
import { useEnrollments } from '../resources/enrollment.resource';
import { describeReminders, getTrainingReminders, hasReminders } from './training-reminders';
import styles from './reminders-notice.scss';

/** The learner's overdue, soon due and newly assigned courses, at the top of their dashboard. */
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
      kind={reminders.overdue.length > 0 ? 'warning' : 'info'}
      title={t('trainingReminders', 'Training reminders')}
      lowContrast
      hideCloseButton
    >
      {describeReminders(t, reminders).map((line) => (
        <p key={line}>{line}</p>
      ))}
    </InlineNotification>
  );
};

export default RemindersNotice;
