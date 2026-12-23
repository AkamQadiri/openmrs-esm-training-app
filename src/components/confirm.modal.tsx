import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ModalBody, ModalFooter, ModalHeader } from '@carbon/react';
import { getCoreTranslation } from '@openmrs/esm-framework';
import { useModalHeaderRef } from '../utils/modal';

export interface ConfirmModalProps {
  title: string;
  explanation: string;
  /** The label of the button that does it, such as "Remove". */
  confirmLabel: string;
  /** Whether the action removes or resets something, which the button's color warns of. */
  isDanger?: boolean;
  onConfirm: () => void;
  /** Given by the framework's showModal. */
  close: () => void;
}

/** Asks before something that students notice or that cannot be undone, or before a choice the user has to make. */
const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  explanation,
  confirmLabel,
  isDanger = true,
  onConfirm,
  close,
}) => {
  const { t } = useTranslation();
  const headerRef = useModalHeaderRef();

  return (
    <>
      <ModalHeader ref={headerRef} closeModal={close} iconDescription={getCoreTranslation('close')} title={title} />
      <ModalBody>
        <p>{explanation}</p>
      </ModalBody>
      <ModalFooter>
        {/* Cancel takes the focus, as it is the safer choice. */}
        <Button kind="secondary" onClick={close} autoFocus>
          {t('cancel', 'Cancel')}
        </Button>
        <Button
          kind={isDanger ? 'danger' : 'primary'}
          onClick={() => {
            close();
            onConfirm();
          }}
        >
          {confirmLabel}
        </Button>
      </ModalFooter>
    </>
  );
};

export default ConfirmModal;
