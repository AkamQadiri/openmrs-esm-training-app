import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ModalBody, ModalFooter, ModalHeader } from '@carbon/react';
import { getCoreTranslation } from '@openmrs/esm-framework';
import { useModalHeaderRef } from '../utils/modal';
import { type LeavePrompt } from '../utils/unsaved-changes';

interface UnsavedChangesModalProps extends LeavePrompt {
  onDiscard: () => void;
  /** Given by the framework's showModal. */
  close: () => void;
}

/** Asks before the user leaves a page with something they have not saved. */
const UnsavedChangesModal: React.FC<UnsavedChangesModalProps> = ({
  title,
  message,
  stayLabel,
  leaveLabel,
  onDiscard,
  close,
}) => {
  const { t } = useTranslation();
  const headerRef = useModalHeaderRef();

  return (
    <>
      <ModalHeader
        ref={headerRef}
        closeModal={close}
        iconDescription={getCoreTranslation('close')}
        title={title ?? t('discardUnsavedChanges', 'Discard unsaved changes?')}
      />
      <ModalBody>
        <p>{message ?? t('unsavedChangesLost', 'The changes you have not saved will be lost.')}</p>
      </ModalBody>
      <ModalFooter>
        {/* Staying takes the focus, as it loses nothing. */}
        <Button kind="secondary" onClick={close} autoFocus>
          {stayLabel ?? t('keepEditing', 'Keep editing')}
        </Button>
        {/* Discarding is reported before the dialog closes, since closing it counts as keeping the changes. */}
        <Button
          kind="danger"
          onClick={() => {
            onDiscard();
            close();
          }}
        >
          {leaveLabel ?? t('discardChanges', 'Discard changes')}
        </Button>
      </ModalFooter>
    </>
  );
};

export default UnsavedChangesModal;
