import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag } from '@carbon/react';
import { formatDate } from '@openmrs/esm-framework';
import { toDate } from '../utils/helpers';

interface EnrollmentTagsProps {
  /** An enrollment, or a course detail from the analytics, whose dates are epoch milliseconds. */
  enrollment: {
    assigned?: boolean;
    dateDue?: string | number;
    dateCompleted?: string | number;
    test?: boolean;
    passed?: boolean | null;
  };
}

/**
 * Whether a course was assigned to the student and when it is due, whether the enrollment is a test, and whether the
 * student completed the course below its pass mark.
 */
const EnrollmentTags: React.FC<EnrollmentTagsProps> = ({ enrollment }) => {
  const { t } = useTranslation();
  const { assigned, dateDue, dateCompleted, test, passed } = enrollment;

  return (
    <>
      {test && (
        <Tag type="gray" size="sm">
          {t('testEnrollment', 'Test enrollment')}
        </Tag>
      )}
      {assigned && dateCompleted == null && <AssignmentTag dateDue={dateDue} />}
      {passed === false && (
        <Tag type="red" size="sm">
          {t('notPassed', 'Not passed')}
        </Tag>
      )}
    </>
  );
};

/** Says that an open assignment is overdue or when it is due, or only that it is assigned when it has no due date. */
const AssignmentTag: React.FC<{ dateDue?: string | number }> = ({ dateDue }) => {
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
    date: formatDate(toDate(dateDue), { time: false, noToday: true }),
    interpolation: { escapeValue: false },
  };
  return toDate(dateDue).getTime() < Date.now() ? (
    <Tag type="red" size="sm">
      {t('overdueSince', 'Overdue since {{date}}', options)}
    </Tag>
  ) : (
    <Tag type="blue" size="sm">
      {t('dueOn', 'Due {{date}}', options)}
    </Tag>
  );
};

export default EnrollmentTags;
