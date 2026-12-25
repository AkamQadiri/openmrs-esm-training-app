import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ModalBody, ModalFooter, ModalHeader, Stack } from '@carbon/react';
import { getCoreTranslation, showSnackbar } from '@openmrs/esm-framework';
import { DueDatePicker, InlineLoading, InlineNotification } from '../components';
import { changeDueDate } from '../resources/enrollment.resource';
import { getErrorMessage, isPastDay, settleWithLimit, toDateString } from '../utils/helpers';
import { useModalHeaderRef } from '../utils/modal';

interface ChangeDueDateModalProps {
  /** Assigned courses that are not completed. */
  enrollmentUuids: Array<string>;
  /** Called after any of the due dates changed. */
  onChange: () => void;
  /** Given by the framework's showModal. */
  close: () => void;
}

/** Gives the assigned courses the same due date, or none. */
const ChangeDueDateModal: React.FC<ChangeDueDateModalProps> = ({ enrollmentUuids, onChange, close }) => {
  const { t } = useTranslation();
  const headerRef = useModalHeaderRef();
  const [dateDue, setDateDue] = useState<Date | null>(null);
  // What a failed try left to change.
  const [remaining, setRemaining] = useState(enrollmentUuids);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    const results = await settleWithLimit(remaining, 5, (uuid) =>
      changeDueDate(uuid, dateDue && toDateString(dateDue)),
    );
    setIsSaving(false);
    const failures = results.flatMap((result) => (result.status === 'rejected' ? [result.reason] : []));
    if (failures.length < results.length) {
      onChange();
    }
    if (failures.length > 0) {
      setRemaining(remaining.filter((_, index) => results[index].status === 'rejected'));
      setError(getErrorMessage(t, failures[0]));
      return;
    }
    showSnackbar({ kind: 'success', isLowContrast: true, title: t('dueDateChanged', 'Due date changed') });
    close();
  };

  return (
    <>
      <ModalHeader
        ref={headerRef}
        iconDescription={getCoreTranslation('close')}
        closeModal={close}
        title={t('changeDueDate', 'Change due date')}
      />
      <ModalBody hasForm>
        <Stack gap={6}>
          {error && (
            <InlineNotification
              kind="error"
              lowContrast
              hideCloseButton
              title={t('dueDatesNotChanged', 'The due date of {{count}} assigned courses could not be changed', {
                count: remaining.length,
                defaultValue_one: 'The due date of {{count}} assigned course could not be changed',
              })}
              subtitle={error}
            />
          )}
          <p>
            {t('changeDueDateFor', 'The new due date of {{count}} assigned courses. Leave it empty for no due date.', {
              count: remaining.length,
              defaultValue_one: 'The new due date of the assigned course. Leave it empty for no due date.',
            })}
          </p>
          <DueDatePicker value={dateDue} onChange={setDateDue} />
        </Stack>
      </ModalBody>
      <ModalFooter>
        <Button kind="secondary" onClick={close}>
          {t('cancel', 'Cancel')}
        </Button>
        <Button kind="primary" onClick={handleSave} disabled={isPastDay(dateDue) || isSaving}>
          {isSaving ? <InlineLoading description={t('saving', 'Saving...')} /> : t('save', 'Save')}
        </Button>
      </ModalFooter>
    </>
  );
};

export default ChangeDueDateModal;
