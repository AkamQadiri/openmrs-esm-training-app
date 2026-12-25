import React from 'react';
import { useTranslation } from 'react-i18next';
import { OpenmrsDatePicker } from '@openmrs/esm-framework';
import { isPastDay } from '../utils/helpers';

interface DueDatePickerProps {
  value: Date | null;
  onChange: (dateDue: Date | null) => void;
}

/** Picks through which day an assigned course is due, if any. The user can type a day that has passed, which is invalid. */
const DueDatePicker: React.FC<DueDatePickerProps> = ({ value, onChange }) => {
  const { t } = useTranslation();

  return (
    <OpenmrsDatePicker
      id="date-due"
      labelText={t('dueDateOptional', 'Due date (optional)')}
      minDate={new Date()}
      invalid={isPastDay(value)}
      invalidText={t('dueDatePassed', 'The due date has already passed')}
      value={value}
      onChange={(date) => onChange(date ?? null)}
    />
  );
};

export default DueDatePicker;
