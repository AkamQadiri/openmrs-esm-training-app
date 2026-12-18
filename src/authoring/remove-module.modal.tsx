import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ModalBody, ModalFooter, ModalHeader } from '@carbon/react';

interface RemoveModuleModalProps {
  /** The name of the module's lesson or exercise. */
  moduleName: string;
  onRemove: () => void;
  /** Given by the framework's showModal. */
  close: () => void;
}

/** Asks before a lesson or exercise is taken out of a course. */
const RemoveModuleModal: React.FC<RemoveModuleModalProps> = ({ moduleName, onRemove, close }) => {
  const { t } = useTranslation();

  return (
    <>
      <ModalHeader
        closeModal={close}
        title={t('removeFromCourse', 'Remove {{item}} from the course?', {
          item: moduleName,
          interpolation: { escapeValue: false },
        })}
      />
      <ModalBody>
        <p>
          {t(
            'removeFromCourseExplanation',
            'Students no longer see it in this course. Other courses that use it keep it.',
          )}
        </p>
      </ModalBody>
      <ModalFooter>
        {/* The framework's dialog does not move the focus into itself. Cancel takes it, as removing is the riskier choice. */}
        <Button kind="secondary" onClick={close} autoFocus>
          {t('cancel', 'Cancel')}
        </Button>
        <Button
          kind="danger"
          onClick={() => {
            close();
            onRemove();
          }}
        >
          {t('remove', 'Remove')}
        </Button>
      </ModalFooter>
    </>
  );
};

export default RemoveModuleModal;
