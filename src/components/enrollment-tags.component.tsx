import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag } from '@carbon/react';
import {} from '@openmrs/esm-framework';
import { formatOptionalDate, isExpiring, toDateString } from '../utils/helpers';

interface EnrollmentTagsProps {
  /** An enrollment, or a course detail from the analytics, whose dates are epoch milliseconds. */
  enrollment: {
    assigned?: boolean;
    dateDue?: string;
    overdue?: boolean;
    dateCompleted?: string | number;
    test?: boolean;
    passed?: boolean | null;
    completedLate?: boolean;
    dateExpires?: string | null;
    revoked?: boolean;
  };
}

/**
 * Whether a course was assigned to the student and when it is due, whether the enrollment is a test, whether the student
 * completed the course late or below its pass mark, and whether they need a new certificate.
 */
const EnrollmentTags: React.FC<EnrollmentTagsProps> = ({ enrollment }) => {
  const { t } = useTranslation();
  const { assigned, dateDue, overdue, dateCompleted, test, passed } = enrollment;

  return (
    <>
      {test && (
        <Tag type="gray" size="sm">
          {t('testEnrollment', 'Test enrollment')}
        </Tag>
      )}
      {assigned && dateCompleted == null && <AssignmentTag dateDue={dateDue} overdue={overdue} />}
      {passed === false && (
        <Tag type="red" size="sm">
          {t('notPassed', 'Not passed')}
        </Tag>
      )}
      <CompletionTags enrollment={enrollment} />
    </>
  );
};

/** Whether the course was completed late, and whether its certificate expires soon, has expired or was revoked. */
export const CompletionTags: React.FC<EnrollmentTagsProps> = ({ enrollment }) => {
  const { t } = useTranslation();
  return (
    <>
      {enrollment.completedLate && (
        <Tag type="gray" size="sm">
          {t('completedLate', 'Completed late')}
        </Tag>
      )}
      {enrollment.revoked ? (
        <Tag type="red" size="sm">
          {t('certificateRevoked', 'Certificate revoked')}
        </Tag>
      ) : (
        <ExpiryTag dateExpires={enrollment.dateExpires} />
      )}
    </>
  );
};

/** Says that the certificate has expired, or in its last 30 days, when the course can be taken again, that it will. */
const ExpiryTag: React.FC<{ dateExpires: string | null | undefined }> = ({ dateExpires }) => {
  const { t } = useTranslation();
  if (!isExpiring(dateExpires)) {
    return null;
  }
  const options = {
    date: formatOptionalDate(dateExpires),
    interpolation: { escapeValue: false },
  };
  return dateExpires < toDateString(new Date()) ? (
    <Tag type="red" size="sm">
      {t('certificateExpiredOn', 'Certificate expired {{date}}', options)}
    </Tag>
  ) : (
    <Tag type="purple" size="sm">
      {t('certificateExpiresOn', 'Certificate expires {{date}}', options)}
    </Tag>
  );
};

/** Says that an open assignment is overdue or when it is due, or only that it is assigned when it has no due date. */
const AssignmentTag: React.FC<{ dateDue?: string; overdue?: boolean }> = ({ dateDue, overdue }) => {
  const { t } = useTranslation();
  if (dateDue == null) {
    return (
      <Tag type="blue" size="sm">
        {t('assigned', 'Assigned')}
      </Tag>
    );
  }

  // Not "Due Today", which reads wrong.
  const options = {
    date: formatOptionalDate(dateDue),
    interpolation: { escapeValue: false },
  };
  return overdue ? (
    <Tag type="red" size="sm">
      {t('overdueWasDue', 'Overdue, was due {{date}}', options)}
    </Tag>
  ) : (
    <Tag type="blue" size="sm">
      {t('dueOn', 'Due {{date}}', options)}
    </Tag>
  );
};

export default EnrollmentTags;
