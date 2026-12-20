import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ModalBody, ModalFooter, ModalHeader } from '@carbon/react';

export interface ConfirmModalProps {
  title: string;
  explanation: string;
  /** The label of the button that does it, such as "Remove". */
  confirmLabel: string;
  onConfirm: () => void;
  /** Given by the framework's showModal. */
  close: () => void;
}

/** Asks before something that students notice or that cannot be undone. */
const ConfirmModal: React.FC<ConfirmModalProps> = ({ title, explanation, confirmLabel, onConfirm, close }) => {
  const { t } = useTranslation();

  return (
    <>
      <ModalHeader closeModal={close} title={title} />
      <ModalBody>
        <p>{explanation}</p>
      </ModalBody>
      <ModalFooter>
        {/* The framework's dialog does not move the focus into itself. Cancel takes it, as it is the safer choice. */}
        <Button kind="secondary" onClick={close} autoFocus>
          {t('cancel', 'Cancel')}
        </Button>
        <Button
          kind="danger"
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
