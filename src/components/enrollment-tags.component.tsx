import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag } from '@carbon/react';
import { formatDate } from '@openmrs/esm-framework';
import { parseDueDate } from '../utils/helpers';

interface EnrollmentTagsProps {
  /** An enrollment, or a course detail from the analytics, whose dates are epoch milliseconds. */
  enrollment: {
    assigned?: boolean;
    dateDue?: string;
    overdue?: boolean;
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
    </>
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
  const due = parseDueDate(dateDue);
  const options = {
    date: formatDate(due, { time: false, noToday: true }),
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
